'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export type WatchfaceId = 'digital' | 'analog' | 'flip' | 'orbital';

export const WATCHFACES: Array<{ id: WatchfaceId; label: string }> = [
  { id: 'digital', label: 'Digital' },
  { id: 'analog', label: 'Analógico' },
  { id: 'flip', label: 'Flip Clock' },
  { id: 'orbital', label: 'Orbital' },
];

const SEVEN_SEG_MAP: Record<string, string[]> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'],
  '1': ['b', 'c'],
  '2': ['a', 'b', 'g', 'e', 'd'],
  '3': ['a', 'b', 'g', 'c', 'd'],
  '4': ['f', 'g', 'b', 'c'],
  '5': ['a', 'f', 'g', 'c', 'd'],
  '6': ['a', 'f', 'g', 'e', 'c', 'd'],
  '7': ['a', 'b', 'c'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g'],
};

const SEVEN_SEG_PATHS: Record<string, string> = {
  a: 'M 14,6 L 54,6 L 60,12 L 52,18 L 16,18 L 8,12 Z',
  b: 'M 62,14 L 68,20 L 68,54 L 62,60 L 56,54 L 56,20 Z',
  c: 'M 62,66 L 68,72 L 68,106 L 62,112 L 56,106 L 56,72 Z',
  d: 'M 14,120 L 54,120 L 60,114 L 52,108 L 16,108 L 8,114 Z',
  e: 'M 6,66 L 12,72 L 12,106 L 6,112 L 0,106 L 0,72 Z',
  f: 'M 6,14 L 12,20 L 12,54 L 6,60 L 0,54 L 0,20 Z',
  g: 'M 14,63 L 19,57 L 49,57 L 54,63 L 49,69 L 19,69 Z',
};

function SevenSegmentDigit({ char, className }: { char: string; className?: string }) {
  const activeSegments = SEVEN_SEG_MAP[char] || [];
  return (
    <svg viewBox="-2 2 72 122" className={cn('overflow-visible', className)} aria-hidden="true">
      {Object.entries(SEVEN_SEG_PATHS).map(([seg, d]) => (
        <path
          key={seg}
          d={d}
          className={cn('seg-7', activeSegments.includes(seg) && 'active')}
        />
      ))}
    </svg>
  );
}

function SevenSegmentColon({ pulsing }: { pulsing: boolean }) {
  return (
    <svg
      viewBox="0 0 20 122"
      className={cn('w-3 h-16 sm:w-4 sm:h-24 md:h-28 mx-0.5 overflow-visible', pulsing && 'colon-pulsing')}
      aria-hidden="true"
    >
      <rect x="4" y="38" width="12" height="12" rx="3" className="seg-7 active" />
      <rect x="4" y="74" width="12" height="12" rx="3" className="seg-7 active" />
    </svg>
  );
}

function splitHMS(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return {
    hrs,
    mins,
    secs,
    hrStr: String(hrs).padStart(2, '0'),
    minStr: String(mins).padStart(2, '0'),
    secStr: String(secs).padStart(2, '0'),
  };
}

export function DigitalWatchface({ seconds, isRunning }: { seconds: number; isRunning: boolean }) {
  console.log('[DigitalWatchface] render, seconds:', seconds, 'isRunning:', isRunning);
  const { hrStr, minStr, secStr } = splitHMS(seconds);
  const digitClass = 'w-9 h-16 sm:w-12 sm:h-24 md:w-14 md:h-28';

  return (
    <div
      className="flex items-center justify-center gap-1 sm:gap-2 select-none py-4"
      aria-label={`Tempo ${hrStr}:${minStr}:${secStr}`}
    >
      <SevenSegmentDigit char={hrStr[0]} className={digitClass} />
      <SevenSegmentDigit char={hrStr[1]} className={digitClass} />
      <SevenSegmentColon pulsing={isRunning} />
      <SevenSegmentDigit char={minStr[0]} className={digitClass} />
      <SevenSegmentDigit char={minStr[1]} className={digitClass} />
      <SevenSegmentColon pulsing={isRunning} />
      <SevenSegmentDigit char={secStr[0]} className={digitClass} />
      <SevenSegmentDigit char={secStr[1]} className={digitClass} />
    </div>
  );
}

