import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { normalizeTier } from '@/lib/tiers';
import {
  appBaseUrl,
  ensureStripeCustomer,
  getStripe,
  isPaidTierId,
  resolvePriceId,
  stripeConfigured,
} from '@/lib/stripe';

export const dynamic = 'force-dynamic';

const checkoutSchema = z.object({
  tier: z.string().min(1),
  interval: z.enum(['month', 'year']).optional().default('month'),
});

const BLOCKING_STATUSES = ['ACTIVE', 'TRIALING', 'PAST_DUE'];

/** Cria uma sessão Stripe Checkout de subscrição (mensal/anual). */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  if (!stripeConfigured()) {
    return NextResponse.json({ error: 'Pagamentos ainda não configurados' }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  }

  const tier = normalizeTier(parsed.data.tier);
  if (!isPaidTierId(tier)) {
    return NextResponse.json({ error: 'Plano inválido' }, { status: 400 });
  }
  const interval = parsed.data.interval;

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        email: true,
        name: true,
        tier: true,
        stripeCustomerId: true,
        stripeSubscriptionId: true,
        subscriptionStatus: true,
      },
    });
    if (!user) {
      return NextResponse.json({ error: 'Conta não encontrada' }, { status: 401 });
    }

    if (
      user.stripeSubscriptionId &&
      user.subscriptionStatus &&
      BLOCKING_STATUSES.includes(user.subscriptionStatus)
    ) {
      return NextResponse.json(
        {
          error: 'Já tens uma subscrição ativa. Usa o portal para mudar de plano ou cancelar.',
          code: 'USE_PORTAL',
        },
        { status: 409 }
      );
    }

    const priceId = await resolvePriceId(tier, interval);
    if (!priceId) {
      return NextResponse.json(
        { error: 'Preço não configurado para este plano. Tenta novamente mais tarde.' },
        { status: 400 }
      );
    }

    const stripe = getStripe();
    const customer = await ensureStripeCustomer(user);
    const baseUrl = appBaseUrl(request.nextUrl.origin);

    const checkout = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${baseUrl}/account/subscription?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/pricing?checkout=cancelled`,
      client_reference_id: user.id,
      metadata: { userId: user.id, tier, interval },
      subscription_data: {
        metadata: { userId: user.id, tier, interval },
      },
      allow_promotion_codes: true,
      locale: 'pt',
    });

    if (!checkout.url) {
      return NextResponse.json(
        { error: 'Não foi possível iniciar o pagamento.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ url: checkout.url, id: checkout.id });
  } catch (error) {
    console.error('Stripe checkout error:', error);
    return NextResponse.json(
      { error: 'Não foi possível iniciar o pagamento. Tenta novamente.' },
      { status: 502 }
    );
  }
}
