import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import {
  getStripe,
  stripeConfigured,
  subscriptionSummary,
  type StripeSubscriptionSummary,
} from '@/lib/stripe';

export const dynamic = 'force-dynamic';

/** Lista de clientes com subscrição (estado local + detalhe Stripe em direto). */
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { stripeCustomerId: { not: null } },
          { stripeSubscriptionId: { not: null } },
          { subscriptionStatus: { not: null } },
        ],
      },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        tier: true,
        stripeCustomerId: true,
        stripeSubscriptionId: true,
        subscriptionStatus: true,
        subscriptionPeriodEnd: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const configured = stripeConfigured();
    let stripe: ReturnType<typeof getStripe> | null = null;
    if (configured) {
      try {
        stripe = getStripe();
      } catch (error) {
        console.error('Admin subscriptions: Stripe indisponível:', error);
      }
    }

    const subscriptions = await Promise.all(
      users.map(async (user) => {
        let live: StripeSubscriptionSummary | null = null;
        if (stripe && user.stripeSubscriptionId) {
          try {
            const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
            live = subscriptionSummary(subscription);
          } catch (error) {
            console.error('Admin subscriptions: erro ao ler Stripe para', user.email, error);
          }
        }
        return { ...user, live };
      })
    );

    return NextResponse.json({ subscriptions, stripeConfigured: configured });
  } catch (error) {
    console.error('Admin subscriptions list error:', error);
    return NextResponse.json({ error: 'Não foi possível carregar as subscrições' }, { status: 500 });
  }
}
