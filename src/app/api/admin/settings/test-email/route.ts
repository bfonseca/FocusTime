import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin';
import { sendMail, mailLayout } from '@/lib/mail';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function POST() {
  const { user, response } = await requireAdmin();
  if (response) return response;

  try {
    const result = await sendMail({
      to: user.email,
      subject: 'focustime · Email de teste da administração',
      html: mailLayout(
        'Email de teste',
        `<p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#d4d4d8">Este é um email de teste enviado a partir da página de Diagnóstico e Definições da administração.</p>
         <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#d4d4d8">Se recebeste esta mensagem, a configuração SMTP está a funcionar corretamente.</p>
         <p style="margin:0;font-size:12px;color:#8e8e93">Enviado em ${new Date().toLocaleString('pt-PT')}</p>`
      ),
    });

    // Log audit
    await logAudit({
      actorId: user.id,
      action: 'settings.test_email_sent',
      entityType: 'settings',
      entityId: 'smtp',
      metadata: { skipped: result.skipped, recipient: user.email },
    });

    if (result.skipped) {
      return NextResponse.json(
        { message: 'SMTP não configurado — email ignorado (simulação em desenvolvimento)' },
        { status: 200 }
      );
    }

    return NextResponse.json({ message: 'Email de teste enviado com sucesso' });
  } catch (error) {
    console.error('Admin test email error:', error);
    await logAudit({
      actorId: user.id,
      action: 'settings.test_email_failed',
      entityType: 'settings',
      entityId: 'smtp',
      metadata: { error: error instanceof Error ? error.message : 'Erro desconhecido' },
    });
    return NextResponse.json({ error: 'Falha ao enviar email de teste' }, { status: 500 });
  }
}