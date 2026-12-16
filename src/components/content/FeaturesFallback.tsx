'use client';

import Link from 'next/link';
import { Clock3, Layers, ListChecks, ReceiptText, ShieldCheck, Smartphone } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { useI18n } from '@/components/providers/i18n-provider';
import { localizeHref } from '@/i18n/routing';

const ITEMS = [
  { icon: Clock3, title: 'features.timer.title', desc: 'features.timer.desc' },
  { icon: Layers, title: 'features.multi.title', desc: 'features.multi.desc' },
  { icon: ListChecks, title: 'features.tasks.title', desc: 'features.tasks.desc' },
  { icon: ReceiptText, title: 'features.reports.title', desc: 'features.reports.desc' },
  { icon: Smartphone, title: 'features.pwa.title', desc: 'features.pwa.desc' },
  { icon: ShieldCheck, title: 'features.privacy.title', desc: 'features.privacy.desc' },
];

export function FeaturesFallback() {
  const { t, locale } = useI18n();

  return (
    <PageShell>
      <section className="flex flex-col gap-2 pt-1 max-w-2xl">
        <span className="font-label text-label-sm uppercase text-accent">{t('features.eyebrow')}</span>
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-balance">
          {t('features.title')}
        </h1>
        <p className="font-body text-body-lg text-muted">{t('features.lead')}</p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.title} className="surface-card rounded-lg p-4 flex flex-col gap-2">
              <span className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-[color:var(--bg-card-subtle)]">
                <Icon className="w-4.5 h-4.5 text-accent" aria-hidden="true" />
              </span>
              <h2 className="font-title text-title-sm">{t(item.title)}</h2>
              <p className="font-body text-body-sm text-muted">{t(item.desc)}</p>
            </article>
          );
        })}
      </section>

      <div className="flex items-center gap-3">
        <Link href={localizeHref('/', locale)} className="btn-accent rounded-full px-5 py-2.5 font-label text-label-lg">
          {t('features.cta')}
        </Link>
        <Link href={localizeHref('/pricing', locale)} className="pill-track rounded-full px-5 py-2.5 font-label text-label-lg">
          {t('nav.pricing')}
        </Link>
      </div>
    </PageShell>
  );
}
