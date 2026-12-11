import nodemailer, { type Transporter } from 'nodemailer';

const PORT = Number(process.env.SMTP_PORT ?? 587);

export function mailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transporter: Transporter | null = null;

function getTransport(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: PORT,
      secure: PORT === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export function mailFrom() {
  return process.env.MAIL_FROM ?? process.env.SMTP_USER ?? 'focustime@ileve.com.pt';
}

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Envia email por SMTP. Sem SMTP configurado não atira erro: registra no log e
 * devolve `{ skipped: true }` para o fluxo continuar (útil em desenvolvimento).
 */
export async function sendMail(message: MailMessage): Promise<{ skipped: boolean }> {
  if (!mailConfigured()) {
    console.warn(
      `[mail] SMTP não configurado — email ignorado (${message.subject} → ${message.to})`
    );
    return { skipped: true };
  }
  await getTransport().sendMail({
    from: mailFrom(),
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text ?? stripHtml(message.html),
  });
  return { skipped: false };
}

function stripHtml(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Moldura comum dos emails. */
export function mailLayout(title: string, bodyHtml: string) {
  return `<!doctype html>
<html lang="pt"><body style="margin:0;padding:24px;background:#111113;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#f4f4f5">
  <div style="max-width:520px;margin:0 auto;background:#1c1c1e;border:1px solid #2e2e32;border-radius:14px;padding:24px">
    <p style="margin:0 0 18px;font-size:18px;letter-spacing:-0.3px"><strong>focus</strong><span style="opacity:.75">time</span></p>
    <h1 style="margin:0 0 12px;font-size:20px;font-weight:600">${title}</h1>
    ${bodyHtml}
    <p style="margin:24px 0 0;font-size:11px;color:#8e8e93">focustime · ileve.com.pt</p>
  </div>
</body></html>`;
}

export function codeEmail(code: string) {
  return mailLayout(
    'Confirma o teu email',
    `<p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#d4d4d8">Introduce este código para activar a conta. Expira em 15 minutos.</p>
     <p style="margin:0 0 14px;font-size:34px;letter-spacing:10px;font-weight:700">${code}</p>
     <p style="margin:0;font-size:12px;color:#8e8e93">Se não foste tu, ignora este email.</p>`
  );
}
