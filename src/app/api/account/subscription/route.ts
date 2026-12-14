import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { normalizeTier } from '@/lib/tiers';
import {
  getStripe,
  stripeConfigured,
  subscriptionSummary,
  type StripeSubscriptionSummary,
} from '@/lib/stripe';

export const dynamic = 'force-dynamic';

/** Estado da subscrição do utilizador para a página Conta. */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        tier: true,
        subscriptionStatus: true,
        subscriptionPeriodEnd: true,
        stripeCustomerId: true,
        stripeSubscriptionId: true,
      },
    });
    if (!user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const configured = stripeConfigured();
    let live: StripeSubscriptionSummary | null = null;
    if (configured && user.stripeSubscriptionId) {
      try {
        const stripe = getStripe();
        const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
        live = subscriptionSummary(subscription);
      } catch (error) {
        console.error('Account subscription: erro ao ler Stripe:', error);
      }
    }

    return NextResponse.json({
      stripeConfigured: configured,
      subscription: {
        tier: normalizeTier(user.tier),
        status: user.subscriptionStatus,
        periodEnd: user.subscriptionPeriodEnd ? user.subscriptionPeriodEnd.toISOString() : null,
        hasCustomer: Boolean(user.stripeCustomerId),
        hasSubscription: Boolean(user.stripeSubscriptionId),
        cancelAtPeriodEnd: live?.cancelAtPeriodEnd ?? false,
        liveStatus: live?.status ?? null,
        currentPeriodEnd: live?.currentPeriodEnd ?? (user.subscriptionPeriodEnd ? user.subscriptionPeriodEnd.toISOString() : null),
        interval: live?.interval ?? null,
        amount: live?.amount ?? null,
        currency: live?.currency ?? null,
      },
    });
  } catch (error) {
    console.error('Account subscription error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
