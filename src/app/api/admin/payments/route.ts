import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { requireAdmin } from '@/lib/admin';
import { getStripe, stripeConfigured } from '@/lib/stripe';

export const dynamic = 'force-dynamic';

interface NormalizedInvoice {
  id: string;
  number: string;
  customerName: string | null;
  customerEmail: string | null;
  amountDue: number;
  amountPaid: number;
  currency: string;
  status: string;
  created: string;
  hostedInvoiceUrl: string | null;
  invoicePdf: string | null;
  subscriptionId: string | null;
}

interface NormalizedPayment {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created: string;
  refunded: boolean;
  customerName: string | null;
  customerEmail: string | null;
  receiptUrl: string | null;
  description: string | null;
}

interface SummaryData {
  activeSubscriptions: number;
  trialingSubscriptions: number;
  pastDueSubscriptions: number;
  mrrCents: number;
  arrCents: number;
  currency: string;
}

function normalizeCurrency(value: string | null | undefined): string {
  return (value ?? 'eur').toLowerCase();
}

function getCustomerInfo(
  obj: { customer?: string | Stripe.Customer | Stripe.DeletedCustomer | null }
): { name: string | null; email: string | null } {
  const customer = obj.customer;
  if (!customer) return { name: null, email: null };
  if (typeof customer === 'string') return { name: null, email: null };
  if ('deleted' in customer && customer.deleted) return { name: null, email: null };
  return { name: customer.name ?? null, email: customer.email ?? null };
}

async function fetchAllSubscriptions(stripe: ReturnType<typeof getStripe>): Promise<Stripe.Subscription[]> {
  const all: Stripe.Subscription[] = [];
  let startingAfter: string | undefined;
  const limit = 100;
  const maxTotal = 1000;

  while (all.length < maxTotal) {
    const list = await stripe.subscriptions.list({
      status: 'all',
      limit,
      expand: ['data.items'],
      starting_after: startingAfter,
    });
    all.push(...list.data);
    if (!list.has_more || list.data.length === 0) break;
    startingAfter = list.data[list.data.length - 1].id;
  }
  return all.slice(0, maxTotal);
}