function FlipSevenSegPair({ value }: { value: string }) {
  return (
    <div className="w-full h-[200%] shrink-0 flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5">
      <SevenSegmentDigit char={value[0] || '0'} className="w-1/2 h-[72%]" />
      <SevenSegmentDigit char={value[1] || '0'} className="w-1/2 h-[72%]" />
    </div>
  );
}

function FlipUnit({ value, label }: { value: string; label: string }) {
  const [displayValue, setDisplayValue] = useState(value);
  const [prevValue, setPrevValue] = useState<string | null>(null);
  const [flipKey, setFlipKey] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (value !== displayValue) {
    setPrevValue(displayValue);
    setDisplayValue(value);
    setFlipKey((k) => k + 1);
  }

  useEffect(() => {
    if (prevValue === null) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setPrevValue(null);
    }, 500);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [flipKey, prevValue]);

  return (
    <div
      className="flip-tile rounded-md w-24 h-28 sm:w-32 sm:h-36 md:w-36 md:h-40 select-none"
      aria-label={`${value} ${label}`}
    >
      <div className="flip-card-half flip-top">
        <FlipSevenSegPair value={displayValue} />
      </div>
      <div className="flip-card-half flip-bottom">
        <FlipSevenSegPair value={prevValue ?? displayValue} />
      </div>
      {prevValue !== null && (
        <>
          <div key={`top-${flipKey}`} className="flip-card-half flip-top flip-leaf-top">
            <FlipSevenSegPair value={prevValue} />
          </div>
          <div
            key={`bot-${flipKey}`}
            onAnimationEnd={() => setPrevValue(null)}
            className="flip-card-half flip-bottom flip-leaf-bottom"
          >
            <FlipSevenSegPair value={displayValue} />
          </div>
        </>
      )}
    </div>
  );
}

export function FlipWatchface({ seconds }: { seconds: number }) {
  const { hrStr, minStr, secStr } = splitHMS(seconds);
  return (
    <div className="flex items-center justify-center gap-1 sm:gap-1.5 w-full py-2">
      <FlipUnit value={hrStr} label="horas" />
      <span className="font-metric text-title-lg sm:text-headline-md text-muted px-0.5 leading-none">:</span>
      <FlipUnit value={minStr} label="minutos" />
      <span className="font-metric text-title-lg sm:text-headline-md text-muted px-0.5 leading-none">:</span>
      <FlipUnit value={secStr} label="segundos" />
    </div>
  );
}

