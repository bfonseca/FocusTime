import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`surface-card rounded-lg p-8 flex flex-col items-center justify-center gap-2 text-center ${className ?? ''}`}
    >
      {icon && <div className="text-muted">{icon}</div>}
      <p className="font-headline text-headline-sm">{title}</p>
      {description && (
        <p className="font-body text-body-sm text-muted max-w-md">{description}</p>
      )}
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