function calculateMrr(subscriptions: Stripe.Subscription[]): { mrrCents: number; currency: string } {
  let mrrCents = 0;
  let currency = 'eur';

  for (const sub of subscriptions) {
    if (sub.status === 'canceled' || sub.status === 'incomplete' || sub.status === 'incomplete_expired') {
      continue;
    }

    for (const item of sub.items.data) {
      const price = item.price;
      if (!price || price.unit_amount === null || price.unit_amount === undefined) continue;

      const amount = price.unit_amount;
      const itemCurrency = normalizeCurrency(price.currency);
      if (!currency || itemCurrency !== currency) {
        currency = itemCurrency;
      }

      const interval = price.recurring?.interval ?? 'month';
      const intervalCount = price.recurring?.interval_count ?? 1;

      if (interval === 'month') {
        mrrCents += amount / intervalCount;
      } else if (interval === 'year') {
        mrrCents += amount / (intervalCount * 12);
      } else if (interval === 'week') {
        mrrCents += (amount / intervalCount) * 4.33;
      } else if (interval === 'day') {
        mrrCents += (amount / intervalCount) * 30;
      }
    }
  }

  return { mrrCents: Math.round(mrrCents), currency };
}

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  const configured = stripeConfigured();

  if (!configured) {
    return NextResponse.json({
      configured: false,
      summary: null,
      invoices: [],
      payments: [],
    });
  }

  let stripe: ReturnType<typeof getStripe>;
  try {
    stripe = getStripe();
  } catch (error) {
    console.error('Admin payments: Stripe indisponível:', error);
    return NextResponse.json({ error: 'Stripe indisponível' }, { status: 502 });
  }

  try {
    // Fetch invoices (limit 50)
    const invoicesList = await stripe.invoices.list({ limit: 50 });
    const invoices: NormalizedInvoice[] = invoicesList.data.map((inv) => {
      const customerInfo = getCustomerInfo(inv);
      let subscriptionId: string | null = null;
      const invAny = inv as Stripe.Invoice & { subscription?: string | Stripe.Subscription | null };
      if (typeof invAny.subscription === 'string') {
        subscriptionId = invAny.subscription;
      } else if (invAny.subscription && typeof invAny.subscription === 'object' && 'id' in invAny.subscription) {
        subscriptionId = invAny.subscription.id;
      }
      return {
        id: inv.id,
        number: inv.number ?? '',
        customerName: customerInfo.name,
        customerEmail: customerInfo.email,
        amountDue: inv.amount_due,
        amountPaid: inv.amount_paid,
        currency: normalizeCurrency(inv.currency),
        status: inv.status ?? '',
        created: new Date(inv.created * 1000).toISOString(),
        hostedInvoiceUrl: inv.hosted_invoice_url ?? null,
        invoicePdf: inv.invoice_pdf ?? null,
        subscriptionId,
      };
    });

    // Fetch payments (charges first, fallback to paymentIntents)
    let payments: NormalizedPayment[] = [];
    try {
      const chargesList = await stripe.charges.list({ limit: 50 });
      payments = chargesList.data.map((charge) => {
        const customerInfo = getCustomerInfo(charge);
        return {
          id: charge.id,
          amount: charge.amount,
          currency: normalizeCurrency(charge.currency),
          status: charge.status,
          created: new Date(charge.created * 1000).toISOString(),
          refunded: charge.refunded,
          customerName: customerInfo.name,
          customerEmail: customerInfo.email,
          receiptUrl: charge.receipt_url ?? null,
          description: charge.description ?? null,
        };
      });
    } catch (chargeError) {
      console.warn('Admin payments: charges.list falhou, a tentar paymentIntents:', chargeError);
      try {
        const intentsList = await stripe.paymentIntents.list({ limit: 50 });
        payments = intentsList.data.map((intent) => {
          const customerInfo = getCustomerInfo(intent);
          const charges = (intent as Stripe.PaymentIntent & { charges?: Stripe.ApiList<Stripe.Charge> }).charges;
          const firstCharge = charges?.data[0];
          return {
            id: intent.id,
            amount: intent.amount,
            currency: normalizeCurrency(intent.currency),
            status: intent.status,
            created: new Date(intent.created * 1000).toISOString(),
            refunded: charges?.data.some((c) => c.refunded) ?? false,
            customerName: customerInfo.name,
            customerEmail: customerInfo.email,
            receiptUrl: firstCharge?.receipt_url ?? null,
            description: intent.description ?? null,
          };
        });
      } catch (intentError) {
        console.error('Admin payments: paymentIntents.list também falhou:', intentError);
        payments = [];
      }
    }

    // Fetch subscriptions for summary (paginated up to 1000)
    const allSubscriptions = await fetchAllSubscriptions(stripe);
    const { mrrCents, currency } = calculateMrr(allSubscriptions);

    const activeSubscriptions = allSubscriptions.filter((s) => s.status === 'active').length;
    const trialingSubscriptions = allSubscriptions.filter((s) => s.status === 'trialing').length;
    const pastDueSubscriptions = allSubscriptions.filter((s) => s.status === 'past_due').length;

    const summary: SummaryData = {
      activeSubscriptions,
      trialingSubscriptions,
      pastDueSubscriptions,
      mrrCents,
      arrCents: Math.round(mrrCents * 12),
      currency,
    };

    return NextResponse.json({
      configured: true,
      summary,
      invoices,
      payments,
    });
  } catch (error) {
    console.error('Admin payments: erro ao buscar dados Stripe:', error);
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    return NextResponse.json({ error: `Erro ao comunicar com a Stripe: ${message}` }, { status: 502 });
  }
}