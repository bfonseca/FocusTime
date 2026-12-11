'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react';
import type { StudyId, ThemeId } from '@/components/providers/theme-provider';

interface Option<T extends string> {
  id: T;
  label: string;
}

interface LayoutMenuProps {
  study: StudyId;
  theme: ThemeId;
  motionEnabled: boolean;
  studies: Option<StudyId>[];
  themes: Option<ThemeId>[];
  setStudy: (study: StudyId) => void;
  setTheme: (theme: ThemeId) => void;
  setMotionEnabled: (enabled: boolean) => void;
}

function OptionRow({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onClick}
      className={`w-full text-left px-2 py-1.5 rounded-sm font-label text-[11px] leading-none font-medium flex items-center justify-between gap-2 transition-colors ${
        selected ? 'btn-accent' : 'text-muted hover:opacity-85'
      }`}
    >
      <span>{label}</span>
      {selected && <Check className="w-3 h-3" />}
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-label text-[10px] uppercase tracking-wide text-muted px-2 pt-1.5 pb-0.5">
        {title}
      </span>
      {children}
    </div>
  );
}

export function LayoutMenu({
  study,
  theme,
  motionEnabled,
  studies,
  themes,
  setStudy,
  setTheme,
  setMotionEnabled,
}: LayoutMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const studyLabel = studies.find((s) => s.id === study)?.label ?? study;
  const themeLabel = themes.find((t) => t.id === theme)?.label ?? theme;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Opções de layout"
        onClick={() => setOpen((prev) => !prev)}
        className="pill-track rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 font-label text-label-sm leading-none font-medium hover:opacity-85 transition-opacity whitespace-nowrap"
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
        <span className="hidden sm:inline">{studyLabel} · {themeLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Opções de layout"
          className="menu-surface rounded-md p-1.5 min-w-[214px] absolute right-0 mt-1.5 z-40 shadow-lg flex flex-col gap-1.5"
        >
          <Section title="Estudo">
            {studies.map((s) => (
              <OptionRow
                key={s.id}
                label={s.label}
                selected={study === s.id}
                onClick={() => setStudy(s.id)}
              />
            ))}
          </Section>

          <Section title="Tema">
            {themes.map((t) => (
              <OptionRow
                key={t.id}
                label={t.label}
                selected={theme === t.id}
                onClick={() => setTheme(t.id)}
              />
            ))}
          </Section>

          <Section title="Fundo">
            <OptionRow
              label="Dinâmico"
              selected={motionEnabled}
              onClick={() => setMotionEnabled(true)}
            />
            <OptionRow
              label="Estático"
              selected={!motionEnabled}
              onClick={() => setMotionEnabled(false)}
            />
          </Section>
        </div>
      )}
    </div>
  );
}
