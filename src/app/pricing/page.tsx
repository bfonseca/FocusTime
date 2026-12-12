'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { useI18n } from '@/components/providers/i18n-provider';

interface Plan {
  id: string;
  name: string;
  price: number;
  priceYear?: number;
  currency: string;
  interval: 'month' | 'year';
  features: string[];
  highlight?: boolean;
  tier?: string;
}

export default function PricingPage() {
  const { t } = useI18n();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [billing, setBilling] = useState<'month' | 'year'>('month');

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
      price: 2.9,
      priceYear: 30,
      currency: 'EUR',
      interval: 'month',
      features: [t('pricing.f1'), t('pricing.f2'), t('pricing.f3'), t('pricing.f4')],
      tier: 'PERSONAL',
    },
    {
      id: 'pessoal-plus',
      name: 'Pessoal+',
      price: 5.9,
      priceYear: 59,
      currency: 'EUR',
      interval: 'month',
      features: [t('pricing.f1'), t('pricing.f2'), t('pricing.f4'), t('pricing.f5')],
      highlight: true,
      tier: 'PERSONAL_PLUS',
    },
    {
      id: 'equipas',
      name: 'Equipas',
      price: 9.9,
      priceYear: 100,
      currency: 'EUR',
      interval: 'month',
      features: [t('pricing.f1'), t('pricing.f2'), t('pricing.f6')],
      tier: 'TEAM',
    },
    {
      id: 'equipas-plus',
      name: 'Equipas+',
      price: 14.9,
      priceYear: 149,
      currency: 'EUR',
      interval: 'month',
      features: [t('pricing.f1'), t('pricing.f2'), t('pricing.f6'), t('pricing.f5')],
      tier: 'TEAM_PLUS',
    },
  ];

  const list = plans && plans.length > 0 ? plans : fallback;
  const anyAnnual = list.some((plan) => (plan.priceYear ?? 0) > 0);

  const eur = (value: number) => `${value.toFixed(2).replace('.', ',')} €`;

  return (
    <PageShell>
      <section className="flex flex-col gap-2 pt-1 max-w-2xl">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">{t('pricing.title')}</h1>
        <p className="font-body text-body-lg text-muted">{t('pricing.lead')}</p>
      </section>

      {anyAnnual && (
        <div className="flex items-center gap-1.5 self-start rounded-full p-1 pill-track" role="group" aria-label="Periodicidade">
          {(['month', 'year'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={billing === option}
              onClick={() => setBilling(option)}
              className={`rounded-full px-4 py-1.5 font-label text-[11px] transition-colors ${
                billing === option ? 'btn-accent' : 'text-muted'
              }`}
            >
              {option === 'month' ? t('pricing.monthly') : t('pricing.annual')}
            </button>
          ))}
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-start">
        {list.map((plan) => {
          const annual = billing === 'year' && (plan.priceYear ?? 0) > 0;
          const monthlyEquivalent = annual && plan.priceYear ? plan.priceYear / 12 : plan.price;
          const savings =
            annual && plan.priceYear && plan.price > 0
              ? Math.round((1 - plan.priceYear / (plan.price * 12)) * 100)
              : 0;

          return (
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

              <div className="flex flex-col gap-0.5">
                <p className="font-display text-display-lg-mobile leading-none">
                  {plan.price === 0 ? '0 €' : eur(monthlyEquivalent)}
                  {plan.price > 0 && (
                    <span className="font-body text-body-sm text-muted ml-1">{t('pricing.perMonth')}</span>
                  )}
                </p>
                {annual && plan.priceYear && (
                  <p className="font-body text-body-sm text-muted">
                    {eur(plan.priceYear)} {t('pricing.billedYearly')}
                    {savings > 0 && (
                      <span className="text-accent"> · poupas {savings}%</span>
                    )}
                  </p>
                )}
                {!annual && plan.priceYear && (
                  <p className="font-body text-body-sm text-muted">
                    {t('pricing.annualFrom')} {eur(plan.priceYear / 12)}
                    {t('pricing.perMonth')}
                  </p>
                )}
              </div>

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
          );
        })}
      </section>

      <p className="font-body text-body-sm text-muted">{t('pricing.note')}</p>
    </PageShell>
  );
}
