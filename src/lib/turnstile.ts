/**
 * Verificação server-side do Cloudflare Turnstile.
 * Docs: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export type TurnstileCheck =
  | { ok: true }
  | { ok: false; reason: 'missing' | 'not-configured' | 'invalid' | 'action' | 'hostname' | 'network'; codes?: string[] };

type SiteverifyResponse = {
  success: boolean;
  action?: string;
  hostname?: string;
  'error-codes'?: string[];
};

function secret(): string {
  return process.env.TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET || '';
}

/**
 * Valida o token do widget. Em desenvolvimento, se não houver secret
 * configurado, deixa passar; em produção falha fechado.
 */
export async function verifyTurnstile(
  token: unknown,
  options: { action: string; ip?: string | null }
): Promise<TurnstileCheck> {
  const key = secret();
  if (!key) {
    return process.env.NODE_ENV === 'production'
      ? { ok: false, reason: 'not-configured' }
      : { ok: true };
  }

  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) {
    return { ok: false, reason: 'missing' };
  }

  const body = new URLSearchParams({ secret: key, response: token });
  if (options.ip) body.set('remoteip', options.ip);

  let data: SiteverifyResponse;
  try {
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });
    if (!response.ok) return { ok: false, reason: 'network' };
    data = (await response.json()) as SiteverifyResponse;
  } catch {
    return { ok: false, reason: 'network' };
  }

  if (!data.success) {
    return { ok: false, reason: 'invalid', codes: data['error-codes'] ?? [] };
  }

  // O action tem de ser o do formulário que emitiu o token.
  if (data.action !== options.action) {
    return { ok: false, reason: 'action', codes: data['error-codes'] ?? [] };
  }

  // Allowlist opcional de hostnames (obrigatória em produção se definida).
  const allowed = (process.env.TURNSTILE_HOSTNAMES ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length > 0 && (!data.hostname || !allowed.includes(data.hostname.toLowerCase()))) {
    return { ok: false, reason: 'hostname', codes: data['error-codes'] ?? [] };
  }

  return { ok: true };
}

/** IP do cliente atrás do proxy (Cloudflare/Nginx). */
export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || null;
  return request.headers.get('x-real-ip') || request.headers.get('cf-connecting-ip') || null;
}
