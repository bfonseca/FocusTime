import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { appendLegacyCookieClear, clearAuthCookie, getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { getStripe, stripeConfigured } from '@/lib/stripe';
import {
  accountDeletionBlockers,
  archiveConfigured,
  buildAccountSnapshot,
  createArchive,
  deletePrimaryAccountData,
  purgeArchive,
} from '@/lib/archive';

export const dynamic = 'force-dynamic';

const schema = z.object({
  confirm: z.literal('APAGAR', {
    errorMap: () => ({ message: 'Escreve APAGAR para confirmar a eliminação da conta' }),
  }),
  password: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    if (!archiveConfigured()) {
      return NextResponse.json(
        { error: 'O arquivo de contas não está configurado. Contacta o suporte.' },
        { status: 503 }
      );
    }

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Dados inválidos' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) {
      return NextResponse.json({ error: 'Conta não encontrada' }, { status: 404 });
    }

    // Contas com password exigem confirmação da password atual.
    if (user.passwordHash) {
      if (!parsed.data.password) {
        return NextResponse.json({ error: 'Introduz a password atual' }, { status: 400 });
      }
      const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!ok) {
        return NextResponse.json({ error: 'Password incorreta' }, { status: 401 });
      }
    }

    const blockers = await accountDeletionBlockers(user.id);
    if (blockers.length > 0) {
      return NextResponse.json({ error: blockers[0], blockers }, { status: 409 });
    }

    // Cancela a subscrição ativa antes de remover a conta para evitar cobranças.
    if (user.stripeSubscriptionId && stripeConfigured()) {
      try {
        const stripe = getStripe();
        const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
        if (subscription.status !== 'canceled' && subscription.status !== 'incomplete_expired') {
          await stripe.subscriptions.cancel(user.stripeSubscriptionId);
        }
      } catch (error) {
        console.error('Account delete: erro ao cancelar subscrição:', error);
        return NextResponse.json(
          { error: 'Não foi possível cancelar a subscrição. Tenta novamente.' },
          { status: 502 }
        );
      }
    }

    let snapshot;
    try {
      snapshot = await buildAccountSnapshot(user.id);
    } catch (error) {
      console.error('Account delete: erro ao construir snapshot:', error);
      return NextResponse.json({ error: 'Não foi possível preparar o arquivo' }, { status: 500 });
    }

    const ownedTeamIds = snapshot.teams.map((team) => String(team.id));
    let archive;
    try {
      archive = await createArchive(user.id, snapshot);
    } catch (error) {
      console.error('Account delete: erro ao gravar arquivo:', error);
      return NextResponse.json(
        { error: 'Não foi possível guardar a conta no arquivo. Nada foi apagado.' },
        { status: 500 }
      );
    }

    try {
      await deletePrimaryAccountData(user.id, ownedTeamIds);
    } catch (error) {
      console.error('Account delete: erro ao apagar dados principais:', error);
      await purgeArchive(archive.id).catch(() => null);
      return NextResponse.json(
        { error: 'Não foi possível apagar a conta. Nada foi apagado.' },
        { status: 500 }
      );
    }

    await logAudit({
      actorId: null,
      action: 'account.delete',
      entityType: 'User',
      entityId: user.id,
      metadata: {
        email: user.email,
        archiveId: archive.id,
        purgeAfter: archive.purgeAfter,
        stripeSubscriptionCanceled: Boolean(user.stripeSubscriptionId),
      },
    });

    await clearAuthCookie();

    return appendLegacyCookieClear(NextResponse.json({
      ok: true,
      archivedUntil: archive.purgeAfter,
      message:
        'Conta eliminada. Os dados ficam no arquivo durante 12 meses e podem ser recuperados com as credenciais antigas.',
    }));
  } catch (error) {
    console.error('Account delete error:', error);
    return NextResponse.json({ error: 'Não foi possível apagar a conta' }, { status: 500 });
  }
}
