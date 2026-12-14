'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminNav } from '@/components/admin/AdminNav';

interface OverviewData {
  users: {
    total: number;
    byTier: Record<string, number>;
    verified: number;
    newLast30Days: number;
    subscriptionStatus: {
      active: number;
      trialing: number;
      pastDue: number;
    };
  };
  revenue: {
    mrrCents: number;
    arrCents: number;
  };
  teams: {
    total: number;
    members: number;
  };
  content: {
    clients: number;
    projects: number;
    tasks: number;
  };
  timer: {
    completedSessions: number;
    totalHours: number;
  };
  support: {
    byStatus: Record<string, number>;
    total: number;
  };
  newsletter: {
    subscribers: number;
  };
  audit: {
    recent: Array<{
      id: string;
      action: string;
      entityType: string;
      entityId: string;
      actorEmail: string | null;
      createdAt: string;
      metadata: Record<string, unknown> | null;
    }>;
  };
}

interface AdminOverviewProps {
  adminEmail: string;
}

export function AdminOverview({ adminEmail }: AdminOverviewProps) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function fetchData() {
      try {
        const res = await fetch('/api/admin/overview', { cache: 'no-store' });
        if (!res.ok) throw new Error('Falha ao carregar dados');
        const json = await res.json();
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Erro desconhecido');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchData();
    return () => { cancelled = true; };
  }, []);

  const formatCurrency = (cents: number) => {
    const euros = cents / 100;
    return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(euros);
  };

  const formatNumber = (num: number) => new Intl.NumberFormat('pt-PT').format(num);

  const kpiCards = [
    { label: 'Utilizadores', value: data?.users.total ?? 0, formatter: formatNumber, href: '/admin/users' },
    { label: 'Verificados', value: data?.users.verified ?? 0, formatter: formatNumber, href: '/admin/users' },
    { label: 'Novos (30d)', value: data?.users.newLast30Days ?? 0, formatter: formatNumber, href: '/admin/users' },
    { label: 'Subs. ativas', value: data?.users.subscriptionStatus.active ?? 0, formatter: formatNumber, href: '/admin/subscriptions' },
    { label: 'Trial', value: data?.users.subscriptionStatus.trialing ?? 0, formatter: formatNumber, href: '/admin/subscriptions' },
    { label: 'Past due', value: data?.users.subscriptionStatus.pastDue ?? 0, formatter: formatNumber, href: '/admin/subscriptions' },
    { label: 'MRR', value: data?.revenue.mrrCents ?? 0, formatter: formatCurrency, href: '/admin/payments' },
    { label: 'ARR', value: data?.revenue.arrCents ?? 0, formatter: formatCurrency, href: '/admin/payments' },
    { label: 'Equipas', value: data?.teams.total ?? 0, formatter: formatNumber, href: '/admin/teams' },
    { label: 'Membros equipa', value: data?.teams.members ?? 0, formatter: formatNumber, href: '/admin/teams' },
    { label: 'Clientes', value: data?.content.clients ?? 0, formatter: formatNumber, href: '/admin/users' },
    { label: 'Projetos', value: data?.content.projects ?? 0, formatter: formatNumber, href: '/admin/users' },
    { label: 'Tarefas', value: data?.content.tasks ?? 0, formatter: formatNumber, href: '/admin/users' },
    { label: 'Sessões concluídas', value: data?.timer.completedSessions ?? 0, formatter: formatNumber, href: '/admin/users' },
    { label: 'Horas totais', value: data?.timer.totalHours ?? 0, formatter: formatNumber, href: '/admin/users' },
    { label: 'Tickets suporte', value: data?.support.total ?? 0, formatter: formatNumber, href: '/admin/support' },
    { label: 'Newsletter', value: data?.newsletter.subscribers ?? 0, formatter: formatNumber, href: '/admin/newsletter' },
  ];

  if (loading) {
    return (
      <div className="min-h-screen w-full px-4 py-6 md:px-8" data-study="essencial" data-theme="dark">
        <AdminNav current="/admin/overview" />
        <div className="surface-card rounded-lg p-8 text-center">
          <p className="font-body text-body-sm text-muted">A carregar visão geral…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen w-full px-4 py-6 md:px-8" data-study="essencial" data-theme="dark">
        <AdminNav current="/admin/overview" />
        <div className="surface-card rounded-lg p-8 text-center">
          <p className="font-body text-body-sm text-accent">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="btn-accent rounded-full px-4 py-2 font-label text-[11px] mt-3"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8" data-study="essencial" data-theme="dark">
      <AdminNav current="/admin/overview" />

      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Visão geral</h1>
          <p className="font-body text-body-sm text-muted">
            Sessão de {adminEmail} · métricas globais da plataforma
          </p>
        </div>
      </header>

      {/* KPI Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 mb-6" aria-label="Indicadores principais">
        {kpiCards.map((kpi, idx) => (
          <Link
            key={`${kpi.label}-${idx}`}
            href={kpi.href}
            className="surface-card rounded-lg p-4 hover:shadow-lg transition-shadow cursor-pointer"
          >
            <p className="font-label text-[11px] text-muted mb-1">{kpi.label}</p>
            <p className="font-headline text-headline-md tabular-nums">{kpi.formatter(kpi.value)}</p>
          </Link>
        ))}
      </section>

      {/* Shortcuts */}
      <section className="surface-panel rounded-lg p-4 mb-6" aria-label="Atalhos de navegação">
        <h2 className="font-headline text-headline-sm mb-3">Atalhos</h2>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/users" className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] hover:btn-accent transition-colors">
            Utilizadores
          </Link>
          <Link href="/admin/subscriptions" className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] hover:btn-accent transition-colors">
            Subscrições
          </Link>
          <Link href="/admin/payments" className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] hover:btn-accent transition-colors">
            Pagamentos
          </Link>
          <Link href="/admin/audit" className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] hover:btn-accent transition-colors">
            Auditoria
          </Link>
          <Link href="/admin/support" className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] hover:btn-accent transition-colors">
            Suporte
          </Link>
        </div>
      </section>

      {/* Recent Audit Logs */}
      <section className="surface-card rounded-lg" aria-label="Registos de auditoria recentes">
        <div className="p-4 border-b border-[color:var(--border-subtle)]">
          <h2 className="font-headline text-headline-sm">Últimos registos de auditoria</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left" role="table">
            <thead>
              <tr className="border-b border-[color:var(--border-subtle)]">
                <th className="p-3 font-label text-[11px] text-muted uppercase tracking-wider">Ação</th>
                <th className="p-3 font-label text-[11px] text-muted uppercase tracking-wider">Entidade</th>
                <th className="p-3 font-label text-[11px] text-muted uppercase tracking-wider">ID</th>
                <th className="p-3 font-label text-[11px] text-muted uppercase tracking-wider">Ator</th>
                <th className="p-3 font-label text-[11px] text-muted uppercase tracking-wider">Data</th>
              </tr>
            </thead>
            <tbody>
              {data?.audit.recent.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-4 text-center font-body text-body-sm text-muted">
                    Sem registos de auditoria
                  </td>
                </tr>
              ) : (
                data?.audit.recent.map((log) => (
                  <tr key={log.id} className="border-b border-[color:var(--border-subtle)] last:border-0 hover:bg-[color:var(--bg-card)] transition-colors">
                    <td className="p-3 font-body text-body-sm">{log.action}</td>
                    <td className="p-3 font-body text-body-sm text-muted">{log.entityType}</td>
                    <td className="p-3 font-mono text-[11px] text-muted">{log.entityId.slice(0, 12)}…</td>
                    <td className="p-3 font-body text-body-sm">{log.actorEmail ?? '—'}</td>
                    <td className="p-3 font-body text-body-sm text-muted">
                      {new Date(log.createdAt).toLocaleString('pt-PT', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="p-3 border-t border-[color:var(--border-subtle)] text-right">
          <Link href="/admin/audit" className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] hover:btn-accent transition-colors">
            Ver todos
          </Link>
        </div>
      </section>

      {/* Support tickets breakdown */}
      {data && Object.keys(data.support.byStatus).length > 0 && (
        <section className="surface-card rounded-lg mt-6" aria-label="Tickets de suporte por estado">
          <div className="p-4 border-b border-[color:var(--border-subtle)]">
            <h2 className="font-headline text-headline-sm">Tickets de suporte</h2>
          </div>
          <div className="p-4 flex flex-wrap gap-4">
            {Object.entries(data.support.byStatus).map(([status, count]) => (
              <div key={status} className="surface-metric rounded-lg p-3 flex flex-col items-center gap-1 min-w-[80px]">
                <span className="font-headline text-headline-md tabular-nums">{count}</span>
                <span className="font-label text-[10px] text-muted capitalize">
                  {status === 'new' ? 'Novos' : status === 'open' ? 'Em curso' : 'Fechados'}
                </span>
              </div>
            ))}
            <Link
              href="/admin/support"
              className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] self-end hover:btn-accent transition-colors"
            >
              Gerir tickets
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
