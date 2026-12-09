'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

export type StudyId = 'essencial' | 'frost' | 'liquid';
export type ThemeId = 'light' | 'dark';

export interface Study {
  id: StudyId;
  label: string;
}

export interface Theme {
  id: ThemeId;
  label: string;
}

export interface ThemeContextValue {
  study: StudyId;
  theme: ThemeId;
  setStudy: (study: StudyId) => void;
  setTheme: (theme: ThemeId) => void;
  studies: Study[];
  themes: Theme[];
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export const studies: Study[] = [
  { id: 'essencial', label: 'Essencial' },
  { id: 'frost', label: 'Frost' },
  { id: 'liquid', label: 'Liquid' },
];

export const themes: Theme[] = [
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
];

interface ThemeProviderProps {
  children: ReactNode;
  defaultStudy?: StudyId;
  defaultTheme?: ThemeId;
}

export function ThemeProvider({
  children,
  defaultStudy = 'essencial',
  defaultTheme = 'dark',
}: ThemeProviderProps) {
  const [study, setStudyState] = useState<StudyId>(defaultStudy);
  const [theme, setThemeState] = useState<ThemeId>(defaultTheme);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedStudy = localStorage.getItem('tempo_studio_study') as StudyId | null;
      const savedTheme = localStorage.getItem('tempo_studio_theme') as ThemeId | null;
      if (savedStudy && studies.some((s) => s.id === savedStudy)) {
        setStudyState(savedStudy);
      }
      if (savedTheme && themes.some((t) => t.id === savedTheme)) {
        setThemeState(savedTheme);
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.setAttribute('data-study', study);
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('tempo_studio_study', study);
      localStorage.setItem('tempo_studio_theme', theme);
    } catch {
      // Ignore localStorage errors
    }
  }, [study, theme, mounted]);

  const setStudy = (newStudy: StudyId) => {
    setStudyState(newStudy);
  };

  const setTheme = (newTheme: ThemeId) => {
    setThemeState(newTheme);
  };

  if (!mounted) {
    return (
      <ThemeContext.Provider
        value={{
          study: defaultStudy,
          theme: defaultTheme,
          setStudy: () => {},
          setTheme: () => {},
          studies,
          themes,
        }}
      >
        {children}
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider
      value={{
        study,
        theme,
        setStudy,
        setTheme,
        studies,
        themes,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeProvider() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeProvider must be used within a ThemeProvider');
  }
  return context;
}