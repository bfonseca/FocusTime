'use client';

import { useState, type ReactNode } from 'react';

export interface QuickCreateField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'number';
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
}

interface QuickCreateModalProps {
  title: string;
  description?: ReactNode;
  hiddenValues: Record<string, string>;
  fields?: QuickCreateField[];
  submitLabel: string;
  submitting?: boolean;
  error?: string | null;
  onCancel: () => void;
  onSubmit: (values: Record<string, string>) => void | Promise<void>;
}

/**
 * Continuação de formulário para quando a criação de um registo a partir de um
 * input híbrido ainda precisa de campos obrigatórios. O valor já introduzido
 * segue em `hiddenValues` (não é pedido outra vez).
 */
export function QuickCreateModal({
  title,
  description,
  hiddenValues,
  fields = [],
  submitLabel,
  submitting = false,
  error,
  onCancel,
  onSubmit,
}: QuickCreateModalProps) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const field of fields) initial[field.name] = field.defaultValue ?? '';
    return initial;
  });

  const submit = () => {
    for (const field of fields) {
      if (field.required && !values[field.name]?.trim()) return;
    }
    void onSubmit(values);
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="surface-card rounded-lg p-5 w-full max-w-md flex flex-col gap-4">
        <div>
          <h2 className="font-headline text-headline-md">{title}</h2>
          {description && <div className="font-body text-body-sm text-muted mt-1">{description}</div>}
        </div>

        {Object.entries(hiddenValues).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} readOnly />
        ))}

        {fields.map((field) => (
          <label key={field.name} className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">
              {field.label}
              {field.required ? ' *' : ''}
            </span>
            <input
              type={field.type}
              value={values[field.name] ?? ''}
              required={field.required}
              placeholder={field.placeholder}
              onChange={(event) =>
                setValues((prev) => ({ ...prev, [field.name]: event.target.value }))
              }
              className="w-full min-w-0 px-3 py-2 rounded-md bg-transparent border border-[color:var(--border-subtle)] font-body text-body-sm text-text-main placeholder:text-muted outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
            />
          </label>
        ))}

        {fields.length === 0 && (
          <p className="font-body text-body-sm text-muted">
            Os dados obrigatórios já foram preenchidos. Confirma para continuar.
          </p>
        )}

        {error && <p className="font-body text-body-sm text-[color:var(--accent)]">{error}</p>}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="pill-track rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={submitting || fields.some((f) => f.required && !values[f.name]?.trim())}
            className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-50"
          >
            {submitting ? 'A guardar…' : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
