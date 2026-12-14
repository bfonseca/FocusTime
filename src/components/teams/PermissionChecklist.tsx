'use client';

import { PERMISSION_KEYS, PERMISSION_LABELS, type Permission } from '@/lib/permissions';

interface PermissionChecklistProps {
  /** Chaves selecionadas. */
  selected: Set<Permission>;
  /** Chaves que o ator pode atribuir (as restantes ficam visíveis mas desativadas). */
  allowed: Set<Permission>;
  /** Bloqueia todas as checkboxes. */
  disabled: boolean;
  /** Mostra todas as permissões assinaladas (Administrador tem sempre todas). */
  allChecked?: boolean;
  onChange: (next: Set<Permission>) => void;
}

export function PermissionChecklist({
  selected,
  allowed,
  disabled,
  allChecked = false,
  onChange,
}: PermissionChecklistProps) {
  const toggle = (key: Permission) => {
    if (disabled || !allowed.has(key)) return;
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange(next);
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
      {PERMISSION_KEYS.map((key) => {
        const isChecked = allChecked ? true : selected.has(key);
        const isDisabled = disabled || !allowed.has(key);
        return (
          <label
            key={key}
            className={`flex items-center gap-2 py-0.5 font-body text-body-sm ${
              isDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <input
              type="checkbox"
              className="w-4 h-4 accent-[color:var(--accent)] shrink-0"
              checked={isChecked}
              disabled={isDisabled}
              onChange={() => toggle(key)}
            />
            <span>{PERMISSION_LABELS[key]}</span>
          </label>
        );
      })}
    </div>
  );
}
