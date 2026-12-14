import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { logAudit } from '@/lib/audit';
import {
  getStripe,
  stripeConfigured,
  subscriptionSummary,
} from '@/lib/stripe';

export const dynamic = 'force-dynamic';

const actionSchema = z.object({
  action: z.enum(['cancel', 'reactivate']).optional().default('cancel'),
});

/**
 * Cancelar/reativar subscrição pela administração.
 * Prefere `cancel_at_period_end` (mantém o acesso até ao fim do período) e
 * permite reativar até lá. A descida para FREE acontece no webhook `deleted`.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { userId } = await params;
  const { user: admin, response } = await requireAdmin();
  if (response) return response;

  if (!stripeConfigured()) {
    return NextResponse.json({ error: 'Stripe não configurado' }, { status: 503 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = actionSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  }
  const action = parsed.data.action;

  try {
    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, stripeSubscriptionId: true },
    });
    if (!target) {
      return NextResponse.json({ error: 'Utilizador não encontrado' }, { status: 404 });
    }
    if (!target.stripeSubscriptionId) {
      return NextResponse.json(
        { error: 'Este utilizador não tem uma subscrição Stripe.' },
        { status: 400 }
      );
    }

    const stripe = getStripe();
    const subscription = await stripe.subscriptions.retrieve(target.stripeSubscriptionId);

    if (action === 'cancel') {
      if (subscription.status === 'canceled' || subscription.status === 'incomplete_expired') {
        return NextResponse.json({ error: 'A subscrição já está cancelada.' }, { status: 400 });
      }
      const updated = subscription.cancel_at_period_end
        ? subscription
        : await stripe.subscriptions.update(target.stripeSubscriptionId, {
            cancel_at_period_end: true,
          });
      await logAudit({
        actorId: admin.id,
        action: 'subscription.cancel_at_period_end',
        entityType: 'user',
        entityId: target.id,
        metadata: { stripeSubscriptionId: target.stripeSubscriptionId, status: updated.status },
      });
      return NextResponse.json({
        ok: true,
        action,
        subscription: subscriptionSummary(updated),
      });
    }

    if (subscription.status === 'canceled' || subscription.status === 'incomplete_expired') {
      return NextResponse.json(
        { error: 'A subscrição já terminou e não pode ser reativada.' },
        { status: 400 }
      );
    }
    const updated = subscription.cancel_at_period_end
      ? await stripe.subscriptions.update(target.stripeSubscriptionId, {
          cancel_at_period_end: false,
        })
      : subscription;
    await logAudit({
      actorId: admin.id,
      action: 'subscription.reactivate',
      entityType: 'user',
      entityId: target.id,
      metadata: { stripeSubscriptionId: target.stripeSubscriptionId, status: updated.status },
    });
    return NextResponse.json({
      ok: true,
      action,
      subscription: subscriptionSummary(updated),
    });
  } catch (error) {
    console.error('Admin subscription action error:', error);
    return NextResponse.json(
      { error: 'Não foi possível atualizar a subscrição no Stripe.' },
      { status: 502 }
    );
  }
}
