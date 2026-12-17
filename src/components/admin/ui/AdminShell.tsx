'use client';

import {
  Suspense,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ChevronUp, X } from 'lucide-react';
import {
  ADMIN_NAV_GROUPS,
  isAdminNavItemActive,
  type AdminGroupId,
  type AdminNavGroup,
} from '@/components/admin/adminNav';

interface AdminContextValue {
  adminEmail: string;
  mobileDockHidden: boolean;
  setMobileDockHidden: (hidden: boolean) => void;
}

const AdminContext = createContext<AdminContextValue | undefined>(undefined);

/** Contexto do backoffice (email do admin + controlo do dock mobile). */
export function useAdmin(): AdminContextValue {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error('useAdmin deve ser usado dentro de AdminShell');
  }
  return context;
}

/** Versão opcional, usada por componentes legacy para detetar o shell. */
export function useAdminOptional(): AdminContextValue | undefined {
  return useContext(AdminContext);
}

function groupHasActiveItem(
  group: AdminNavGroup,
  pathname: string,
  searchParams: URLSearchParams
): boolean {
  return group.items.some((item) => isAdminNavItemActive(item, pathname, searchParams));
}

function AdminNavChrome({ adminEmail }: { adminEmail: string }) {
  const pathname = usePathname() ?? '/admin';
  const searchParams = useSearchParams();
  const params = useMemo(() => searchParams ?? new URLSearchParams(), [searchParams]);
  const { mobileDockHidden } = useAdmin();
  const [openGroupId, setOpenGroupId] = useState<AdminGroupId | null>(null);

  const openGroup = openGroupId
    ? ADMIN_NAV_GROUPS.find((group) => group.id === openGroupId) ?? null
    : null;

  useEffect(() => {
    setOpenGroupId(null);
  }, [pathname, params.toString()]);

  useEffect(() => {
    if (!openGroupId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenGroupId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openGroupId]);

  return (
    <>
      <aside className="admin-sidebar" aria-label="Navegação do backoffice">
        <div className="admin-sidebar-inner">
          <div className="admin-sidebar-brand">
            <Link href="/admin?type=page">Backoffice</Link>
            <span title={adminEmail}>{adminEmail}</span>
          </div>

          <nav className="flex flex-col gap-2" aria-label="Administração">
            {ADMIN_NAV_GROUPS.map((group) => (
              <div key={group.id} className="admin-nav-group">
                <span className="admin-nav-group-label">{group.label}</span>
                {group.items.map((item) => {
                  const active = isAdminNavItemActive(item, pathname, params);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className={`admin-nav-link${active ? ' admin-nav-link--active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="admin-sidebar-footer">
            <Link href="/" className="admin-btn admin-btn--sm">
              Voltar à app
            </Link>
          </div>
        </div>
      </aside>

      {!mobileDockHidden && (
        <>
          {openGroup && (
            <>
              <button
                type="button"
                className="admin-sheet-backdrop"
                aria-label="Fechar menu"
                onClick={() => setOpenGroupId(null)}
              />
              <div
                className="admin-sheet"
                role="dialog"
                aria-modal="true"
                aria-label={openGroup.label}
              >
                <div className="flex items-center justify-between gap-2 px-1 pb-1">
                  <p className="font-headline text-headline-sm">{openGroup.label}</p>
                  <button
                    type="button"
                    className="admin-btn admin-btn--icon"
                    aria-label="Fechar menu"
                    onClick={() => setOpenGroupId(null)}
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex flex-col gap-0.5">
                  {openGroup.items.map((item) => {
                    const active = isAdminNavItemActive(item, pathname, params);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        className={`admin-sheet-link${active ? ' admin-sheet-link--active' : ''}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => setOpenGroupId(null)}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <nav className="admin-mobile-dock" aria-label="Grupos do backoffice">
            {ADMIN_NAV_GROUPS.map((group) => {
              const active = groupHasActiveItem(group, pathname, params);
              const expanded = openGroupId === group.id;
              const Icon = group.icon;
              return (
                <button
                  key={group.id}
                  type="button"
                  className={`admin-dock-group${active ? ' admin-dock-group--active' : ''}`}
                  aria-expanded={expanded}
                  aria-label={group.label}
                  onClick={() => setOpenGroupId(expanded ? null : group.id)}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span>{group.shortLabel}</span>
                  <ChevronUp
                    className="w-3 h-3"
                    style={{ transform: expanded ? 'rotate(180deg)' : undefined }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </nav>
        </>
      )}
    </>
  );
}

export function AdminShell({
  adminEmail,
  children,
}: {
  adminEmail: string;
  children: ReactNode;
}) {
  const [mobileDockHidden, setMobileDockHidden] = useState(false);
  const value = useMemo(
    () => ({ adminEmail, mobileDockHidden, setMobileDockHidden }),
    [adminEmail, mobileDockHidden]
  );

  return (
    <AdminContext.Provider value={value}>
      <div className="admin-shell">
        <Suspense fallback={null}>
          <AdminNavChrome adminEmail={adminEmail} />
        </Suspense>
        <div className="admin-shell-main">{children}</div>
      </div>
    </AdminContext.Provider>
  );
}
