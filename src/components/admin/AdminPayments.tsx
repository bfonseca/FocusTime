'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminNav } from '@/components/admin/AdminNav';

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

export function AdminPayments({ adminEmail }: { adminEmail: string }) {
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
      <div className="min-h-screen w-full px-4 py-6 md:px-8">
        <AdminNav current="/admin/payments" />
        {loading ? (
          <p className="font-body text-body-sm text-muted py-4">A carregar…</p>
        ) : (
          <p className="font-body text-body-sm text-muted py-4">A carregar…</p>
        )}
      </div>
    );
  }

  const { configured, summary, invoices, payments } = data;

  const filteredInvoices = filterByStatus(filterByPeriod(invoices, periodFilter), invoiceStatusFilter);
  const filteredPayments = filterByStatus(filterByPeriod(payments, periodFilter), paymentStatusFilter);
  const invoiceStatuses = getUniqueStatuses(invoices);
  const paymentStatuses = getUniqueStatuses(payments);

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8">
      <AdminNav current="/admin/payments" />

      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Pagamentos e Faturação</h1>
          <p className="font-body text-body-sm text-muted">
            Sessão de {adminEmail} · visão geral de faturação Stripe
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="pill-track rounded-full px-3 py-2 font-label text-[11px] disabled:opacity-60"
          >
            {loading ? 'A atualizar…' : 'Atualizar'}
          </button>
          <Link href="/admin" className="pill-track rounded-full px-3 py-2 font-label text-[11px]">
            Administração
          </Link>
          <Link href="/" className="btn-accent rounded-full px-3 py-2 font-label text-[11px]">
            Voltar à app
          </Link>
        </div>
      </header>

      {!configured && (
        <p className="surface-card rounded-lg p-3 mb-4 font-body text-body-sm text-accent">
          A Stripe não está configurada — configure <code className="mx-1 px-1 rounded bg-black/30">STRIPE_SECRET_KEY</code> nas variáveis de ambiente para ver os dados de faturação.
        </p>
      )}

      {status && (
        <p className="surface-card rounded-lg p-3 mb-4 font-body text-body-sm text-accent">{status}</p>
      )}
      {error && (
        <p className="surface-card rounded-lg p-3 mb-4 font-body text-body-sm text-accent">{error}</p>
      )}

      {configured && summary && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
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
            <dd className="font-metric text-metric-lg mt-1 text-accent">{summary.pastDueSubscriptions}</dd>
            <p className="font-body text-body-xs text-muted mt-0.5">Past due</p>
          </div>
        </section>
      )}

      <section className="mb-6">
        <h2 className="font-headline text-headline-sm mb-3">Pagamentos recentes</h2>
        {!configured ? (
          <p className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">
            Configure a Stripe para ver os pagamentos.
          </p>
        ) : payments.length === 0 ? (
          <p className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">
            Ainda não existem pagamentos registados.
          </p>
        ) : (
          <div className="surface-card rounded-lg overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 p-3 border-b border-[color:var(--border-subtle)]">
              <label className="font-label text-[11px] text-muted">Período:</label>
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as PeriodValue)}
                className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] bg-transparent border-none focus:outline-none"
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <label className="font-label text-[11px] text-muted ml-4">Estado:</label>
              <select
                value={paymentStatusFilter ?? 'all'}
                onChange={(e) => setPaymentStatusFilter(e.target.value === 'all' ? null : e.target.value)}
                className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] bg-transparent border-none focus:outline-none"
              >
                <option value="all">Todos</option>
                {paymentStatuses.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS_PAYMENT[s] ?? s}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left" role="table">
                <thead>
                  <tr className="border-b border-[color:var(--border-subtle)]">
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Data</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Cliente</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Valor</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Estado</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Descrição</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Recibo</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((payment) => (
                    <tr key={payment.id} className="border-b border-[color:var(--border-subtle)] last:border-0">
                      <td className="p-3 font-body text-body-sm whitespace-nowrap">{formatDate(payment.created)}</td>
                      <td className="p-3 font-body text-body-sm">
                        <div>{payment.customerName ?? payment.customerEmail ?? '—'}</div>
                        {payment.customerEmail && payment.customerName && (
                          <div className="font-body text-body-xs text-muted">{payment.customerEmail}</div>
                        )}
                      </td>
                      <td className="p-3 font-metric text-metric-sm tabular-nums">
                        {formatAmount(payment.amount, payment.currency)}
                        {payment.refunded && <span className="ml-1 font-label text-[10px] text-accent">(reembolsado)</span>}
                      </td>
                      <td className="p-3">
                        <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px]">
                          {STATUS_LABELS_PAYMENT[payment.status] ?? payment.status}
                        </span>
                      </td>
                      <td className="p-3 font-body text-body-sm text-muted truncate max-w-xs" title={payment.description ?? ''}>
                        {payment.description ?? '—'}
                      </td>
                      <td className="p-3">
                        {payment.receiptUrl && (
                          <a
                            href={payment.receiptUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pill-track rounded-full px-2.5 py-1 font-label text-[10px] hover:underline"
                          >
                            Ver recibo
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredPayments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-4 text-center font-body text-body-sm text-muted">
                        Nenhum pagamento para os filtros selecionados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="p-3 border-t border-[color:var(--border-subtle)] flex items-center justify-between">
              <p className="font-body text-body-xs text-muted">
                A mostrar {filteredPayments.length} de {payments.length} pagamentos
              </p>
              <div className="flex items-center gap-2">
                <a
                  href="https://dashboard.stripe.com/payments"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
                >
                  Ver no Dashboard Stripe
                </a>
              </div>
            </div>
          </div>
        )}
      </section>

      <section>
        <h2 className="font-headline text-headline-sm mb-3">Faturas recentes</h2>
        {!configured ? (
          <p className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">
            Configure a Stripe para ver as faturas.
          </p>
        ) : invoices.length === 0 ? (
          <p className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">
            Ainda não existem faturas emitidas.
          </p>
        ) : (
          <div className="surface-card rounded-lg overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 p-3 border-b border-[color:var(--border-subtle)]">
              <label className="font-label text-[11px] text-muted">Período:</label>
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as PeriodValue)}
                className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] bg-transparent border-none focus:outline-none"
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <label className="font-label text-[11px] text-muted ml-4">Estado:</label>
              <select
                value={invoiceStatusFilter ?? 'all'}
                onChange={(e) => setInvoiceStatusFilter(e.target.value === 'all' ? null : e.target.value)}
                className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] bg-transparent border-none focus:outline-none"
              >
                <option value="all">Todos</option>
                {invoiceStatuses.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS_INVOICE[s] ?? s}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left" role="table">
                <thead>
                  <tr className="border-b border-[color:var(--border-subtle)]">
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Data</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Número</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Cliente</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Devido</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Pago</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Estado</th>
                    <th className="p-3 font-label text-[10px] uppercase tracking-wider text-muted">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map((invoice) => (
                    <tr key={invoice.id} className="border-b border-[color:var(--border-subtle)] last:border-0">
                      <td className="p-3 font-body text-body-sm whitespace-nowrap">{formatDate(invoice.created)}</td>
                      <td className="p-3 font-body text-body-sm font-mono text-xs">{invoice.number ?? '—'}</td>
                      <td className="p-3 font-body text-body-sm">
                        <div>{invoice.customerName ?? invoice.customerEmail ?? '—'}</div>
                        {invoice.customerEmail && invoice.customerName && (
                          <div className="font-body text-body-xs text-muted">{invoice.customerEmail}</div>
                        )}
                      </td>
                      <td className="p-3 font-metric text-metric-sm tabular-nums">{formatAmount(invoice.amountDue, invoice.currency)}</td>
                      <td className="p-3 font-metric text-metric-sm tabular-nums">{formatAmount(invoice.amountPaid, invoice.currency)}</td>
                      <td className="p-3">
                        <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px]">
                          {STATUS_LABELS_INVOICE[invoice.status] ?? invoice.status}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {invoice.hostedInvoiceUrl && (
                            <a
                              href={invoice.hostedInvoiceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="pill-track rounded-full px-2.5 py-1 font-label text-[10px]"
                              title="Ver fatura alojada na Stripe"
                            >
                              Fatura
                            </a>
                          )}
                          {invoice.invoicePdf && (
                            <a
                              href={invoice.invoicePdf}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="pill-track rounded-full px-2.5 py-1 font-label text-[10px]"
                              title="Descarregar PDF da fatura"
                            >
                              PDF
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredInvoices.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-4 text-center font-body text-body-sm text-muted">
                        Nenhuma fatura para os filtros selecionados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="p-3 border-t border-[color:var(--border-subtle)] flex items-center justify-between">
              <p className="font-body text-body-xs text-muted">
                A mostrar {filteredInvoices.length} de {invoices.length} faturas
              </p>
              <div className="flex items-center gap-2">
                <a
                  href="https://dashboard.stripe.com/invoices"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
                >
                  Ver no Dashboard Stripe
                </a>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}