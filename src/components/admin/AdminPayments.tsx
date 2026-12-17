'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AdminPageHeader,
  AdminToolbar,
  AdminTable,
  StatusBadge,
  EmptyState,
  Notice,
  AdminFormSection,
} from '@/components/admin/ui';
import { type AdminBreadcrumbItem } from '@/components/admin/ui/AdminPageHeader';
import { useAdmin } from '@/components/admin/ui/AdminShell';
import { Select } from '@/components/ui/Select';

interface SummaryData {
  activeSubscriptions: number;
  trialingSubscriptions: number;
  pastDueSubscriptions: number;
  mrrCents: number;
  arrCents: number;
  currency: string;
}

interface NormalizedInvoice {
  id: string;
  number: string;
  customerName: string | null;
  customerEmail: string | null;
  amountDue: number;
  amountPaid: number;
  currency: string;
  status: string;
  created: string;
  hostedInvoiceUrl: string | null;
  invoicePdf: string | null;
  subscriptionId: string | null;
}

interface NormalizedPayment {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created: string;
  refunded: boolean;
  customerName: string | null;
  customerEmail: string | null;
  receiptUrl: string | null;
  description: string | null;
}

interface ApiResponse {
  configured: boolean;
  summary: SummaryData | null;
  invoices: NormalizedInvoice[];
  payments: NormalizedPayment[];
  error?: string;
}

const STATUS_LABELS_INVOICE: Record<string, string> = {
  draft: 'Rascunho',
  open: 'Em aberto',
  paid: 'Paga',
  uncollectible: 'Incobrável',
  void: 'Anulada',
};

const STATUS_LABELS_PAYMENT: Record<string, string> = {
  succeeded: 'Sucesso',
  pending: 'Pendente',
  failed: 'Falhou',
  canceled: 'Cancelado',
  processing: 'A processar',
  requires_action: 'Ação necessária',
  requires_payment_method: 'Método necessário',
  requires_confirmation: 'Confirmação necessária',
  requires_capture: 'Captura necessária',
};

const INVOICE_STATUS_TONES: Record<string, 'ok' | 'warn' | 'danger' | 'info' | 'neutral'> = {
  paid: 'ok',
  open: 'warn',
  draft: 'info',
  uncollectible: 'danger',
  void: 'neutral',
};

const PAYMENT_STATUS_TONES: Record<string, 'ok' | 'warn' | 'danger' | 'info' | 'neutral'> = {
  succeeded: 'ok',
  pending: 'warn',
  processing: 'info',
  requires_action: 'warn',
  requires_payment_method: 'warn',
  requires_confirmation: 'warn',
  requires_capture: 'warn',
  failed: 'danger',
  canceled: 'neutral',
};

const PERIOD_OPTIONS = [
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
  { value: 'all', label: 'Todos' },
] as const;

type PeriodValue = (typeof PERIOD_OPTIONS)[number]['value'];

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatAmount(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}

function formatLargeAmount(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(cents / 100);
  } catch {
    return `${Math.round(cents / 100).toLocaleString('pt-PT')} ${currency.toUpperCase()}`;
  }
}

function filterByPeriod<T extends { created: string }>(items: T[], period: PeriodValue): T[] {
  if (period === 'all') return items;
  const now = Date.now();
  const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  return items.filter((item) => new Date(item.created).getTime() >= cutoff);
}

function filterByStatus<T extends { status: string }>(items: T[], status: string | null): T[] {
  if (!status || status === 'all') return items;
  return items.filter((item) => item.status === status);
}

function getUniqueStatuses<T extends { status: string }>(items: T[]): string[] {
  const set = new Set(items.map((item) => item.status));
  return Array.from(set).sort();
}

