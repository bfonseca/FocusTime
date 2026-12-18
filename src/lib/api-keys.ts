import crypto from 'crypto';

export const API_KEY_PREFIX = 'ft_live_';
export const API_KEY_SCOPES = ['read', 'write'] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

/** Hash usado para guardar a chave; a chave original nunca é persistida. */
export function hashApiKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

export function generateApiKey(): { key: string; prefix: string; keyHash: string } {
  const key = `${API_KEY_PREFIX}${crypto.randomBytes(32).toString('base64url')}`;
  return {
    key,
    prefix: key.slice(0, 15),
    keyHash: hashApiKey(key),
  };
}

export function normalizeApiKeyScopes(input?: unknown): ApiKeyScope[] {
  const raw = Array.isArray(input) ? input : [];
  const scopes = new Set<ApiKeyScope>();
  for (const item of raw) {
    if (item === 'read' || item === 'write') scopes.add(item);
  }
  if (scopes.size === 0) {
    scopes.add('read');
    scopes.add('write');
  }
  if (scopes.has('write')) scopes.add('read');
  return Array.from(scopes);
}
