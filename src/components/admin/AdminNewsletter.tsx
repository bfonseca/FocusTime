'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AdminNav } from '@/components/admin/AdminNav';

interface Subscriber {
  id: string;
  email: string;
  name: string;
  notifications: {
    newsletter: boolean;
    productUpdates: boolean;
    campaigns: boolean;
    supportReplies: boolean;
  };
}

interface Campaign {
  id: string;
  key: string;
  active: boolean;
  subject: string;
  createdAt: string;
}

export default function AdminNewsletter({ adminEmail }: { adminEmail: string }) {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    newsletter: 0,
    productUpdates: 0,
    campaigns: 0,
    supportReplies: 0,
  });
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/newsletter', { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível carregar a newsletter.');
        return;
      }
      setSubscribers(body.subscribers ?? []);
      setCampaigns(body.campaigns ?? []);
      setCounts(body.counts ?? { total: 0, newsletter: 0, productUpdates: 0, campaigns: 0, supportReplies: 0 });
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return subscribers;
    return subscribers.filter(
      (s) => s.email.toLowerCase().includes(term) || s.name.toLowerCase().includes(term)
    );
  }, [q, subscribers]);

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Newsletter</h1>
          <p className="font-body text-body-sm text-muted">
            Sessão de {adminEmail} · subscritores e campanhas
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/admin/newsletter?format=csv"
            className="pill-track rounded-full px-3 py-2 font-label text-[11px]"
          >
            Exportar CSV
          </a>
          <button type="button" onClick={() => void load()} disabled={loading} className="pill-track rounded-full px-3 py-2 font-label text-[11px] disabled:opacity-60">
            {loading ? 'A atualizar…' : 'Atualizar'}
          </button>
        </div>
      </header>
      <AdminNav current="/admin/newsletter" />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
        {[
          ['total', 'Verificados'],
          ['newsletter', 'Newsletter'],
          ['productUpdates', 'Novidades'],
          ['campaigns', 'Campanhas'],
          ['supportReplies', 'Respostas suporte'],
        ].map(([key, label]) => (
          <div key={key} className="surface-card rounded-lg p-3">
            <p className="font-label text-[10px] uppercase text-muted">{label}</p>
            <p className="font-headline text-headline-md">{counts[key as keyof typeof counts]}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
        <section className="surface-card rounded-lg p-3">
          <div className="flex flex-wrap items-end justify-between gap-2 mb-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[10px] text-muted">Pesquisar subscritor</span>
              <input
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder="email ou nome…"
                className="pill-track rounded-md px-3 py-2 font-body text-body-sm"
              />
            </label>
            <span className="font-label text-[10px] text-muted">{filtered.length} de {subscribers.length}</span>
          </div>
          {error && <p className="font-body text-body-sm text-[color:var(--accent)] mb-2">{error}</p>}
          {loading ? (
            <p className="font-body text-body-sm text-muted">A carregar…</p>
          ) : filtered.length === 0 ? (
            <p className="font-body text-body-sm text-muted">Sem subscritores.</p>
          ) : (
            <div className="overflow-x-auto max-h-[70vh] overflow-y-auto">
              <table className="w-full text-left font-body text-body-sm">
                <thead className="font-label text-[10px] text-muted">
                  <tr>
                    <th className="p-2">Email</th>
                    <th className="p-2">Nome</th>
                    <th className="p-2">News</th>
                    <th className="p-2">Novid.</th>
                    <th className="p-2">Camp.</th>
                    <th className="p-2">Suporte</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id} className="border-t border-[color:var(--border-subtle)]">
                      <td className="p-2">{s.email}</td>
                      <td className="p-2 text-muted">{s.name || '—'}</td>
                      <td className="p-2">{s.notifications.newsletter ? 'Sim' : 'Não'}</td>
                      <td className="p-2">{s.notifications.productUpdates ? 'Sim' : 'Não'}</td>
                      <td className="p-2">{s.notifications.campaigns ? 'Sim' : 'Não'}</td>
                      <td className="p-2">{s.notifications.supportReplies ? 'Sim' : 'Não'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="surface-card rounded-lg p-3 flex flex-col gap-3">
          <div>
            <h2 className="font-headline text-headline-md">Campanhas</h2>
            <p className="font-body text-body-sm text-muted">
              O envio é feito no separador Newsletters do gestor de conteúdo.
            </p>
          </div>
          {campaigns.length === 0 ? (
            <p className="font-body text-body-sm text-muted">Sem campanhas.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {campaigns.map((c) => (
                <li key={c.id} className="rounded-md p-2 pill-track flex flex-col gap-1">
                  <span className="font-label text-[11px]">{c.subject || c.key}</span>
                  <span className="font-label text-[10px] text-muted">
                    {c.active ? 'Ativa' : 'Inativa'} · {new Date(c.createdAt).toLocaleDateString('pt-PT')}
                  </span>
                  <Link href="/admin" className="font-label text-[10px] text-accent">
                    Editar no conteúdo
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
