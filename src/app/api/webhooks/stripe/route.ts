import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  getStripe,
  stripeConfigured,
  stripeCustomerIdOf,
  syncUserFromSubscription,
} from '@/lib/stripe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HANDLED_EVENTS = new Set([
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
]);

/**
 * Webhook Stripe: valida a assinatura com o raw body e sincroniza o plano do
 * utilizador. Idempotência garantida por `SubscriptionEvent.stripeEventId`.
 */
export async function POST(request: NextRequest) {
  if (!stripeConfigured()) {
    console.error('Stripe webhook: STRIPE_SECRET_KEY ausente');
    return NextResponse.json({ error: 'Stripe não configurado' }, { status: 500 });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    console.error('Stripe webhook: STRIPE_WEBHOOK_SECRET ausente');
    return NextResponse.json({ error: 'Webhook não configurado' }, { status: 500 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Assinatura em falta' }, { status: 400 });
  }

  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    console.error('Stripe webhook: assinatura inválida:', error);
    return NextResponse.json({ error: 'Assinatura inválida' }, { status: 400 });
  }

  if (!HANDLED_EVENTS.has(event.type)) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const previous = await prisma.subscriptionEvent.findUnique({
    where: { stripeEventId: event.id },
    select: { id: true },
  });
  if (previous) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  let userId: string | null = null;
  let teamId: string | null = null;
  let outcome = 'processed';

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as unknown as Stripe.Checkout.Session;
      if (session.mode !== 'subscription') {
        outcome = 'ignored';
      } else {
        const subscriptionRef =
          typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription
              ? session.subscription.id
              : null;
        if (!subscriptionRef) {
          outcome = 'ignored';
        } else {
          const stripe = getStripe();
          const subscription = await stripe.subscriptions.retrieve(subscriptionRef);
          const hintUserId =
            (typeof session.metadata?.userId === 'string' ? session.metadata.userId : null) ??
            session.client_reference_id ??
            null;
          const result = await syncUserFromSubscription(subscription, {
            userId: hintUserId,
            customerId: stripeCustomerIdOf(session.customer),
          });
          userId = result.userId;
          teamId = result.teamId;
        }
      }
    } else {
      const subscription = event.data.object as unknown as Stripe.Subscription;
      const result = await syncUserFromSubscription(subscription, {
        canceled: event.type === 'customer.subscription.deleted',
      });
      userId = result.userId;
      teamId = result.teamId;
    }
  } catch (error) {
    console.error('Stripe webhook: erro ao processar evento', event.type, error);
    // Não grava o evento: a Stripe volta a tentar.
    return NextResponse.json({ error: 'Erro ao processar evento' }, { status: 500 });
  }

  try {
    const payload = JSON.parse(JSON.stringify(event)) as Prisma.InputJsonValue;
    await prisma.subscriptionEvent.create({
      data: {
        stripeEventId: event.id,
        type: event.type,
        payload,
        userId,
        teamId,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json({ received: true, duplicate: true });
    }
    console.error('Stripe webhook: erro ao guardar evento:', error);
    return NextResponse.json({ error: 'Erro ao guardar evento' }, { status: 500 });
  }

  return NextResponse.json({ received: true, outcome });
}
