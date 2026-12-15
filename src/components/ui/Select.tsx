'use client';

import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
  size?: 'sm' | 'md';
}

const EMPTY_VALUE = '__empty__';

function toRadix(value: string): string {
  return value === '' ? EMPTY_VALUE : value;
}

function fromRadix(value: string): string {
  return value === EMPTY_VALUE ? '' : value;
}

/**
 * Dropdown consistente em todo o site (substitui o <select> nativo).
 * Usa o tema escuro/claro da aplicação e funciona bem em desktop e iOS.
 */
export function Select({
  value,
  onChange,
  options,
  className = 'w-full',
  placeholder = 'Selecione…',
  disabled = false,
  id,
  size = 'md',
  ...aria
}: SelectProps) {
  const hasValue =
    value === ''
      ? options.some((option) => option.value === '')
      : options.some((option) => option.value === value);
  const radixValue = hasValue ? toRadix(value) : undefined;

  return (
    <SelectPrimitive.Root
      value={radixValue}
      onValueChange={(next) => onChange(fromRadix(next))}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={aria['aria-label']}
        className={`pill-track rounded-md ${size === 'sm' ? 'px-2.5 py-1.5 font-label text-[11px]' : 'px-3 py-2 font-body text-body-sm'} text-left text-text-main inline-flex items-center justify-between gap-2 min-w-0 outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30 disabled:opacity-60 data-[state=open]:border-[color:var(--accent)] ${className}`}
      >
        <SelectPrimitive.Value placeholder={placeholder} className="truncate" />
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal
        container={
          typeof document !== 'undefined' ? (document.fullscreenElement ?? document.body) : undefined
        }
      >
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          collisionPadding={8}
          className="z-[200] menu-surface rounded-md overflow-hidden min-w-[var(--radix-select-trigger-width)] max-h-64 shadow-xl"
        >
          <SelectPrimitive.Viewport className="p-1 max-h-64 overflow-y-auto">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value === '' ? EMPTY_VALUE : option.value}
                value={toRadix(option.value)}
                disabled={Boolean(option.disabled)}
                className="relative flex items-center gap-2 px-3 py-2 rounded-sm font-body text-body-sm text-text-main outline-none cursor-pointer select-none data-[highlighted]:bg-[color:var(--bg-card-subtle)] data-[state=checked]:text-accent data-[disabled]:opacity-40 data-[disabled]:cursor-not-allowed"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="ml-auto">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
