'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { useI18n } from '@/components/providers/i18n-provider';
import { localizeHref } from '@/i18n/routing';
import { SubscribeButton } from '@/components/billing/SubscribeButton';

const TIER_BY_PLAN_ID: Record<string, string> = {
  pessoal: 'PERSONAL',
  'pessoal-plus': 'PERSONAL_PLUS',
  equipas: 'TEAM',
  'equipas-plus': 'TEAM_PLUS',
};

const PAID_TIERS = new Set(['PERSONAL', 'PERSONAL_PLUS', 'TEAM', 'TEAM_PLUS']);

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
  limits?: {
    tasks?: number;
    projects?: number;
    clients?: number;
    teamMembers?: number;
    reports?: boolean;
    customReports?: boolean;
    templates?: boolean;
    exportData?: boolean;
    invoicing?: boolean;
    ads?: boolean;
  };
}

export default function PricingPage() {
  const { t, locale } = useI18n();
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
      limits: { tasks: 3, projects: 1, clients: 1, teamMembers: 0, reports: false, customReports: false, templates: false, exportData: false, invoicing: false, ads: true },
    },
    {
      id: 'pessoal',
      name: 'Pessoal',
      price: 2.9,
      priceYear: 30,
      currency: 'EUR',
      interval: 'month',
      features: [t('pricing.f8'), t('pricing.pPersonalTasks'), t('pricing.f4'), t('pricing.f7')],
      tier: 'PERSONAL',
      limits: { tasks: 5, projects: 5, clients: 5, teamMembers: 0, reports: true, customReports: false, templates: false, exportData: false, invoicing: false, ads: false },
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
      limits: { tasks: -1, projects: -1, clients: -1, teamMembers: 0, reports: true, customReports: true, templates: true, exportData: true, invoicing: true, ads: false },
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
      limits: { tasks: -1, projects: -1, clients: -1, teamMembers: 5, reports: true, customReports: true, templates: true, exportData: true, invoicing: true, ads: false },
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
      limits: { tasks: -1, projects: -1, clients: -1, teamMembers: -1, reports: true, customReports: true, templates: true, exportData: true, invoicing: true, ads: false },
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
          const planTier = String(plan.tier ?? TIER_BY_PLAN_ID[plan.id] ?? '').toUpperCase();
          const paidPlan = plan.price > 0 && PAID_TIERS.has(planTier);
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

              {plan.limits && (
                <details className="group mt-3 border-t border-[color:var(--border-subtle)] pt-3">
                  <summary className="font-label text-[11px] text-muted flex items-center gap-1 cursor-pointer list-none">
                    Limites
                    <svg className="w-3.5 h-3.5 transition-transform group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </summary>
                  <ul className="font-label text-[11px] text-muted mt-2 grid grid-cols-2 gap-1.5">
                    {plan.limits.tasks !== undefined && (
                      <li>{plan.limits.tasks === -1 ? '∞' : plan.limits.tasks} tarefas / projeto</li>
                    )}
                    {plan.limits.projects !== undefined && (
                      <li>{plan.limits.projects === -1 ? '∞' : plan.limits.projects} projetos / cliente</li>
                    )}
                    {plan.limits.clients !== undefined && (
                      <li>
                        {plan.limits.clients === -1 ? '∞' : plan.limits.clients}{' '}
                        {plan.limits.clients === 1 ? 'cliente' : 'clientes'}
                      </li>
                    )}
                    {plan.limits.teamMembers !== undefined && (
                      <li>{plan.limits.teamMembers === -1 ? '∞' : plan.limits.teamMembers === 0 ? '—' : plan.limits.teamMembers} membros</li>
                    )}
                    <li>{plan.limits.reports ? '✓' : '✗'} Relatórios</li>
                    <li>{plan.limits.customReports ? '✓' : '✗'} Relatórios personalizáveis</li>
                    <li>{plan.limits.templates ? '✓' : '✗'} Templates</li>
                    <li>{plan.limits.exportData ? '✓' : '✗'} Exportação</li>
                    <li>{plan.limits.invoicing ? '✓' : '✗'} Faturação</li>
                    <li>{plan.limits.ads ? '✓' : '✗'} Anúncios</li>
                  </ul>
                </details>
              )}

              {paidPlan ? (
                <SubscribeButton
                  tier={planTier}
                  interval={annual ? 'year' : 'month'}
                  label={t('pricing.cta')}
                  wrapperClassName="mt-auto flex flex-col gap-1"
                  className={`rounded-full px-4 py-2 text-center font-label text-[12px] ${
                    plan.highlight ? 'btn-accent' : 'pill-track'
                  }`}
                />
              ) : (
                <a
                  href={localizeHref('/#foco', locale)}
                  className={`mt-auto rounded-full px-4 py-2 text-center font-label text-[12px] ${
                    plan.highlight ? 'btn-accent' : 'pill-track'
                  }`}
                >
                  {t('pricing.cta')}
                </a>
              )}
            </article>
          );
        })}
      </section>

      <p className="font-body text-body-sm text-muted">{t('pricing.note')}</p>
    </PageShell>
  );
}
