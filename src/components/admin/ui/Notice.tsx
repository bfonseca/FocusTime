import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export function Notice({
  tone = 'info',
  children,
  onDismiss,
  className,
}: {
  tone?: 'error' | 'success' | 'info';
  children: ReactNode;
  onDismiss?: () => void;
  className?: string;
}) {
  return (
    <div
      className={`admin-notice admin-notice--${tone} ${className ?? ''}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <div className="min-w-0 flex-1">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="admin-btn admin-btn--icon admin-btn--sm shrink-0"
          aria-label="Fechar aviso"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
