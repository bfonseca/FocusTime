'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  Plus,
  X,
} from 'lucide-react';
import { DEFAULT_COLOR, isValidColor } from './utils';

export const inputClass =
  'w-full min-w-0 p-2 rounded-md bg-transparent border border-border-subtle text-text-main font-body text-body-sm placeholder:text-muted focus:outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30';

export function PrimaryButton({
  children,
  onClick,
  type = 'button',
  disabled,
  icon,
  assistantTarget,
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  icon?: ReactNode;
  assistantTarget?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      data-assistant-target={assistantTarget}
      className="btn-accent rounded-full px-4 py-2 font-label text-[12px] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-opacity"
    >
      {icon}
      {children}
    </button>
  );
}

export function ActionButton({
  children,
  onClick,
  disabled,
  icon,
  title,
  active,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  title?: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`pill-track rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors hover:border-[color:var(--accent)] ${
        active ? 'text-accent' : ''
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

export function Notice({
  tone = 'error',
  children,
  onClose,
}: {
  tone?: 'error' | 'success';
  children: ReactNode;
  onClose?: () => void;
}) {
  const isError = tone === 'error';
  const Icon = isError ? AlertCircle : CheckCircle2;
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className="surface-panel rounded-lg px-3 py-2.5 flex items-start gap-2 font-body text-body-sm"
    >
      <Icon
        className={`w-4 h-4 mt-0.5 shrink-0 ${isError ? 'text-accent' : 'text-muted'}`}
        aria-hidden="true"
      />
      <p className="flex-1 min-w-0 break-words">{children}</p>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar aviso"
          className="text-muted hover:text-accent shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1 min-w-0 ${className ?? ''}`}>
      <span className="font-label text-[11px] text-muted">{label}</span>
      {children}
      {hint && <span className="font-body text-[11px] text-muted">{hint}</span>}
    </label>
  );
}

export function ColorField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const safe = isValidColor(value) ? value : DEFAULT_COLOR;
  return (
    <Field label="Cor">
      <div className="flex items-center gap-2 min-w-0">
        <input
          type="color"
          value={safe}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          aria-label="Selecionar cor"
          className="h-9 w-10 shrink-0 rounded-md border border-border-subtle bg-transparent cursor-pointer p-0.5"
        />
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={7}
          placeholder="#6366F1"
          className={`${inputClass} font-metric`}
        />
      </div>
    </Field>
  );
}

export function RateField({
  value,
  onChange,
  hint,
}: {
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  return (
    <Field label="Valor/hora (€)" hint={hint}>
      <div className="relative">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="0,00"
          className={`${inputClass} pr-10 font-metric`}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-body text-body-sm text-muted">
          €/h
        </span>
      </div>
    </Field>
  );
}

export function HiddenBadge() {
  return (
    <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] text-muted inline-flex items-center gap-1">
      <EyeOff className="w-3 h-3" aria-hidden="true" />
      Escondido
    </span>
  );
}

export function PageHeader({
  title,
  description,
  onNew,
  newLabel,
  newTarget,
  canCreate = true,
}: {
  title: string;
  description: string;
  onNew?: () => void;
  newLabel?: string;
  newTarget?: string;
  canCreate?: boolean;
}) {
  return (
    <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between pt-1">
      <div className="min-w-0">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">{title}</h1>
        <p className="font-body text-body-md text-muted">{description}</p>
      </div>
      {onNew && newLabel && (
        <PrimaryButton
          onClick={onNew}
          disabled={!canCreate}
          assistantTarget={newTarget}
          icon={<Plus className="w-4 h-4" aria-hidden="true" />}
        >
          {newLabel}
        </PrimaryButton>
      )}
    </header>
  );
}

export function FormCard({
  title,
  onClose,
  error,
  submitting,
  submitLabel,
  onSubmit,
  children,
}: {
  title: string;
  onClose: () => void;
  error: string | null;
  submitting: boolean;
  submitLabel: string;
  onSubmit: () => void;
  children: ReactNode;
}) {
  return (
    <section className="surface-card rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-title text-title-sm min-w-0 break-words">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar formulário"
          className="text-muted hover:text-accent shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        {children}
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex flex-wrap gap-2">
          <PrimaryButton type="submit" disabled={submitting}>
            {submitting ? 'A guardar…' : submitLabel}
          </PrimaryButton>
          <button
            type="button"
            onClick={onClose}
            className="pill-track rounded-full px-4 py-2 font-label text-[12px]"
          >
            Cancelar
          </button>
        </div>
      </form>
    </section>
  );
}

export function LoadingCard({ label }: { label: string }) {
  return (
    <div className="surface-card rounded-lg p-6 text-center">
      <p className="font-body text-body-sm text-muted">{label}</p>
    </div>
  );
}

export function EmptyCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="surface-card rounded-lg p-6 flex flex-col items-center gap-1 text-center">
      <p className="font-title text-title-sm">{title}</p>
      <p className="font-body text-body-sm text-muted">{description}</p>
    </div>
  );
}

export function LoginRequired({ resource }: { resource: string }) {
  return (
    <div className="surface-card rounded-lg p-4 flex flex-col gap-2 max-w-md">
      <p className="font-body text-body-sm text-muted">
        Entra na tua conta para gerires {resource}.
      </p>
      <Link
        href="/"
        className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start"
      >
        Voltar ao início
      </Link>
    </div>
  );
}
