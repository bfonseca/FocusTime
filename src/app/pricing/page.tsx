'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { useI18n } from '@/components/providers/i18n-provider';

interface Plan {
  id: string;
  name: string;
  price: number;
  currency: string;
  interval: 'month' | 'year';
  features: string[];
  highlight?: boolean;
  tier?: string;
}

export default function PricingPage() {
  const { t } = useI18n();
  const [plans, setPlans] = useState<Plan[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/pricing', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { plans: [] }))
      .then((data) => {
        if (!cancelled) setPlans(data.plans ?? []);
      })
      .catch(() => {
        if (!cancelled) setPlans([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fallback: Plan[] = [
    {
      id: 'free',
      name: t('pricing.free'),
      price: 0,
      currency: 'EUR',
      interval: 'month',
      features: [t('pricing.f1'), t('pricing.f2'), t('pricing.f3')],
      tier: 'FREE',
    },
    {
      id: 'pessoal',
      name: 'Pessoal',
      price: 4.99,
      currency: 'EUR',
      interval: 'month',
      features: [t('pricing.f1'), t('pricing.f2'), t('pricing.f3'), t('pricing.f4'), t('pricing.f5')],
      highlight: true,
      tier: 'PERSONAL',
    },
    {
      id: 'equipas',
      name: 'Equipas',
      price: 12.99,
      currency: 'EUR',
      interval: 'month',
      features: [t('pricing.f1'), t('pricing.f2'), t('pricing.f4'), t('pricing.f5'), t('pricing.f6')],
      tier: 'TEAM',
    },
  ];

  const list = plans && plans.length > 0 ? plans : fallback;

  return (
    <PageShell>
      <section className="flex flex-col gap-2 pt-1 max-w-2xl">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">{t('pricing.title')}</h1>
        <p className="font-body text-body-lg text-muted">{t('pricing.lead')}</p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
        {list.map((plan) => (
          <article
            key={plan.id}
            className={`surface-card rounded-lg p-5 flex flex-col gap-3 ${
              plan.highlight ? 'ring-1 ring-[color:var(--accent)]' : ''
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-title text-title-md">{plan.name}</h2>
              {plan.highlight && (
                <span className="font-label text-[10px] uppercase text-accent">recomendado</span>
              )}
            </div>

            <p className="font-display text-display-lg-mobile leading-none">
              {plan.price === 0 ? t('pricing.free') : `${plan.price.toFixed(2).replace('.', ',')} €`}
              {plan.price > 0 && (
                <span className="font-body text-body-sm text-muted ml-1">
                  {plan.interval === 'year' ? t('pricing.year') : t('pricing.month')}
                </span>
              )}
            </p>

            <ul className="flex flex-col gap-1.5 mt-1">
              {plan.features.map((feature) => (
                <li key={feature} className="font-body text-body-sm flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 mt-0.5 text-accent shrink-0" aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <a
              href="/#foco"
              className={`mt-auto rounded-full px-4 py-2 text-center font-label text-[12px] ${
                plan.highlight ? 'btn-accent' : 'pill-track'
              }`}
            >
              {t('pricing.cta')}
            </a>
          </article>
        ))}
      </section>

      <p className="font-body text-body-sm text-muted">{t('pricing.note')}</p>
    </PageShell>
  );
}
