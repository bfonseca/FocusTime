'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { useI18n } from '@/components/providers/i18n-provider';
import { useSessionUser, setSessionUser } from '@/lib/use-session';
import type { NotificationPrefs } from '@/lib/notifications';
import { AccountProfileForm } from '@/components/account/AccountProfileForm';
import { AccountPasswordForm } from '@/components/account/AccountPasswordForm';
import { DeleteAccountCard } from '@/components/account/DeleteAccountCard';
import { AccountApiKeys } from '@/components/account/AccountApiKeys';

const LABELS: { key: keyof NotificationPrefs; title: string; desc: string }[] = [
  {
    key: 'newsletter',
    title: 'Newsletter',
    desc: 'Resumo de novidades e dicas de foco, uma vez por mês.',
  },
  {
    key: 'productUpdates',
    title: 'Novas funcionalidades',
    desc: 'Avisamos quando sai algo novo na app.',
  },
  {
    key: 'campaigns',
    title: 'Campanhas e promoções',
    desc: 'Descontos e campanhas de planos pagos.',
  },
  {
    key: 'supportReplies',
    title: 'Respostas a pedidos de suporte',
    desc: 'Recebes um email quando respondemos a um ticket teu.',
  },
];

export default function AccountPage() {
  const { t } = useI18n();
  const sessionUser = useSessionUser();
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [email, setEmail] = useState<string | null>(sessionUser?.email ?? null);
  const [tier, setTier] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/account/preferences', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setPrefs(data.notifications);
        setEmail(data.user.email);
        setTier(data.user.tier);
      })
      .catch(() => {
        if (!cancelled) setError('Não foi possível carregar as preferências.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = async (key: keyof NotificationPrefs) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setSaved(null);
    setError(null);
    const res = await fetch('/api/account/preferences', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [key]: next[key] }),
    });
    if (!res.ok) {
      setPrefs(prefs);
      setError('Não foi possível guardar.');
      return;
    }
    setSaved(LABELS.find((item) => item.key === key)?.title ?? null);
    setTimeout(() => setSaved(null), 2500);
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setSessionUser(null);
    window.location.href = '/';
  };

  return (
    <PageShell>
      <header className="flex flex-col gap-1 pt-1">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Conta</h1>
        {email && (
          <p className="font-body text-body-lg text-muted">
            {email}
            {tier ? ` · ${tier}` : ''}
          </p>
        )}
      </header>

      {!sessionUser && !email ? (
        <div className="surface-card rounded-lg p-4 flex flex-col gap-2 max-w-md">
          <p className="font-body text-body-sm text-muted">Entra na tua conta para veres as definições.</p>
          <Link href="/" className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start">
            {t('auth.signIn')}
          </Link>
        </div>
      ) : (
        <>
        <section className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-2xl">
          <div>
            <h2 className="font-title text-title-md">Plano e subscrição</h2>
            <p className="font-body text-body-sm text-muted">
              Consulta o teu plano, gere pagamentos e faturas ou muda de plano.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/account/subscription"
              className="btn-accent rounded-full px-4 py-2 font-label text-[12px]"
            >
              Gerir subscrição
            </Link>
            <Link
              href="/teams"
              className="pill-track rounded-full px-4 py-2 font-label text-[12px]"
            >
              Equipa
            </Link>
          </div>
        </section>

        <AccountProfileForm />
        <AccountPasswordForm />
        <AccountApiKeys />

        <section className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-2xl">
          <div>
            <h2 className="font-title text-title-md">Notificações por email</h2>
            <p className="font-body text-body-sm text-muted">
              Escolhe o que queres receber. Cada email traz um link para cancelar.
            </p>
          </div>

          <ul className="flex flex-col divide-y divide-[color:var(--border-subtle)]">
            {LABELS.map((item) => (
              <li key={item.key} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="font-label text-[12px]">{item.title}</p>
                  <p className="font-body text-body-sm text-muted">{item.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(prefs?.[item.key])}
                  aria-label={item.title}
                  disabled={!prefs}
                  onClick={() => void toggle(item.key)}
                  className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${
                    prefs?.[item.key] ? 'bg-[color:var(--accent)]' : 'bg-[color:var(--bg-card-subtle)]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                      prefs?.[item.key] ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </li>
            ))}
          </ul>

          {saved && (
            <p className="font-body text-body-sm text-accent flex items-center gap-1">
              <Check className="w-3.5 h-3.5" aria-hidden="true" /> Guardado
            </p>
          )}
          {error && <p className="font-body text-body-sm text-accent">{error}</p>}

          <button
            type="button"
            onClick={() => void logout()}
            className="pill-track rounded-full px-4 py-2 font-label text-[12px] self-start"
          >
            {t('account.logout')}
          </button>
        </section>

        <DeleteAccountCard />
        </>
      )}
    </PageShell>
  );
}
