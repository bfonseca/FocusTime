import type { ReactNode } from 'react';

export function AdminField({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1 min-w-0 ${className ?? ''}`}>
      <label
        htmlFor={htmlFor}
        className="font-label text-[11px] text-muted"
      >
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {error ? (
        <span className="font-body text-[11px] text-[color:var(--danger)]">{error}</span>
      ) : hint ? (
        <span className="font-body text-[11px] text-muted">{hint}</span>
      ) : null}
    </div>
  );
}