export function AnalogWatchface({
  seconds,
  totalSeconds,
  mode,
}: {
  seconds: number;
  totalSeconds: number;
  mode: 'pomodoro' | 'stopwatch';
}) {
  const { hrStr, minStr, secStr, secs } = splitHMS(seconds);
  const progressRatio =
    mode === 'pomodoro'
      ? totalSeconds > 0
        ? Math.min(1, Math.max(0, seconds / totalSeconds))
        : 0
      : (seconds % 3600) / 3600;

  const circumference = 2 * Math.PI * 110;
  const dashOffset = circumference * (1 - progressRatio);
  const secAngle = mode === 'pomodoro' ? ((60 - secs) % 60) * 6 : (secs % 60) * 6;

  let wedgePath = '';
  if (progressRatio >= 0.999) {
    wedgePath = 'M 120 10 A 110 110 0 1 1 119.9 10 Z';
  } else if (progressRatio > 0.001) {
    const angleRad = (progressRatio * 360 - 90) * (Math.PI / 180);
    const x = 120 + 110 * Math.cos(angleRad);
    const y = 120 + 110 * Math.sin(angleRad);
    const largeArc = progressRatio > 0.5 ? 1 : 0;
    wedgePath = `M 120 120 L 120 10 A 110 110 0 ${largeArc} 1 ${x} ${y} Z`;
  }

  return (
    <div className="w-full flex items-center justify-center py-1">
      <div className="relative w-52 h-52 sm:w-60 sm:h-60 flex items-center justify-center">
        <svg viewBox="0 0 240 240" className="w-full h-full overflow-visible">
          <circle cx="120" cy="120" r="110" fill="none" stroke="var(--border-subtle)" strokeWidth="1.5" />
          {wedgePath && <path d={wedgePath} fill="var(--accent)" fillOpacity="0.16" />}
          <circle
            cx="120"
            cy="120"
            r="110"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3.5"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            transform="rotate(-90 120 120)"
            className="transition-all duration-300"
          />
          {Array.from({ length: 60 }, (_, i) => {
            const angle = i * 6;
            const isMajor = i % 5 === 0;
            return (
              <line
                key={i}
                x1="120"
                y1={isMajor ? 16 : 19}
                x2="120"
                y2="25"
                stroke={isMajor ? 'var(--text-main)' : 'var(--text-muted)'}
                strokeWidth={isMajor ? 1.8 : 1}
                strokeLinecap="round"
                transform={`rotate(${angle} 120 120)`}
              />
            );
          })}
          <text
            x="120"
            y="164"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontFamily="var(--font-metric)"
            fontSize="13"
            fontWeight="500"
            className="tabular-nums"
          >
            {`${hrStr}:${minStr}:${secStr}`}
          </text>
          <g transform={`rotate(${secAngle} 120 120)`}>
            <line
              x1="120"
              y1="136"
              x2="120"
              y2="26"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="120" cy="120" r="4.5" fill="var(--bg-card)" stroke="var(--accent)" strokeWidth="2.5" />
          </g>
        </svg>
      </div>
    </div>
  );
}

export function OrbitalWatchface({
  seconds,
  totalSeconds,
  mode,
}: {
  seconds: number;
  totalSeconds: number;
  mode: 'pomodoro' | 'stopwatch';
}) {
  const { hrStr, minStr, secStr } = splitHMS(seconds);

  const cycleSeconds = 3600;
  let fillRatio = 0;
  let isFilling = true;

  if (mode === 'pomodoro') {
    fillRatio = totalSeconds > 0 ? Math.min(1, Math.max(0, seconds / totalSeconds)) : 0;
    isFilling = false;
  } else {
    const phaseSeconds = Math.max(0, seconds) % (cycleSeconds * 2);
    isFilling = phaseSeconds <= cycleSeconds;
    fillRatio = isFilling
      ? phaseSeconds / cycleSeconds
      : 1 - (phaseSeconds - cycleSeconds) / cycleSeconds;
  }

  const dashLength = Math.max(0, Math.min(100, fillRatio * 100));
  const dashOffset = isFilling ? 0 : -(100 - dashLength);
  const ellipsePath = 'M 160 18 A 136 18 0 1 1 160 54 A 136 18 0 1 1 160 18 Z';

  return (
    <div className="w-full flex flex-col items-center justify-center relative py-2">
      <div className="orbital-aura absolute w-72 h-28 bottom-4 rounded-full" />

      <div className="text-4xl sm:text-5xl md:text-[4rem] font-metric tracking-tight tabular-nums leading-none select-none">
        {`${hrStr}:${minStr}:${secStr}`}
      </div>

      <div className="w-64 sm:w-80 h-16 mt-4 flex items-center justify-center relative">
        <svg viewBox="0 0 320 72" className="w-full h-full overflow-visible">
          <path
            d={ellipsePath}
            fill="none"
            stroke="var(--accent)"
            strokeOpacity="0.22"
            strokeWidth="5"
          />
          <path
            d={ellipsePath}
            pathLength={100}
            fill="none"
            stroke="var(--accent)"
            strokeOpacity={dashLength > 0 ? 1 : 0}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${dashLength} 100`}
            strokeDashoffset={dashOffset}
            className={dashLength > 0 ? 'transition-[stroke-dasharray,stroke-dashoffset] duration-300' : undefined}
          />
        </svg>
      </div>
    </div>
  );
}
