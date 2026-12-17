'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AdminPageHeader,
  AdminToolbar,
  StatusBadge,
  EmptyState,
  Notice,
  AdminField,
  AdminFormSection,
} from '@/components/admin/ui';
import { type AdminBreadcrumbItem } from '@/components/admin/ui/AdminPageHeader';
import { useAdmin } from '@/components/admin/ui/AdminShell';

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

export function AdminSettings() {
  const { adminEmail } = useAdmin();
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
      <div className="admin-page">
        <AdminPageHeader
          breadcrumb={[
            { label: 'Administração', href: '/admin' },
            { label: 'Diagnóstico e Definições' },
          ]}
          title="Diagnóstico e Definições"
          description={`${adminEmail} · estado de configuração do sistema`}
        />
        <div className="surface-card rounded-lg p-8 text-center font-body text-body-sm text-muted">
          A carregar diagnóstico…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-page">
        <AdminPageHeader
          breadcrumb={[
            { label: 'Administração', href: '/admin' },
            { label: 'Diagnóstico e Definições' },
          ]}
          title="Diagnóstico e Definições"
          description={`${adminEmail} · estado de configuração do sistema`}
        />
        <Notice tone="error" onDismiss={() => window.location.reload()}>
          <div className="flex flex-col gap-3">
            <p>{error}</p>
            <button className="admin-btn admin-btn--primary self-start" onClick={() => window.location.reload()}>
              Tentar novamente
            </button>
          </div>
        </Notice>
      </div>
    );
  }

  if (!data) return null;

  const breadcrumb: AdminBreadcrumbItem[] = [
    { label: 'Administração', href: '/admin' },
    { label: 'Diagnóstico e Definições' },
  ];

  const renderStatusBadge = (ok: boolean, label: string) => (
    <StatusBadge tone={ok ? 'ok' : 'danger'} dot>{label}</StatusBadge>
  );

  const renderModeBadge = (mode: 'test' | 'live' | 'unknown') => {
    switch (mode) {
      case 'test':
        return (
          <StatusBadge tone="warn" dot>
            Teste (sk_test_...)
          </StatusBadge>
        );
      case 'live':
        return (
          <StatusBadge tone="ok" dot>
            Produção (sk_live_...)
          </StatusBadge>
        );
      default:
        return <span className="text-muted">Desconhecido</span>;
    }
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        breadcrumb={breadcrumb}
        title="Diagnóstico e Definições"
        description={`${adminEmail} · estado de configuração do sistema`}
        actions={
          <Link href="/" className="admin-btn admin-btn--sm admin-btn--primary">
            Voltar à app
          </Link>
        }
      />

      {/* SMTP Section */}
      <AdminFormSection title="SMTP (Email)" description="Configuração de envio de emails (confirmações, recuperação, newsletters)." id="smtp">
        <div className="flex items-center justify-between gap-4">
          <div />
          {data.smtp.configured && (
            <button
              type="button"
              onClick={handleTestEmail}
              disabled={testEmailLoading}
              className="admin-btn admin-btn--sm admin-btn--primary"
            >
              {testEmailLoading ? 'A enviar…' : 'Enviar email de teste'}
            </button>
          )}
        </div>

        {testEmailResult && (
          <Notice tone={testEmailResult.ok ? 'success' : 'error'} onDismiss={() => setTestEmailResult(null)}>
            {testEmailResult.message}
          </Notice>
        )}

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <AdminField label="Estado">
              {renderStatusBadge(data.smtp.configured, data.smtp.configured ? 'Configurado' : 'Não configurado')}
            </AdminField>
          </div>
          <div>
            <AdminField label="Host">
              <dd className="font-mono text-[12px] text-muted">{data.smtp.host ?? '—'}</dd>
            </AdminField>
          </div>
          <div>
            <AdminField label="Porta">
              <dd className="font-mono text-[12px] text-muted">{data.smtp.port?.toString() ?? '—'}</dd>
            </AdminField>
          </div>
          <div>
            <AdminField label="Remetente (From)">
              <dd className="font-mono text-[12px] text-muted">{data.smtp.from ?? '—'}</dd>
            </AdminField>
          </div>
        </dl>
      </AdminFormSection>

      {/* Stripe Section */}
      <AdminFormSection title="Stripe (Pagamentos)" description="Chaves de API, webhooks e modo de operação." id="stripe">
        <div className="flex items-center justify-between gap-4">
          <div />
          <a
            href="https://dashboard.stripe.com"
            target="_blank"
            rel="noreferrer"
            className="admin-btn admin-btn--sm"
          >
            Abrir Stripe Dashboard
          </a>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <AdminField label="Estado">
              {renderStatusBadge(data.stripe.configured, data.stripe.configured ? 'Configurado' : 'Não configurado')}
            </AdminField>
          </div>
          <div>
            <AdminField label="Modo">
              {renderModeBadge(data.stripe.mode)}
            </AdminField>
          </div>
          <div>
            <AdminField label="Webhook">
              {renderStatusBadge(data.stripe.webhookConfigured, data.stripe.webhookConfigured ? 'Configurado' : 'Não configurado')}
            </AdminField>
          </div>
          <div>
            <AdminField label="Chave pública (publishable)">
              {renderStatusBadge(data.stripe.publishableConfigured, data.stripe.publishableConfigured ? 'Presente' : 'Ausente')}
            </AdminField>
          </div>
        </dl>
      </AdminFormSection>

      {/* Turnstile Section */}
      <AdminFormSection title="Cloudflare Turnstile (Anti-bot)" description="Verificação invisível de formulários (registo, login, recuperação)." id="turnstile">
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <AdminField label="Site Key">
              {renderStatusBadge(data.turnstile.siteKeyConfigured, data.turnstile.siteKeyConfigured ? 'Presente' : 'Ausente')}
            </AdminField>
          </div>
          <div>
            <AdminField label="Secret Key">
              {renderStatusBadge(data.turnstile.secretConfigured, data.turnstile.secretConfigured ? 'Presente' : 'Ausente')}
            </AdminField>
          </div>
          <div>
            <AdminField label="Hostnames permitidos">
              {renderStatusBadge(data.turnstile.hostnamesConfigured, data.turnstile.hostnamesConfigured ? 'Configurados' : 'Não configurados')}
            </AdminField>
          </div>
        </dl>
      </AdminFormSection>

      {/* Admin Emails Section */}
      <AdminFormSection
        title="Emails de Administrador (ADMIN_EMAILS)"
        description={
          <>
            Apenas estes emails têm acesso à área de administração. Definidos na variável de ambiente{' '}
            <code className="admin-code">ADMIN_EMAILS</code> (separados por vírgula).
          </>
        }
        id="admin-emails"
      >
        <div className="flex flex-wrap gap-2">
          {data.adminEmails.length > 0 ? (
            data.adminEmails.map((email, idx) => (
              <span key={idx} className="admin-badge admin-badge--neutral">
                {email}
              </span>
            ))
          ) : (
            <span className="admin-badge admin-badge--neutral text-muted">Nenhum email configurado</span>
          )}
        </div>
      </AdminFormSection>

      {/* APP_URL Section */}
      <AdminFormSection
        title="URL da Aplicação (APP_URL)"
        description="Base URL usada para links em emails (recuperação de password, confirmações), callbacks Stripe, etc."
        id="app-url"
      >
        <div className="font-mono text-[13px] text-muted">{data.appUrl ?? 'Não configurado (usa fallback)'}</div>
      </AdminFormSection>

      {/* Database Section */}
      <AdminFormSection title="Base de Dados" description="Verificação de conectividade e latência simples." id="database">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <AdminField label="Ligação">
              {renderStatusBadge(data.database.connected, data.database.connected ? 'Conectado' : 'Falha')}
            </AdminField>
          </div>
          <div>
            <AdminField label="Latência">
              <dd className="font-mono text-[12px] text-muted">
                {data.database.latencyMs !== null ? `${data.database.latencyMs} ms` : '—'}
              </dd>
            </AdminField>
          </div>
        </dl>
      </AdminFormSection>

      {/* Links úteis */}
      <AdminFormSection title="Links úteis" id="useful-links">
        <div className="flex flex-wrap gap-2">
          <a
            href="https://dashboard.stripe.com"
            target="_blank"
            rel="noreferrer"
            className="admin-btn admin-btn--sm"
          >
            Stripe Dashboard
          </a>
          <Link href="/admin/archive" className="admin-btn admin-btn--sm">
            Arquivo de contas
          </Link>
        </div>
      </AdminFormSection>
    </div>
  );
}