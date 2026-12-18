'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, KeyRound, Plus, Trash2 } from 'lucide-react';

interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  expiresAt: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

function formatDate(value?: string | null) {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
  } catch {
    return value;
  }
}

export function AccountApiKeys() {
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [readScope, setReadScope] = useState(true);
  const [writeScope, setWriteScope] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revokeId, setRevokeId] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await fetch('/api/account/api-keys', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Não foi possível carregar as chaves.');
      setKeys(Array.isArray(data.keys) ? data.keys : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar as chaves.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const createKey = async () => {
    setError(null);
    setNewKey(null);
    if (!name.trim()) {
      setError('Dá um nome à chave.');
      return;
    }
    if (!readScope && !writeScope) {
      setError('Escolhe pelo menos um âmbito.');
      return;
    }
    setCreating(true);
    try {
      const scopes = [...(readScope ? ['read'] : []), ...(writeScope ? ['write'] : [])];
      const res = await fetch('/api/account/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), scopes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Não foi possível criar a chave.');
      setNewKey(data.key);
      setName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar a chave.');
    } finally {
      setCreating(false);
    }
  };

  const revoke = async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/account/api-keys/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Não foi possível revogar.');
      setRevokeId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao revogar a chave.');
    }
  };

  const copyNewKey = async () => {
    if (!newKey) return;
    try {
      await navigator.clipboard.writeText(newKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Não foi possível copiar automaticamente; seleciona e copia a chave.');
    }
  };

  return (
    <section className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-2xl">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-title text-title-md flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-accent" aria-hidden="true" />
            Chaves de API
          </h2>
          <p className="font-body text-body-sm text-muted">
            Para o teu próprio agente ou automações. A chave completa só é mostrada uma vez.
          </p>
        </div>
        <Link
          href="/docs/api"
          className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
        >
          Documentação
        </Link>
      </div>

      <div className="rounded-lg border border-[color:var(--border-subtle)] p-3 flex flex-col gap-2">
        <label className="font-label text-[11px] text-muted" htmlFor="api-key-name">
          Nome da chave
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="api-key-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Agente pessoal"
            className="pill-track rounded-full px-3 py-2 font-body text-body-sm min-w-0 flex-1"
            maxLength={80}
          />
          <button
            type="button"
            onClick={() => void createKey()}
            disabled={creating}
            className="btn-accent rounded-full px-4 py-2 font-label text-[12px] inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {creating ? 'A criar…' : 'Criar chave'}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-body text-body-sm">
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={readScope}
              onChange={(e) => setReadScope(e.target.checked)}
              className="accent-[color:var(--accent)]"
            />
            Leitura
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={writeScope}
              onChange={(e) => setWriteScope(e.target.checked)}
              className="accent-[color:var(--accent)]"
            />
            Escrita
          </label>
        </div>
      </div>

      {newKey && (
        <div className="rounded-lg border border-[color:var(--accent)]/40 p-3 flex flex-col gap-2">
          <p className="font-label text-[11px] text-accent">
            Guarda esta chave agora — não volta a ser mostrada.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="font-metric text-[11px] break-all flex-1 min-w-0">{newKey}</code>
            <button
              type="button"
              onClick={() => void copyNewKey()}
              className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1"
            >
              {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              {copied ? 'Copiada' : 'Copiar'}
            </button>
          </div>
        </div>
      )}

      {error && <p className="font-body text-body-sm text-accent">{error}</p>}

      {loading ? (
        <p className="font-body text-body-sm text-muted">A carregar chaves…</p>
      ) : keys.length === 0 ? (
        <p className="font-body text-body-sm text-muted">Ainda não tens chaves de API.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-[color:var(--border-subtle)]">
          {keys.map((key) => {
            const revoked = Boolean(key.revokedAt);
            return (
              <li key={key.id} className="py-2.5 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className={`font-label text-[12px] ${revoked ? 'line-through text-muted' : ''}`}>
                    {key.name}
                  </p>
                  <p className="font-metric text-[10.5px] text-muted">
                    {key.prefix}… · {key.scopes.join(', ')}
                  </p>
                  <p className="font-body text-[11px] text-muted">
                    Criada {formatDate(key.createdAt)} · Último uso {formatDate(key.lastUsedAt)}
                    {revoked ? ` · Revogada ${formatDate(key.revokedAt)}` : ''}
                  </p>
                </div>
                {!revoked && (
                  revokeId === key.id ? (
                    <span className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRevokeId(null)}
                        className="pill-track rounded-full px-2.5 py-1 font-label text-[10.5px]"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => void revoke(key.id)}
                        className="rounded-full px-2.5 py-1 font-label text-[10.5px] bg-red-500/15 text-red-600 dark:text-red-300"
                      >
                        Confirmar revogação
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setRevokeId(key.id)}
                      className="pill-track rounded-full px-2.5 py-1 font-label text-[10.5px] inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" /> Revogar
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
