'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  LOCALE_COOKIE,
  defaultLocale,
  isLocale,
  localeLabels,
  locales,
  type Locale,
} from '@/i18n/config';
import { dictionaries } from '@/i18n/dictionaries';

type Vars = Record<string, string | number>;

interface I18nContextValue {
  locale: Locale;
  locales: readonly Locale[];
  localeLabels: Record<Locale, string>;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Vars) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  // locale guardado no cookie (ou no browser, como sugestão inicial)
  useEffect(() => {
    const saved = readCookie(LOCALE_COOKIE);
    if (isLocale(saved)) {
      setLocaleState(saved);
      return;
    }
    if (navigator.language?.toLowerCase().startsWith('en')) {
      setLocaleState('en');
    }
  }, []);

  // traduções sobrepostas pela administração (por idioma)
  useEffect(() => {
    document.documentElement.lang = locale;
    let cancelled = false;
    fetch(`/api/i18n/${locale}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { overrides: {} }))
      .then((data) => {
        if (!cancelled) setOverrides(data?.overrides ?? {});
      })
      .catch(() => {
        if (!cancelled) setOverrides({});
      });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const t = useCallback(
    (key: string, vars?: Vars) => {
      const base = dictionaries[locale] ?? dictionaries[defaultLocale];
      let text = overrides[key] ?? base[key] ?? dictionaries[defaultLocale][key] ?? key;
      if (vars) {
        text = text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''));
      }
      return text;
    },
    [locale, overrides]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, locales, localeLabels, setLocale, t }),
    [locale, setLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    // fora do provider (ex.: testes) devolve o dicionário por omissão
    return {
      locale: defaultLocale,
      locales,
      localeLabels,
      setLocale: () => {},
      t: (key: string) => dictionaries[defaultLocale][key] ?? key,
    } satisfies I18nContextValue;
  }
  return context;
}
