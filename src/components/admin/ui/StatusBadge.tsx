import type { ReactNode } from 'react';

export type StatusTone = 'ok' | 'warn' | 'danger' | 'info' | 'neutral';

export function StatusBadge({
  tone,
  children,
  icon,
  dot = false,
  className,
}: {
  tone: StatusTone;
  children: ReactNode;
  icon?: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  const toneClass = tone === 'neutral' ? '' : `admin-badge--${tone}`;
  return (
    <span className={`admin-badge ${toneClass} ${className ?? ''}`}>
      {dot && (
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: 'currentColor' }}
          aria-hidden="true"
        />
      )}
      {icon}
      {children}
    </span>
  );
}
