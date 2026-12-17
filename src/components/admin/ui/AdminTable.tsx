import type { ReactNode } from 'react';

export interface AdminTableColumn<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  className?: string;
  cardLabel?: string;
  hideBelow?: 'sm' | 'md' | 'lg' | 'xl';
}

const HIDE_BELOW_CLASS: Record<NonNullable<AdminTableColumn<unknown>['hideBelow']>, string> = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
};

export function AdminTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  loading = false,
  loadingLabel = 'A carregar…',
  empty,
  pagination,
  cardBreakpoint = 'md',
  selectedRowKey,
  rowClassName,
  mobileRender,
}: {
  rows: T[];
  columns: AdminTableColumn<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  loadingLabel?: string;
  empty?: ReactNode;
  pagination?: ReactNode;
  cardBreakpoint?: 'md' | 'lg';
  selectedRowKey?: string | null;
  rowClassName?: (row: T) => string;
  mobileRender?: (row: T) => ReactNode;
}) {
  if (loading) {
    return (
      <div className="surface-card rounded-lg p-8 text-center font-body text-body-sm text-muted">
        {loadingLabel}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <>
        {empty ?? (
          <div className="surface-card rounded-lg p-8 text-center font-body text-body-sm text-muted">
            Sem registos.
          </div>
        )}
        {pagination}
      </>
    );
  }

  return (
    <div className="surface-card rounded-lg overflow-hidden">
      <div className="admin-table-wrap" data-card-breakpoint={cardBreakpoint}>
        <div className="overflow-x-auto">
          <table className="admin-table-desktop" role="table">
            <thead>
              <tr className="border-b border-[color:var(--border-subtle)]">
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={`p-3 text-left font-label text-[11px] uppercase tracking-wider text-muted ${
                      column.hideBelow ? HIDE_BELOW_CLASS[column.hideBelow] : ''
                    } ${column.className ?? ''}`}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const key = rowKey(row);
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`border-b border-[color:var(--border-subtle)] last:border-0 ${
                      onRowClick ? 'cursor-pointer hover:bg-[color:var(--bg-card-subtle)]' : ''
                    } ${selectedRowKey === key ? 'bg-[color:var(--bg-card-subtle)]' : ''} ${
                      rowClassName?.(row) ?? ''
                    }`}
                  >
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={`p-3 align-middle font-body text-body-sm ${
                          column.hideBelow ? HIDE_BELOW_CLASS[column.hideBelow] : ''
                        } ${column.className ?? ''}`}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="admin-table-cards">
          {rows.map((row) => {
            const key = rowKey(row);
            return (
              <div
                key={key}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`p-4 ${
                  onRowClick ? 'cursor-pointer' : ''
                } ${selectedRowKey === key ? 'bg-[color:var(--bg-card-subtle)]' : ''} ${
                  rowClassName?.(row) ?? ''
                }`}
              >
                {mobileRender ? (
                  mobileRender(row)
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {columns.map((column) => (
                      <div key={column.key} className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-label text-[10px] uppercase tracking-wider text-muted">
                          {column.cardLabel ??
                            (typeof column.header === 'string' ? column.header : column.key)}
                        </span>
                        <div className="min-w-0 font-body text-body-sm">{column.render(row)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {pagination && (
        <div className="border-t border-[color:var(--border-subtle)] p-3">{pagination}</div>
      )}
    </div>
  );
}