export function AdminPayments() {
  const { adminEmail } = useAdmin();
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string | null>(null);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string | null>(null);
  const [periodFilter, setPeriodFilter] = useState<PeriodValue>('30d');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/payments', { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível carregar os dados de faturação.');
        return;
      }
      setError(null);
      setData(body as ApiResponse);
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return (
      <div className="admin-page">
        <AdminPageHeader
          breadcrumb={[
            { label: 'Administração', href: '/admin' },
            { label: 'Pagamentos e Faturação' },
          ]}
          title="Pagamentos e Faturação"
          description={`${adminEmail} · visão geral de faturação Stripe`}
          actions={
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="admin-btn admin-btn--sm"
            >
              {loading ? 'A atualizar…' : 'Atualizar'}
            </button>
          }
        />
        <div className="surface-card rounded-lg p-8 text-center font-body text-body-sm text-muted">
          A carregar…
        </div>
      </div>
    );
  }

  const { configured, summary, invoices, payments } = data;

  const filteredInvoices = filterByStatus(filterByPeriod(invoices, periodFilter), invoiceStatusFilter);
  const filteredPayments = filterByStatus(filterByPeriod(payments, periodFilter), paymentStatusFilter);
  const invoiceStatuses = getUniqueStatuses(invoices);
  const paymentStatuses = getUniqueStatuses(payments);

  const breadcrumb: AdminBreadcrumbItem[] = [
    { label: 'Administração', href: '/admin' },
    { label: 'Pagamentos e Faturação' },
  ];

  const handleRefresh = () => {
    void load();
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        breadcrumb={breadcrumb}
        title="Pagamentos e Faturação"
        description={`${adminEmail} · visão geral de faturação Stripe`}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="admin-btn admin-btn--sm"
            >
              {loading ? 'A atualizar…' : 'Atualizar'}
            </button>
            <Link href="/admin" className="admin-btn admin-btn--sm">
              Administração
            </Link>
            <Link href="/" className="admin-btn admin-btn--sm admin-btn--primary">
              Voltar à app
            </Link>
          </div>
        }
      />

      {!configured && (
        <Notice tone="info">
          A Stripe não está configurada — configure <code className="admin-code">STRIPE_SECRET_KEY</code> nas variáveis de ambiente para ver os dados de faturação.
        </Notice>
      )}

      {status && <Notice tone="success" onDismiss={() => setStatus(null)}>{status}</Notice>}
      {error && <Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice>}

      {configured && summary && (
        <AdminFormSection title="Resumo de faturação" collapsibleOnMobile={false}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="surface-metric rounded-lg p-4">
              <dt className="font-label text-[10px] uppercase tracking-wider text-muted">MRR</dt>
              <dd className="font-metric text-metric-lg mt-1">{formatLargeAmount(summary.mrrCents, summary.currency)}</dd>
              <p className="font-body text-body-xs text-muted mt-0.5">Receita mensal recorrente</p>
            </div>
            <div className="surface-metric rounded-lg p-4">
              <dt className="font-label text-[10px] uppercase tracking-wider text-muted">ARR</dt>
              <dd className="font-metric text-metric-lg mt-1">{formatLargeAmount(summary.arrCents, summary.currency)}</dd>
              <p className="font-body text-body-xs text-muted mt-0.5">Receita anual recorrente</p>
            </div>
            <div className="surface-metric rounded-lg p-4">
              <dt className="font-label text-[10px] uppercase tracking-wider text-muted">Subscrições ativas</dt>
              <dd className="font-metric text-metric-lg mt-1">{summary.activeSubscriptions + summary.trialingSubscriptions}</dd>
              <p className="font-body text-body-xs text-muted mt-0.5">
                {summary.activeSubscriptions} ativas · {summary.trialingSubscriptions} em trial
              </p>
            </div>
            <div className="surface-metric rounded-lg p-4">
              <dt className="font-label text-[10px] uppercase tracking-wider text-muted">Em atraso</dt>
              <dd className="font-metric text-metric-lg mt-1 text-[color:var(--warn)]">{summary.pastDueSubscriptions}</dd>
              <p className="font-body text-body-xs text-muted mt-0.5">Past due</p>
            </div>
          </div>
        </AdminFormSection>
      )}

      <AdminFormSection title="Pagamentos recentes" collapsibleOnMobile={false}>
        {!configured ? (
          <EmptyState title="Stripe não configurada" description="Configure a Stripe para ver os pagamentos." />
        ) : payments.length === 0 ? (
          <EmptyState title="Sem pagamentos" description="Ainda não existem pagamentos registados." />
        ) : (
          <>
            <AdminToolbar
              filters={
                <div className="flex flex-wrap items-center gap-2">
                  <label className="font-label text-[11px] text-muted">Período:</label>
                  <Select
                    size="sm"
                    className="w-auto"
                    value={periodFilter}
                    onChange={(next) => setPeriodFilter(next as PeriodValue)}
                    options={PERIOD_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
                  />
                  <label className="font-label text-[11px] text-muted">Estado:</label>
                  <Select
                    size="sm"
                    className="w-auto"
                    value={paymentStatusFilter ?? 'all'}
                    onChange={(next) => setPaymentStatusFilter(next === 'all' ? null : next)}
                    options={[
                      { value: 'all', label: 'Todos' },
                      ...paymentStatuses.map((s) => ({ value: s, label: STATUS_LABELS_PAYMENT[s] ?? s })),
                    ]}
                  />
                </div>
              }
            />

            <AdminTable<NormalizedPayment>
              rows={filteredPayments}
              columns={[
                {
                  key: 'created',
                  header: 'Data',
                  cardLabel: 'Data',
                  render: (row) => <span className="whitespace-nowrap">{formatDate(row.created)}</span>,
                },
                {
                  key: 'customer',
                  header: 'Cliente',
                  cardLabel: 'Cliente',
                  render: (row) => (
                    <div className="min-w-0">
                      <div>{row.customerName ?? row.customerEmail ?? '—'}</div>
                      {row.customerEmail && row.customerName && (
                        <div className="font-body text-body-xs text-muted">{row.customerEmail}</div>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'amount',
                  header: 'Valor',
                  cardLabel: 'Valor',
                  className: 'text-right',
                  render: (row) => (
                    <span className="font-metric text-metric-sm tabular-nums">
                      {formatAmount(row.amount, row.currency)}
                      {row.refunded && <span className="ml-1 font-label text-[10px] text-[color:var(--warn)]">(reembolsado)</span>}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Estado',
                  cardLabel: 'Estado',
                  render: (row) => (
                    <StatusBadge tone={PAYMENT_STATUS_TONES[row.status] ?? 'neutral'}>
                      {STATUS_LABELS_PAYMENT[row.status] ?? row.status}
                    </StatusBadge>
                  ),
                },
                {
                  key: 'description',
                  header: 'Descrição',
                  cardLabel: 'Descrição',
                  className: 'max-w-xs',
                  render: (row) => (
                    <span className="text-muted truncate max-w-xs" title={row.description ?? ''}>
                      {row.description ?? '—'}
                    </span>
                  ),
                },
                {
                  key: 'receipt',
                  header: 'Recibo',
                  cardLabel: 'Recibo',
                  className: 'text-right',
                  render: (row) =>
                    row.receiptUrl ? (
                      <a
                        href={row.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-btn admin-btn--sm"
                      >
                        Ver recibo
                      </a>
                    ) : (
                      <span className="text-muted">—</span>
                    ),
                },
              ]}
              rowKey={(row) => row.id}
              loading={loading}
              empty={
                <EmptyState
                  title="Sem pagamentos"
                  description="Nenhum pagamento para os filtros selecionados."
                />
              }
              cardBreakpoint="md"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[color:var(--border-subtle)]">
              <p className="font-body text-body-xs text-muted">
                A mostrar {filteredPayments.length} de {payments.length} pagamentos
              </p>
              <div className="flex items-center gap-2">
                <a
                  href="https://dashboard.stripe.com/payments"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="admin-btn admin-btn--sm"
                >
                  Ver no Dashboard Stripe
                </a>
              </div>
            </div>
          </>
        )}
      </AdminFormSection>

      <AdminFormSection title="Faturas recentes" collapsibleOnMobile={false}>
        {!configured ? (
          <EmptyState title="Stripe não configurada" description="Configure a Stripe para ver as faturas." />
        ) : invoices.length === 0 ? (
          <EmptyState title="Sem faturas" description="Ainda não existem faturas emitidas." />
        ) : (
          <>
            <AdminToolbar
              filters={
                <div className="flex flex-wrap items-center gap-2">
                  <label className="font-label text-[11px] text-muted">Período:</label>
                  <Select
                    size="sm"
                    className="w-auto"
                    value={periodFilter}
                    onChange={(next) => setPeriodFilter(next as PeriodValue)}
                    options={PERIOD_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
                  />
                  <label className="font-label text-[11px] text-muted">Estado:</label>
                  <Select
                    size="sm"
                    className="w-auto"
                    value={invoiceStatusFilter ?? 'all'}
                    onChange={(next) => setInvoiceStatusFilter(next === 'all' ? null : next)}
                    options={[
                      { value: 'all', label: 'Todos' },
                      ...invoiceStatuses.map((s) => ({ value: s, label: STATUS_LABELS_INVOICE[s] ?? s })),
                    ]}
                  />
                </div>
              }
            />

            <AdminTable<NormalizedInvoice>
              rows={filteredInvoices}
              columns={[
                {
                  key: 'created',
                  header: 'Data',
                  cardLabel: 'Data',
                  render: (row) => <span className="whitespace-nowrap">{formatDate(row.created)}</span>,
                },
                {
                  key: 'number',
                  header: 'Número',
                  cardLabel: 'Número',
                  render: (row) => <span className="font-mono text-xs">{row.number ?? '—'}</span>,
                },
                {
                  key: 'customer',
                  header: 'Cliente',
                  cardLabel: 'Cliente',
                  render: (row) => (
                    <div className="min-w-0">
                      <div>{row.customerName ?? row.customerEmail ?? '—'}</div>
                      {row.customerEmail && row.customerName && (
                        <div className="font-body text-body-xs text-muted">{row.customerEmail}</div>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'amountDue',
                  header: 'Devido',
                  cardLabel: 'Devido',
                  className: 'text-right',
                  render: (row) => (
                    <span className="font-metric text-metric-sm tabular-nums">{formatAmount(row.amountDue, row.currency)}</span>
                  ),
                },
                {
                  key: 'amountPaid',
                  header: 'Pago',
                  cardLabel: 'Pago',
                  className: 'text-right',
                  render: (row) => (
                    <span className="font-metric text-metric-sm tabular-nums">{formatAmount(row.amountPaid, row.currency)}</span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Estado',
                  cardLabel: 'Estado',
                  render: (row) => (
                    <StatusBadge tone={INVOICE_STATUS_TONES[row.status] ?? 'neutral'}>
                      {STATUS_LABELS_INVOICE[row.status] ?? row.status}
                    </StatusBadge>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Ações',
                  cardLabel: 'Ações',
                  className: 'text-right',
                  render: (row) => (
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {row.hostedInvoiceUrl && (
                        <a
                          href={row.hostedInvoiceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="admin-btn admin-btn--sm"
                          title="Ver fatura alojada na Stripe"
                        >
                          Fatura
                        </a>
                      )}
                      {row.invoicePdf && (
                        <a
                          href={row.invoicePdf}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="admin-btn admin-btn--sm"
                          title="Descarregar PDF da fatura"
                        >
                          PDF
                        </a>
                      )}
                    </div>
                  ),
                },
              ]}
              rowKey={(row) => row.id}
              loading={loading}
              empty={
                <EmptyState
                  title="Sem faturas"
                  description="Nenhuma fatura para os filtros selecionados."
                />
              }
              cardBreakpoint="md"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[color:var(--border-subtle)]">
              <p className="font-body text-body-xs text-muted">
                A mostrar {filteredInvoices.length} de {invoices.length} faturas
              </p>
              <div className="flex items-center gap-2">
                <a
                  href="https://dashboard.stripe.com/invoices"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="admin-btn admin-btn--sm"
                >
                  Ver no Dashboard Stripe
                </a>
              </div>
            </div>
          </>
        )}
      </AdminFormSection>
    </div>
  );
}