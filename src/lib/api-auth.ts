import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashApiKey, type ApiKeyScope } from '@/lib/api-keys';
import { getEffectiveTier } from '@/lib/resource-access';

export interface ApiAuth {
  userId: string;
  tier: string;
  keyId: string;
  scopes: ApiKeyScope[];
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 120;

const globalRate = globalThis as unknown as {
  __ftApiRate?: Map<string, number[]>;
};
const rateBuckets = (globalRate.__ftApiRate ??= new Map<string, number[]>());

function checkRateLimit(keyId: string): { ok: boolean; retryAfter?: number } {
  const now = Date.now();
  const recent = (rateBuckets.get(keyId) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(keyId, recent);
    return { ok: false, retryAfter: 60 };
  }
  recent.push(now);
  rateBuckets.set(keyId, recent);
  return { ok: true };
}

export function apiJsonError(
  message: string,
  status: number,
  code: string,
  extra?: Record<string, unknown>,
  headers?: Record<string, string>
): NextResponse {
  return NextResponse.json(
    { error: message, code, ...(extra ?? {}) },
    { status, headers: { 'Cache-Control': 'no-store', ...(headers ?? {}) } }
  );
}

export async function requireApiAuth(
  request: NextRequest,
  scope: ApiKeyScope = 'read'
): Promise<{ auth?: ApiAuth; response?: NextResponse }> {
  const authorization = request.headers.get('authorization') || '';
  const bearer = authorization.toLowerCase().startsWith('bearer ')
    ? authorization.slice(7).trim()
    : '';
  const token = bearer || request.headers.get('x-api-key')?.trim() || '';

  if (!token) {
    return {
      response: apiJsonError(
        'Autenticação necessária: envia Authorization: Bearer <chave> ou X-API-Key.',
        401,
        'MISSING_API_KEY',
        undefined,
        { 'WWW-Authenticate': 'Bearer' }
      ),
    };
  }

  const keyHash = hashApiKey(token);
  const record = await prisma.apiKey.findUnique({
    where: { keyHash },
    include: { user: { select: { id: true, tier: true, suspendedAt: true } } },
  });

  if (
    !record ||
    record.revokedAt ||
    (record.expiresAt && record.expiresAt.getTime() < Date.now()) ||
    !record.user ||
    record.user.suspendedAt
  ) {
    return { response: apiJsonError('Chave de API inválida, expirada ou revogada.', 401, 'INVALID_API_KEY') };
  }

  if (!record.scopes.includes(scope)) {
    return {
      response: apiJsonError(
        `Esta chave não tem o âmbito necessário (${scope}).`,
        403,
        'INSUFFICIENT_SCOPE'
      ),
    };
  }

  const rate = checkRateLimit(record.id);
  if (!rate.ok) {
    return {
      response: apiJsonError('Demasiados pedidos. Tenta novamente dentro de momentos.', 429, 'RATE_LIMITED', undefined, {
        'Retry-After': String(rate.retryAfter ?? 60),
      }),
    };
  }

  await prisma.apiKey
    .update({ where: { id: record.id }, data: { lastUsedAt: new Date() } })
    .catch(() => {});

  const tier = await getEffectiveTier(record.userId);
  return {
    auth: {
      userId: record.userId,
      tier,
      keyId: record.id,
      scopes: record.scopes.filter((s): s is ApiKeyScope => s === 'read' || s === 'write'),
    },
  };
}
