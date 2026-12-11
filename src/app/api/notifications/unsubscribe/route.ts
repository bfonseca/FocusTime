import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { readPrefs, readUnsubscribeToken } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') ?? '';
  const data = await readUnsubscribeToken(token);

  const page = (title: string, message: string) =>
    new NextResponse(
      `<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
       <title>${title}</title></head>
       <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#111113;color:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
       <div style="max-width:420px;padding:24px;text-align:center">
         <h1 style="font-size:20px;margin:0 0 8px">${title}</h1>
         <p style="font-size:14px;color:#a1a1aa;margin:0 0 16px">${message}</p>
         <a href="/" style="color:#f4a273;font-size:13px">focustime</a>
       </div></body></html>`,
      { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
    );

  if (!data) {
    return page('Link inválido', 'Este link de cancelamento já não é válido.');
  }

  const user = await prisma.user.findUnique({
    where: { id: data.userId },
    select: { notifications: true },
  });
  if (!user) return page('Link inválido', 'Conta não encontrada.');

  const prefs = readPrefs(user.notifications);
  const next = { ...prefs, [data.pref]: false };
  await prisma.user.update({
    where: { id: data.userId },
    data: { notifications: next as unknown as Prisma.InputJsonValue },
  });

  return page('Subscrição cancelada', 'Deixaste de receber este tipo de mensagens. Podes voltar a ativá-las na tua conta.');
}
