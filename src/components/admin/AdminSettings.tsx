'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminNav } from '@/components/admin/AdminNav';

interface SettingsData {
  smtp: {
    configured: boolean;
    host: string | null;
    port: number | null;
    from: string | null;
  };
  stripe: {
    configured: boolean;
    mode: 'test' | 'live' | 'unknown';
    webhookConfigured: boolean;
    publishableConfigured: boolean;
  };
  turnstile: {
    siteKeyConfigured: boolean;
    secretConfigured: boolean;
    hostnamesConfigured: boolean;
  };
  adminEmails: string[];
  appUrl: string | null;
  database: {
    connected: boolean;
    latencyMs: number | null;
  };
}

interface AdminSettingsProps {
  adminEmail: string;
}

export function AdminSettings({ adminEmail }: AdminSettingsProps) {
  const [data, setData] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [testEmailLoading, setTestEmailLoading] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ ok: boolean; message: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/settings', { cache: 'no-store' });
      if (!res.ok) throw new Error('Falha ao carregar definições');
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleTestEmail = async () => {
    setTestEmailLoading(true);
    setTestEmailResult(null);
    try {
      const res = await fetch('/api/admin/settings/test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? 'Falha ao enviar email de teste');
      setTestEmailResult({ ok: true, message: json.message ?? 'Email de teste enviado com sucesso' });
    } catch (err) {
      setTestEmailResult({ ok: false, message: err instanceof Error ? err.message : 'Falha ao enviar email de teste' });
    } finally {
      setTestEmailLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full px-4 py-6 md:px-8" data-study="essencial" data-theme="dark">
        <AdminNav current="/admin/settings" />
        <div className="surface-card rounded-lg p-8 text-center">
          <p className="font-body text-body-sm text-muted">A carregar diagnóstico…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen w-full px-4 py-6 md:px-8" data-study="essencial" data-theme="dark">
        <AdminNav current="/admin/settings" />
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

  if (!data) return null;

  const statusBadge = (ok: boolean, label: string) => (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-label text-[10px] ${ok ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-green-400' : 'bg-red-400'}`} />
      {label}
    </span>
  );

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8" data-study="essencial" data-theme="dark">
      <AdminNav current="/admin/settings" />

      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Diagnóstico e Definições</h1>
          <p className="font-body text-body-sm text-muted">
            Sessão de {adminEmail} · estado de configuração do sistema
          </p>
        </div>
        <a href="/" className="btn-accent rounded-full px-3 py-2 font-label text-[11px]">
          Voltar à app
        </a>
      </header>

      {/* SMTP Section */}
      <section className="surface-card rounded-lg p-4 mb-6" aria-label="Configuração SMTP">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-headline text-headline-sm">SMTP (Email)</h2>
            <p className="font-body text-body-sm text-muted">
              Configuração de envio de emails (confirmações, recuperação, newsletters).
            </p>
          </div>
          {data.smtp.configured && (
            <button
              type="button"
              onClick={handleTestEmail}
              disabled={testEmailLoading}
              className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px] disabled:opacity-60"
            >
              {testEmailLoading ? 'A enviar…' : 'Enviar email de teste'}
            </button>
          )}
        </div>

        {testEmailResult && (
          <div className={`mb-4 p-3 rounded-md font-body text-body-sm ${testEmailResult.ok ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
            {testEmailResult.message}
          </div>
        )}

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Estado</dt>
            <dd className="font-body text-body-sm">
              {statusBadge(data.smtp.configured, data.smtp.configured ? 'Configurado' : 'Não configurado')}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Host</dt>
            <dd className="font-mono text-[12px] text-muted">{data.smtp.host ?? '—'}</dd>
          </div>
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Porta</dt>
            <dd className="font-mono text-[12px] text-muted">{data.smtp.port?.toString() ?? '—'}</dd>
          </div>
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Remetente (From)</dt>
            <dd className="font-mono text-[12px] text-muted">{data.smtp.from ?? '—'}</dd>
          </div>
        </dl>
      </section>

      {/* Stripe Section */}
      <section className="surface-card rounded-lg p-4 mb-6" aria-label="Configuração Stripe">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-headline text-headline-sm">Stripe (Pagamentos)</h2>
            <p className="font-body text-body-sm text-muted">
              Chaves de API, webhooks e modo de operação.
            </p>
          </div>
          <a
            href="https://dashboard.stripe.com"
            target="_blank"
            rel="noreferrer"
            className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] hover:btn-accent transition-colors"
          >
            Abrir Stripe Dashboard
          </a>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Estado</dt>
            <dd className="font-body text-body-sm">
              {statusBadge(data.stripe.configured, data.stripe.configured ? 'Configurado' : 'Não configurado')}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Modo</dt>
            <dd className="font-body text-body-sm">
              {data.stripe.mode === 'test' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-label text-[10px] bg-yellow-500/15 text-yellow-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" />
                  Teste (sk_test_...)
                </span>
              ) : data.stripe.mode === 'live' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-label text-[10px] bg-green-500/15 text-green-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                  Produção (sk_live_...)
                </span>
              ) : (
                <span className="text-muted">Desconhecido</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Webhook</dt>
            <dd className="font-body text-body-sm">
              {statusBadge(data.stripe.webhookConfigured, data.stripe.webhookConfigured ? 'Configurado' : 'Não configurado')}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Chave pública (publishable)</dt>
            <dd className="font-body text-body-sm">
              {statusBadge(data.stripe.publishableConfigured, data.stripe.publishableConfigured ? 'Presente' : 'Ausente')}
            </dd>
          </div>
        </dl>
      </section>

      {/* Turnstile Section */}
      <section className="surface-card rounded-lg p-4 mb-6" aria-label="Configuração Turnstile">
        <h2 className="font-headline text-headline-sm mb-2">Cloudflare Turnstile (Anti-bot)</h2>
        <p className="font-body text-body-sm text-muted mb-4">
          Verificação invisível de formulários (registo, login, recuperação).
        </p>

        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Site Key</dt>
            <dd className="font-body text-body-sm">
              {statusBadge(data.turnstile.siteKeyConfigured, data.turnstile.siteKeyConfigured ? 'Presente' : 'Ausente')}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Secret Key</dt>
            <dd className="font-body text-body-sm">
              {statusBadge(data.turnstile.secretConfigured, data.turnstile.secretConfigured ? 'Presente' : 'Ausente')}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Hostnames permitidos</dt>
            <dd className="font-body text-body-sm">
              {statusBadge(data.turnstile.hostnamesConfigured, data.turnstile.hostnamesConfigured ? 'Configurados' : 'Não configurados')}
            </dd>
          </div>
        </dl>
      </section>

      {/* Admin Emails Section */}
      <section className="surface-card rounded-lg p-4 mb-6" aria-label="Emails de administrador">
        <h2 className="font-headline text-headline-sm mb-2">Emails de Administrador (ADMIN_EMAILS)</h2>
        <p className="font-body text-body-sm text-muted mb-4">
          Apenas estes emails têm acesso à área de administração. Definidos na variável de ambiente <code className="mx-1 px-1 rounded bg-black/30 font-mono text-[11px]">ADMIN_EMAILS</code> (separados por vírgula).
        </p>
        <div className="flex flex-wrap gap-2">
          {data.adminEmails.length > 0 ? (
            data.adminEmails.map((email, idx) => (
              <span key={idx} className="pill-track rounded-full px-3 py-1.5 font-mono text-[11px]">
                {email}
              </span>
            ))
          ) : (
            <span className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] text-muted">Nenhum email configurado</span>
          )}
        </div>
      </section>

      {/* APP_URL Section */}
      <section className="surface-card rounded-lg p-4 mb-6" aria-label="URL da aplicação">
        <h2 className="font-headline text-headline-sm mb-2">URL da Aplicação (APP_URL)</h2>
        <p className="font-body text-body-sm text-muted mb-4">
          Base URL usada para links em emails (recuperação de password, confirmações), callbacks Stripe, etc.
        </p>
        <div className="font-mono text-[13px] text-muted">{data.appUrl ?? 'Não configurado (usa fallback)'}</div>
      </section>

      {/* Database Section */}
      <section className="surface-card rounded-lg p-4 mb-6" aria-label="Estado da base de dados">
        <h2 className="font-headline text-headline-sm mb-2">Base de Dados</h2>
        <p className="font-body text-body-sm text-muted mb-4">
          Verificação de conectividade e latência simples.
        </p>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Ligação</dt>
            <dd className="font-body text-body-sm">
              {statusBadge(data.database.connected, data.database.connected ? 'Conectado' : 'Falha')}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[11px] text-muted mb-1">Latência</dt>
            <dd className="font-mono text-[12px] text-muted">
              {data.database.latencyMs !== null ? `${data.database.latencyMs} ms` : '—'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Links úteis */}
      <section className="surface-card rounded-lg p-4" aria-label="Links úteis">
        <h2 className="font-headline text-headline-sm mb-3">Links úteis</h2>
        <div className="flex flex-wrap gap-2">
          <a
            href="https://dashboard.stripe.com"
            target="_blank"
            rel="noreferrer"
            className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] hover:btn-accent transition-colors"
          >
            Stripe Dashboard
          </a>
          <a
            href="/admin/archive"
            className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] hover:btn-accent transition-colors"
          >
            Arquivo de contas
          </a>
        </div>
      </section>
    </div>
  );
}