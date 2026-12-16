'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import { useI18n } from '@/components/providers/i18n-provider';
import { useThemeProvider } from '@/components/providers/theme-provider';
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
  placement?: 'down' | 'up';
  triggerVariant?: 'icon' | 'dock';
  closeOnSelect?: boolean;
  onOpenChange?: (open: boolean) => void;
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
  placement = 'down',
  triggerVariant = 'icon',
  closeOnSelect = false,
  onOpenChange,
}: LayoutMenuProps) {
  const { t, locale, locales, localeLabels, setLocale } = useI18n();
  const { clickSoundEnabled, setClickSoundEnabled } = useThemeProvider();
  const [open, setOpenState] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };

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

  const select = (action: () => void) => {
    action();
    if (closeOnSelect) setOpen(false);
  };

  const isDock = triggerVariant === 'dock';
  const isUp = placement === 'up';

  return (
    <div ref={rootRef} className={`relative ${isDock ? 'flex flex-col items-center' : ''}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('layout.settings')}
        onClick={() => setOpen(!open)}
        className={
          isDock
            ? `flex flex-col items-center gap-0.5 ${open ? 'text-accent' : 'text-muted'}`
            : 'pill-track rounded-full w-9 h-9 inline-flex items-center justify-center hover:opacity-85 transition-opacity'
        }
      >
        <SlidersHorizontal className={isDock ? 'w-5 h-5' : 'w-4 h-4'} aria-hidden="true" />
        {isDock && <span className="font-label text-label-sm leading-none">{t('dock.styles')}</span>}
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('layout.settings')}
          className={`menu-surface rounded-md p-1.5 z-50 shadow-lg flex flex-col gap-1.5 ${
            isUp
              ? 'fixed left-1/2 -translate-x-1/2 bottom-[calc(5.25rem+var(--safe-area-bottom))] w-[min(280px,calc(100vw-2rem))] max-h-[60dvh] overflow-y-auto'
              : 'min-w-[214px] absolute right-0 mt-1.5'
          }`}
        >
          <Section title={t('layout.study')}>
            {studies.map((s) => (
              <OptionRow
                key={s.id}
                label={t(`layout.study.${s.id}`)}
                selected={study === s.id}
                onClick={() => select(() => setStudy(s.id))}
              />
            ))}
          </Section>

          <Section title={t('layout.theme')}>
            {themes.map((themeOption) => (
              <OptionRow
                key={themeOption.id}
                label={t(`layout.theme.${themeOption.id}`)}
                selected={theme === themeOption.id}
                onClick={() => select(() => setTheme(themeOption.id))}
              />
            ))}
          </Section>

          <Section title={t('layout.motion')}>
            <OptionRow
              label={t('layout.motion.dynamic')}
              selected={motionEnabled}
              onClick={() => select(() => setMotionEnabled(true))}
            />
            <OptionRow
              label={t('layout.motion.static')}
              selected={!motionEnabled}
              onClick={() => select(() => setMotionEnabled(false))}
            />
          </Section>

          <Section title={t('layout.sound')}>
            <OptionRow
              label={t('layout.sound.on')}
              selected={clickSoundEnabled}
              onClick={() => select(() => setClickSoundEnabled(true))}
            />
            <OptionRow
              label={t('layout.sound.off')}
              selected={!clickSoundEnabled}
              onClick={() => select(() => setClickSoundEnabled(false))}
            />
          </Section>

          <Section title={t('layout.language')}>
            {locales.map((option) => (
              <OptionRow
                key={option}
                label={localeLabels[option]}
                selected={locale === option}
                onClick={() => select(() => setLocale(option))}
              />
            ))}
          </Section>
        </div>
      )}
    </div>
  );
}
