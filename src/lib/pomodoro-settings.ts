'use client';

export interface PomodoroSettings {
  focusMinutes: number;
  breakMinutes: number;
}

export const DEFAULT_POMODORO_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  breakMinutes: 5,
};

export const POMODORO_SETTINGS_COOKIE = 'ft_pomodoro_settings';

const FOCUS_MIN = 1;
const FOCUS_MAX = 180;
const BREAK_MIN = 1;
const BREAK_MAX = 60;

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function normalizePomodoroSettings(value: Partial<PomodoroSettings> | null | undefined): PomodoroSettings {
  return {
    focusMinutes: clampInt(Number(value?.focusMinutes), FOCUS_MIN, FOCUS_MAX, DEFAULT_POMODORO_SETTINGS.focusMinutes),
    breakMinutes: clampInt(Number(value?.breakMinutes), BREAK_MIN, BREAK_MAX, DEFAULT_POMODORO_SETTINGS.breakMinutes),
  };
}

/** Lê o cookie ft_pomodoro_settings (JSON URL-encoded); devolve defaults se inválido. */
export function getPomodoroSettings(): PomodoroSettings {
  if (typeof document === 'undefined') return DEFAULT_POMODORO_SETTINGS;
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${POMODORO_SETTINGS_COOKIE}=([^;]*)`));
    if (!match) return DEFAULT_POMODORO_SETTINGS;
    const parsed = JSON.parse(decodeURIComponent(match[1])) as Partial<PomodoroSettings> & {
      focus?: number;
      break?: number;
    };
    return normalizePomodoroSettings({
      focusMinutes: parsed.focusMinutes ?? parsed.focus,
      breakMinutes: parsed.breakMinutes ?? parsed.break,
    });
  } catch {
    return DEFAULT_POMODORO_SETTINGS;
  }
}

/** Guarda as definições no cookie (1 ano, path /). */
export function savePomodoroSettings(settings: PomodoroSettings): PomodoroSettings {
  const normalized = normalizePomodoroSettings(settings);
  if (typeof document !== 'undefined') {
    const payload = encodeURIComponent(
      JSON.stringify({ focusMinutes: normalized.focusMinutes, breakMinutes: normalized.breakMinutes })
    );
    document.cookie = `${POMODORO_SETTINGS_COOKIE}=${payload}; path=/; max-age=31536000; samesite=lax`;
  }
  return normalized;
}
