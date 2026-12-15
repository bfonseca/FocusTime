'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface HybridOption {
  value: string;
  label: string;
  hint?: string;
}

interface HybridComboboxProps {
  id?: string;
  value: string;
  onChangeText: (text: string) => void;
  onSelect: (option: HybridOption) => void;
  options: HybridOption[];
  selectedValue?: string | null;
  placeholder?: string;
  emptyHint?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  inputClassName?: string;
  bare?: boolean;
  maxResults?: number;
  'aria-label'?: string;
}

function optionDisplay(option: HybridOption): string {
  return option.hint ? `${option.hint} | ${option.label}` : option.label;
}

/**
 * Input híbrido: sugere itens existentes enquanto se escreve e permite criar
 * um novo valor se nada for escolhido. Dropdown em portal, numa só linha.
 */
export function HybridCombobox({
  id,
  value,
  onChangeText,
  onSelect,
  options,
  selectedValue = null,
  placeholder,
  emptyHint,
  disabled = false,
  autoFocus = false,
  className = 'w-full',
  inputClassName,
  bare = false,
  maxResults = 10,
  ...aria
}: HybridComboboxProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [portalReady, setPortalReady] = useState(false);
  const [rect, setRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  const filtered = useMemo(() => {
    const query = value.trim().toLowerCase();
    const list = query
      ? options.filter(
          (option) =>
            option.label.toLowerCase().includes(query) ||
            optionDisplay(option).toLowerCase().includes(query)
        )
      : options;
    return list.slice(0, maxResults);
  }, [options, value, maxResults]);

  const exactMatch = useMemo(() => {
    const query = value.trim().toLowerCase();
    if (!query) return false;
    return options.some(
      (option) =>
        option.label.trim().toLowerCase() === query ||
        optionDisplay(option).trim().toLowerCase() === query
    );
  }, [options, value]);

  const safeIndex = filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : -1;
  const activeOption = safeIndex >= 0 ? filtered[safeIndex] : undefined;
  const showList = open && !disabled && (filtered.length > 0 || Boolean(value.trim()));
  const listId = `${id ?? 'hybrid-combobox'}-listbox`;

  const updateRect = useCallback(() => {
    const element = inputRef.current;
    if (!element) return;
    const box = element.getBoundingClientRect();
    const width = Math.max(box.width, 220);
    const left = Math.min(box.left, Math.max(8, window.innerWidth - width - 8));
    setRect({ top: box.bottom + 5, left, width });
  }, []);

  useEffect(() => {
    if (!showList) return;
    updateRect();
    const onViewportChange = () => updateRect();
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && (inputRef.current?.contains(target) || menuRef.current?.contains(target))) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [showList, updateRect]);

  const pick = (option: HybridOption) => {
    onSelect(option);
    setOpen(false);
  };

  const baseInput = bare
    ? 'w-full min-w-0 bg-transparent border-0 p-0 font-body text-body-sm text-text-main placeholder:text-muted focus:outline-none focus:ring-0'
    : 'w-full min-w-0 px-3 py-2 pr-8 rounded-md bg-transparent border border-[color:var(--border-subtle)] font-body text-body-sm text-text-main placeholder:text-muted outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30 disabled:opacity-60';

  return (
    <div className={`relative ${className}`}>
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-label={aria['aria-label']}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && activeOption ? `${id ?? 'hybrid'}-option-${safeIndex}` : undefined}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          onChangeText(event.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onFocus={() => {
          updateRect();
          setOpen(true);
          setActiveIndex(0);
        }}
        onClick={() => {
          updateRect();
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setActiveIndex((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActiveIndex((index) => Math.max(index - 1, 0));
          } else if (event.key === 'Enter' && showList && activeOption) {
            event.preventDefault();
            pick(activeOption);
          } else if (event.key === 'Escape') {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete="off"
        className={inputClassName ?? baseInput}
      />
      {!bare && (
        <ChevronDown
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted"
          aria-hidden="true"
        />
      )}

      {portalReady && showList && rect && createPortal(
        <div
          ref={menuRef}
          id={listId}
          role="listbox"
          aria-label={aria['aria-label']}
          style={{ position: 'fixed', top: rect.top, left: rect.left, width: rect.width, zIndex: 200 }}
          className="menu-surface rounded-md p-0.5 shadow-xl max-h-56 overflow-y-auto flex flex-col"
        >
          {filtered.map((option, index) => {
            const selected = selectedValue !== null && option.value === selectedValue;
            return (
              <button
                key={option.value}
                id={`${id ?? 'hybrid'}-option-${index}`}
                type="button"
                role="option"
                aria-selected={selected}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => pick(option)}
                className={`w-full text-left px-2.5 py-1.5 rounded-sm font-body text-[13px] leading-tight truncate transition-colors flex items-center gap-2 ${
                  index === safeIndex ? 'btn-accent' : 'text-text-main hover:bg-[color:var(--bg-card-subtle)]'
                }`}
              >
                <span className="truncate">{optionDisplay(option)}</span>
                {selected && <Check className="w-3.5 h-3.5 ml-auto shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
          {value.trim() && !exactMatch && emptyHint && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setOpen(false)}
              className="w-full text-left px-2.5 py-1.5 rounded-sm font-body text-[13px] leading-tight text-muted hover:bg-[color:var(--bg-card-subtle)] border-t border-[color:var(--border-subtle)] truncate"
            >
              <span className="text-accent">{emptyHint}:</span> “{value.trim()}”
            </button>
          )}
        </div>,
        document.fullscreenElement ?? document.body
      )}
    </div>
  );
}
