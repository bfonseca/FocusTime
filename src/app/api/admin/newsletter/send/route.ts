import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { mailLayout, sendMail, mailFrom } from '@/lib/mail';
import { subscribers, unsubscribeToken } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

const schema = z.object({ id: z.string().min(1) });

function toHtml(body: string) {
  return body
    .split(/\n{2,}/)
    .map((chunk) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#d4d4d8">${escapeHtml(
      chunk
    ).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export async function POST(request: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });

  const item = await prisma.contentItem.findUnique({ where: { id: parsed.data.id } });
  if (!item || item.type !== 'newsletter') {
    return NextResponse.json({ error: 'Newsletter não encontrada' }, { status: 404 });
  }

  const data = (item.data ?? {}) as Record<string, unknown>;
  const subject = String(data.subject ?? 'Novidades do focustime');
  const body = String(data.body ?? '');
  if (!body.trim()) return NextResponse.json({ error: 'Newsletter sem texto' }, { status: 400 });

  const recipients = await subscribers('newsletter');
  let sent = 0;
  let skipped = 0;
  const failed: string[] = [];

  for (const user of recipients) {
    try {
      const token = await unsubscribeToken(user.id, 'newsletter');
      const unsubscribeUrl = `${request.nextUrl.origin}/api/notifications/unsubscribe?token=${token}`;
      const result = await sendMail({
        to: user.email,
        subject,
        html: mailLayout(
          subject,
          `${toHtml(body)}
           <p style="margin:20px 0 0;font-size:11px;color:#8e8e93">
             Recebes isto porque aceitaste a newsletter.
             <a href="${unsubscribeUrl}" style="color:#f4a273">Cancelar subscrição</a>
           </p>`
        ),
      });
      if (result.skipped) skipped += 1;
      else sent += 1;
    } catch (error) {
      console.error('Newsletter send error:', user.email, error);
      failed.push(user.email);
    }
  }

  await prisma.contentItem.update({
    where: { id: item.id },
    data: {
      data: {
        ...data,
        lastSentAt: new Date().toISOString(),
        lastSentCount: sent,
      } as Prisma.InputJsonValue,
    },
  });

  return NextResponse.json({ ok: true, sent, skipped, failed, from: mailFrom() });
}
