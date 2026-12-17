import type { ReactNode } from 'react';
import Link from 'next/link';

export interface AdminBreadcrumbItem {
  label: string;
  href?: string;
}

export function AdminPageHeader({
  breadcrumb,
  title,
  description,
  actions,
}: {
  breadcrumb: AdminBreadcrumbItem[];
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="admin-page-header">
      <div className="min-w-0">
        {breadcrumb.length > 0 && (
          <nav className="admin-breadcrumb" aria-label="Breadcrumb">
            {breadcrumb.map((item, index) => (
              <span key={`${item.label}-${index}`} className="inline-flex items-center gap-1">
                {index > 0 && <span aria-hidden="true">/</span>}
                {item.href ? (
                  <Link href={item.href}>{item.label}</Link>
                ) : (
                  <span aria-current={index === breadcrumb.length - 1 ? 'page' : undefined}>
                    {item.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">{title}</h1>
        {description && (
          <p className="font-body text-body-sm text-muted mt-1 max-w-3xl">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
