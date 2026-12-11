import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { mailLayout, sendMail } from '@/lib/mail';
import { readPrefs } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

const schema = z.object({
  id: z.string().min(1),
  reply: z.string().min(2).max(5000),
});

/** Resposta a um ticket de suporte: guarda o texto e avisa o autor por email. */
export async function POST(request: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  }

  const item = await prisma.contentItem.findUnique({ where: { id: parsed.data.id } });
  if (!item || item.type !== 'support') {
    return NextResponse.json({ error: 'Ticket não encontrado' }, { status: 404 });
  }

  const data = (item.data ?? {}) as Record<string, unknown>;
  const email = String(data.email ?? '').toLowerCase();
  const subject = String(data.subject ?? 'Pedido de suporte');

  const nextData: Record<string, unknown> = {
    ...data,
    reply: parsed.data.reply,
    repliedAt: new Date().toISOString(),
    status: 'closed',
  };

  await prisma.contentItem.update({
    where: { id: item.id },
    data: { data: nextData as Prisma.InputJsonValue, active: item.active },
  });

  let emailed = false;
  if (email) {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { notifications: true },
    });
    const wantsReply = user ? readPrefs(user.notifications).supportReplies : true;
    if (wantsReply) {
      const result = await sendMail({
        to: email,
        subject: `focustime · resposta ao teu pedido: ${subject}`,
        html: mailLayout(
          'Respondemos ao teu pedido',
          `<p style="margin:0 0 12px;font-size:14px;color:#d4d4d8;line-height:1.55">${escapeHtml(
            parsed.data.reply
          ).replace(/\n/g, '<br>')}</p>
           <p style="margin:0;font-size:12px;color:#8e8e93">Pedido original: “${escapeHtml(subject)}”</p>`
        ),
      });
      emailed = !result.skipped;
    }
  }

  return NextResponse.json({ ok: true, emailed });
}

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
