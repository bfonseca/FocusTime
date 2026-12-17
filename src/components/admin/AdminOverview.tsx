'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AdminPageHeader,
  AdminTable,
  StatusBadge,
  EmptyState,
  Notice,
  useAdmin,
} from '@/components/admin/ui';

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

export function AdminOverview() {
  const { adminEmail } = useAdmin();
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
    return () => {
      cancelled = true;
    };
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
      <div className="admin-page">
        <AdminPageHeader
          breadcrumb={[{ label: 'Sistema', href: '/admin/overview' }]}
          title="Visão geral"
          description={`Sessão de ${adminEmail} · métricas globais da plataforma`}
        />
        <div className="surface-card rounded-lg p-8 text-center">
          <p className="font-body text-body-sm text-muted">A carregar visão geral…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-page">
        <AdminPageHeader
          breadcrumb={[{ label: 'Sistema', href: '/admin/overview' }]}
          title="Visão geral"
          description={`Sessão de ${adminEmail} · métricas globais da plataforma`}
        />
        <Notice tone="error">{error}</Notice>
        <EmptyState
          title="Erro ao carregar"
          description="Não foi possível obter os dados da visão geral."
          action={
            <button onClick={() => window.location.reload()} className="admin-btn admin-btn--primary">
              Tentar novamente
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        breadcrumb={[{ label: 'Sistema', href: '/admin/overview' }]}
        title="Visão geral"
        description={`Sessão de ${adminEmail} · métricas globais da plataforma`}
      />

      {/* KPI Grid */}
      <section aria-label="Indicadores principais" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 mb-6">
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

      {/* Recent Audit Logs */}
      <AdminTable
        rows={data?.audit.recent ?? []}
        columns={[
          {
            key: 'action',
            header: 'Ação',
            render: (row) => <span className="font-body text-body-sm">{row.action}</span>,
            cardLabel: 'Ação',
          },
          {
            key: 'entityType',
            header: 'Entidade',
            render: (row) => <span className="font-body text-body-sm text-muted">{row.entityType}</span>,
            cardLabel: 'Entidade',
          },
          {
            key: 'entityId',
            header: 'ID',
            render: (row) => <span className="font-mono text-[11px] text-muted">{row.entityId.slice(0, 12)}…</span>,
            cardLabel: 'ID',
          },
          {
            key: 'actorEmail',
            header: 'Ator',
            render: (row) => <span className="font-body text-body-sm">{row.actorEmail ?? '—'}</span>,
            cardLabel: 'Ator',
          },
          {
            key: 'createdAt',
            header: 'Data',
            render: (row) => (
              <span className="font-body text-body-sm text-muted">
                {new Date(row.createdAt).toLocaleString('pt-PT', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            ),
            cardLabel: 'Data',
          },
        ]}
        rowKey={(row) => row.id}
        empty={
          <EmptyState
            title="Sem registos de auditoria"
            description="Não há atividade recente para mostrar."
            action={
              <Link href="/admin/audit" className="admin-btn admin-btn--primary">
                Ver auditoria completa
              </Link>
            }
          />
        }
        cardBreakpoint="md"
      />

      {/* Support tickets breakdown */}
      {data && Object.keys(data.support.byStatus).length > 0 && (
        <section className="surface-card rounded-lg mt-6" aria-label="Tickets de suporte por estado">
          <div className="p-4 border-b border-[color:var(--border-subtle)]">
            <h2 className="font-headline text-headline-sm">Tickets de suporte</h2>
          </div>
          <div className="p-4 flex flex-wrap gap-4">
            {Object.entries(data.support.byStatus).map(([status, count]) => (
              <div key={status} className="surface-metric rounded-lg p-3 flex flex-col items-center gap-1 min-w-[80px]">
                <StatusBadge tone={status === 'new' ? 'info' : status === 'open' ? 'warn' : 'ok'} dot>
                  {status === 'new' ? 'Novos' : status === 'open' ? 'Em curso' : 'Fechados'}
                </StatusBadge>
                <span className="font-headline text-headline-md tabular-nums">{count}</span>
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