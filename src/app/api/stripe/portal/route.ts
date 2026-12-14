import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { appBaseUrl, getStripe, stripeConfigured } from '@/lib/stripe';

export const dynamic = 'force-dynamic';

/** Abre o Customer Portal da Stripe (mudar plano, cancelar, faturas). */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  if (!stripeConfigured()) {
    return NextResponse.json({ error: 'Pagamentos ainda não configurados' }, { status: 503 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, stripeCustomerId: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'Conta não encontrada' }, { status: 401 });
    }
    if (!user.stripeCustomerId) {
      return NextResponse.json(
        { error: 'Ainda não existe uma subscrição para gerir.' },
        { status: 400 }
      );
    }

    const stripe = getStripe();
    const baseUrl = appBaseUrl(request.nextUrl.origin);
    const portal = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${baseUrl}/account/subscription`,
      locale: 'pt',
    });

    if (!portal.url) {
      return NextResponse.json(
        { error: 'Não foi possível abrir o portal de gestão.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ url: portal.url });
  } catch (error) {
    console.error('Stripe portal error:', error);
    return NextResponse.json(
      { error: 'Não foi possível abrir o portal de gestão. Tenta novamente.' },
      { status: 502 }
    );
  }
}
