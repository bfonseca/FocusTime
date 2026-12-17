'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export function AdminFormSection({
  title,
  description,
  actions,
  children,
  defaultOpen = true,
  collapsibleOnMobile = true,
  id,
  className,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  collapsibleOnMobile?: boolean;
  id?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyHidden = collapsibleOnMobile && !open;

  return (
    <section id={id} className={`admin-form-section ${className ?? ''}`}>
      <div className="admin-form-section-head">
        {collapsibleOnMobile ? (
          <button
            type="button"
            className="admin-form-section-toggle"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <div className="min-w-0">
              <h2 className="font-headline text-headline-sm">{title}</h2>
              {description && (
                <p className="font-body text-body-sm text-muted mt-0.5">{description}</p>
              )}
            </div>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-muted transition-transform md:hidden ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        ) : (
          <div className="min-w-0">
            <h2 className="font-headline text-headline-sm">{title}</h2>
            {description && (
              <p className="font-body text-body-sm text-muted mt-0.5">{description}</p>
            )}
          </div>
        )}
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>

      <div className={`${bodyHidden ? 'hidden md:flex' : 'flex'} flex-col gap-3`}>{children}</div>
    </section>
  );
}
