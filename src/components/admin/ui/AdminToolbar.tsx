import type { ReactNode } from 'react';

export function AdminToolbar({
  search,
  filters,
  actions,
  bulkActions,
  meta,
  className,
}: {
  search?: ReactNode;
  filters?: ReactNode;
  actions?: ReactNode;
  bulkActions?: ReactNode;
  meta?: ReactNode;
  className?: string;
}) {
  if (!search && !filters && !actions && !bulkActions && !meta) return null;

  return (
    <div className={`admin-toolbar ${className ?? ''}`}>
      {(search || filters || meta) && (
        <div className="admin-toolbar-main">
          {search}
          {filters}
          {meta}
        </div>
      )}
      {bulkActions && <div className="admin-toolbar-bulk">{bulkActions}</div>}
      {actions && <div className="admin-toolbar-actions">{actions}</div>}
    </div>
  );
}
