'use client';

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';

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
  motionEnabled: boolean;
  timerRunning: boolean;
  clickSoundEnabled: boolean;
  setStudy: (study: StudyId) => void;
  setTheme: (theme: ThemeId) => void;
  setMotionEnabled: (enabled: boolean) => void;
  setTimerRunning: (running: boolean) => void;
  setClickSoundEnabled: (enabled: boolean) => void;
  toggleMotion: () => void;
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
  const [motionEnabled, setMotionEnabledState] = useState<boolean>(true);
  const [timerRunning, setTimerRunningState] = useState<boolean>(false);
  const [clickSoundEnabled, setClickSoundEnabledState] = useState<boolean>(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedStudy = localStorage.getItem('tempo_studio_study') as StudyId | null;
      const savedTheme = localStorage.getItem('tempo_studio_theme') as ThemeId | null;
      const savedMotion = localStorage.getItem('tempo_studio_motion');
      if (savedStudy && studies.some((s) => s.id === savedStudy)) {
        setStudyState(savedStudy);
      }
      if (savedTheme && themes.some((t) => t.id === savedTheme)) {
        setThemeState(savedTheme);
      }
      if (savedMotion === 'off') {
        setMotionEnabledState(false);
      } else if (savedMotion === 'on') {
        setMotionEnabledState(true);
      } else if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setMotionEnabledState(false);
      }
      setClickSoundEnabledState(localStorage.getItem('ft_click_sound') === 'on');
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

  const isAmbientAnimating = motionEnabled && timerRunning;

  useEffect(() => {
    if (!mounted) return;
    document.body.setAttribute('data-motion', isAmbientAnimating ? 'on' : 'off');
    document.body.classList.toggle('reduce-motion', !isAmbientAnimating);
  }, [isAmbientAnimating, mounted]);

  const setStudy = (newStudy: StudyId) => {
    setStudyState(newStudy);
  };

  const setTheme = (newTheme: ThemeId) => {
    setThemeState(newTheme);
  };

  const setMotionEnabled = useCallback((enabled: boolean) => {
    setMotionEnabledState(enabled);
    try {
      localStorage.setItem('tempo_studio_motion', enabled ? 'on' : 'off');
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  const setTimerRunning = useCallback((running: boolean) => {
    setTimerRunningState(running);
  }, []);

  const setClickSoundEnabled = useCallback((enabled: boolean) => {
    setClickSoundEnabledState(enabled);
    try {
      localStorage.setItem('ft_click_sound', enabled ? 'on' : 'off');
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  const toggleMotion = useCallback(() => {
    setMotionEnabledState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tempo_studio_motion', next ? 'on' : 'off');
      } catch {
        // Ignore localStorage errors
      }
      return next;
    });
  }, []);

  if (!mounted) {
    return (
      <ThemeContext.Provider
        value={{
          study: defaultStudy,
          theme: defaultTheme,
          motionEnabled: true,
          timerRunning: false,
          clickSoundEnabled: false,
          setStudy: () => {},
          setTheme: () => {},
          setMotionEnabled: () => {},
          setTimerRunning: () => {},
          setClickSoundEnabled: () => {},
          toggleMotion: () => {},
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
        motionEnabled,
        timerRunning,
        clickSoundEnabled,
        setStudy,
        setTheme,
        setMotionEnabled,
        setTimerRunning,
        setClickSoundEnabled,
        toggleMotion,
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