'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { PageShell } from '@/components/ui/PageShell';
import { useI18n } from '@/components/providers/i18n-provider';
import { useSessionUser } from '@/lib/use-session';
import { Turnstile } from '@/components/ui/Turnstile';

export default function SupportPage() {
  const { t, locale } = useI18n();
  const sessionUser = useSessionUser();
  const [email, setEmail] = useState(sessionUser?.email ?? '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [faqData, setFaqData] = useState<{
    title: string;
    groups: { title: string; items: { q: string; a: string }[] }[];
  } | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/support/faq?locale=${locale}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (alive && data && Array.isArray(data.groups) && data.groups.length > 0) setFaqData(data);
      })
      .catch(() => {
        /* mantém a FAQ curta */
      });
    return () => {
      alive = false;
    };
  }, [locale]);

  useEffect(() => {
    if (sessionUser?.email) setEmail(sessionUser.email);
  }, [sessionUser?.email]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState('sending');
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, subject, message, website, turnstileToken }),
      });
      if (!res.ok) throw new Error('failed');
      setState('sent');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch {
      setState('error');
    } finally {
      setTurnstileReset((value) => value + 1);
    }
  };

  const fallbackFaq = [
    { q: 'support.q1', a: 'support.a1' },
    { q: 'support.q2', a: 'support.a2' },
    { q: 'support.q3', a: 'support.a3' },
  ];

  return (
    <PageShell>
      <section className="flex flex-col gap-2 pt-1 max-w-2xl">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">{t('support.title')}</h1>
        <p className="font-body text-body-lg text-muted">{t('support.lead')}</p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-start">
        <form onSubmit={submit} className="order-2 md:col-span-4 md:sticky md:top-24 surface-card rounded-lg p-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">{t('support.email')}</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              readOnly={Boolean(sessionUser?.email)}
              className={`w-full p-2 rounded-md bg-transparent border border-border-subtle ${
                sessionUser?.email ? 'opacity-70' : ''
              }`}
              autoComplete="email"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">{t('support.subject')}</span>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">{t('support.message')}</span>
            <textarea
              required
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
            />
          </label>

          {/* honeypot */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          <Turnstile action="support" onToken={setTurnstileToken} resetKey={turnstileReset} />

          <button
            type="submit"
            disabled={state === 'sending'}
            className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-60"
          >
            {state === 'sending' ? t('support.sending') : t('support.send')}
          </button>

          {state === 'sent' && <p className="font-body text-body-sm text-accent">{t('support.sent')}</p>}
          {state === 'error' && <p className="font-body text-body-sm text-accent">{t('support.error')}</p>}
        </form>

        <section className="order-1 md:col-span-8 surface-card rounded-lg p-4 flex flex-col gap-3">
          <h2 className="font-title text-title-sm">{faqData?.title || t('support.faqTitle')}</h2>
          {faqData ? (
            <div className="flex flex-col gap-4">
              {faqData.groups.map((group) => (
                <section key={group.title} className="flex flex-col gap-1.5">
                  <h3 className="font-title text-[15px] text-accent">{group.title}</h3>
                  {group.items.map((item) => (
                    <details key={item.q} className="border-b border-border-subtle py-2">
                      <summary className="cursor-pointer font-label text-[11px] leading-relaxed">
                        {item.q}
                      </summary>
                      <div
                        className="content-rich pt-2"
                        dangerouslySetInnerHTML={{ __html: item.a }}
                      />
                    </details>
                  ))}
                </section>
              ))}
            </div>
          ) : (
            <dl className="flex flex-col gap-2.5">
              {fallbackFaq.map((item) => (
                <div key={item.q} className="flex flex-col gap-0.5">
                  <dt className="font-label text-[11px]">{t(item.q)}</dt>
                  <dd className="font-body text-body-sm text-muted">{t(item.a)}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </div>
    </PageShell>
  );
}
