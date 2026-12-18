'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronUp, Home, LayoutGrid, LifeBuoy, User } from 'lucide-react';
import { useI18n } from '@/components/providers/i18n-provider';
import { useThemeProvider } from '@/components/providers/theme-provider';
import { useSessionUser } from '@/lib/use-session';
import { AccountMenuItems, openAuthDialog } from '@/components/ui/AuthMenu';
import { LayoutMenu } from '@/components/ui/LayoutMenu';
import { useNavPages, useLegalPages } from '@/lib/use-nav-pages';
import { localizeHref, stripLocalePrefix } from '@/i18n/routing';

type Dropup = 'more' | 'account' | null;

const MORE_LINKS = [
  { key: 'nav.features', href: '/features' },
  { key: 'nav.blog', href: '/blog' },
  { key: 'nav.pricing', href: '/pricing' },
];

export function AppDock() {
  const { t, locale } = useI18n();
  const pathname = usePathname();
  const user = useSessionUser() ?? null;
  const { study, theme, motionEnabled, setMotionEnabled, setStudy, setTheme, studies, themes } =
    useThemeProvider();
  const navPages = useNavPages();
  const legalPages = useLegalPages();
  const [open, setOpen] = useState<Dropup>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpen(null);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const basePath = stripLocalePrefix(pathname ?? '/').basePath;
  const isActive = (href: string) =>
    href === '/' ? basePath === '/' : basePath === href || basePath.startsWith(`${href}/`);

  const toggle = (which: Exclude<Dropup, null>) =>
    setOpen((prev) => (prev === which ? null : which));

  return (
    <div ref={rootRef}>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/20 lg:hidden"
          aria-hidden="true"
          onClick={() => setOpen(null)}
        />
      )}

      <nav
        aria-label="Navegação mobile"
        className="safe-bottom fixed bottom-0 left-0 right-0 z-40 px-3 lg:hidden"
      >
        <div className="max-w-[430px] mx-auto relative">
          {open === 'more' && (
            <div
              role="menu"
              aria-label={t('dock.more')}
              className="menu-surface rounded-lg p-1.5 mb-2 shadow-lg flex flex-col gap-0.5 max-h-[60dvh] overflow-y-auto"
            >
              {navPages.map((page) => (
                <Link
                  key={page.slug}
                  href={localizeHref(`/${page.slug}`, locale)}
                  role="menuitem"
                  onClick={() => setOpen(null)}
                  className={`px-3 py-2 rounded-sm font-label text-[12px] leading-none ${
                    isActive(`/${page.slug}`) ? 'text-accent' : 'text-muted'
                  }`}
                >
                  {page.title}
                </Link>
              ))}
              {MORE_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={localizeHref(link.href, locale)}
                  role="menuitem"
                  onClick={() => setOpen(null)}
                  aria-current={isActive(link.href) ? 'page' : undefined}
                  className={`px-3 py-2 rounded-sm font-label text-[12px] leading-none ${
                    isActive(link.href) ? 'text-accent' : 'text-muted'
                  }`}
                >
                  {t(link.key)}
                </Link>
              ))}
              {legalPages.length > 0 && (
                <>
                  <div className="px-3 pt-2 pb-1 font-label text-[10px] uppercase tracking-wider text-muted">
                    Legal
                  </div>
                  {legalPages.map((page) => (
                    <Link
                      key={page.slug}
                      href={localizeHref(`/${page.slug}`, locale)}
                      role="menuitem"
                      onClick={() => setOpen(null)}
                      className={`px-3 py-2 rounded-sm font-label text-[12px] leading-none ${
                        isActive(`/${page.slug}`) ? 'text-accent' : 'text-muted'
                      }`}
                    >
                      {page.title}
                    </Link>
                  ))}
                </>
              )}
            </div>
          )}

          {open === 'account' && (
            <div
              role="menu"
              aria-label={t('dock.account')}
              className="menu-surface rounded-lg p-1.5 mb-2 shadow-lg flex flex-col gap-0.5 max-h-[60dvh] overflow-y-auto"
            >
              {user ? (
                <AccountMenuItems onNavigate={() => setOpen(null)} />
              ) : (
                <div className="flex flex-col gap-1.5 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(null);
                      openAuthDialog('login');
                    }}
                    className="pill-track rounded-full px-3 py-2 font-label text-[12px] leading-none font-medium"
                  >
                    {t('auth.login')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(null);
                      openAuthDialog('register');
                    }}
                    className="btn-accent rounded-full px-3 py-2 font-label text-[12px] leading-none font-medium"
                  >
                    {t('auth.register')}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="surface-nav dock-surface rounded-full px-3 py-2.5 shadow-lg">
          <div className="grid grid-cols-5 gap-0.5 text-center items-center">
            <Link
              href={localizeHref('/', locale)}
              aria-current={isActive('/') ? 'page' : undefined}
              data-assistant-target="dock-home"
              className={`flex flex-col items-center gap-0.5 ${isActive('/') ? 'text-accent' : 'text-muted'}`}
            >
              <Home className="text-[20px]" aria-hidden="true" />
              <span className="font-label text-label-sm">{t('nav.home')}</span>
            </Link>

            <LayoutMenu
              study={study}
              theme={theme}
              motionEnabled={motionEnabled}
              studies={studies}
              themes={themes}
              setStudy={setStudy}
              setTheme={setTheme}
              setMotionEnabled={setMotionEnabled}
              placement="up"
              triggerVariant="dock"
              closeOnSelect
              onOpenChange={(isOpen) => {
                if (isOpen) setOpen(null);
              }}
            />

            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={open === 'more'}
              onClick={() => toggle('more')}
              data-assistant-target="dock-more"
              className={`flex flex-col items-center gap-0.5 ${
                open === 'more' ? 'text-accent' : 'text-muted'
              }`}
            >
              <LayoutGrid className="text-[20px]" aria-hidden="true" />
              <span className="font-label text-label-sm flex items-center gap-0.5">
                {t('dock.more')}
                <ChevronUp
                  className={`w-3 h-3 transition-transform ${open === 'more' ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </span>
            </button>

            <Link
              href={localizeHref('/support', locale)}
              aria-current={isActive('/support') ? 'page' : undefined}
              data-assistant-target="dock-support"
              className={`flex flex-col items-center gap-0.5 ${
                isActive('/support') ? 'text-accent' : 'text-muted'
              }`}
            >
              <LifeBuoy className="text-[20px]" aria-hidden="true" />
              <span className="font-label text-label-sm">{t('nav.support')}</span>
            </Link>

            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={open === 'account'}
              onClick={() => toggle('account')}
              className={`flex flex-col items-center gap-0.5 ${
                open === 'account' ? 'text-accent' : 'text-muted'
              }`}
            >
              <User className="text-[20px]" aria-hidden="true" />
              <span className="font-label text-label-sm flex items-center gap-0.5">
                {t('dock.account')}
                <ChevronUp
                  className={`w-3 h-3 transition-transform ${open === 'account' ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </span>
            </button>
          </div>
          </div>
        </div>
      </nav>
    </div>
  );
}
