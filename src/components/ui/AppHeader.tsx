'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { useThemeProvider } from '@/components/providers/theme-provider';
import { useI18n } from '@/components/providers/i18n-provider';
import { localizeHref, stripLocalePrefix } from '@/i18n/routing';
import { LayoutMenu } from '@/components/ui/LayoutMenu';
import { AuthMenu } from '@/components/ui/AuthMenu';
import { NotificationBell } from '@/components/ui/NotificationBell';
import { useNavPages, useLegalPages } from '@/lib/use-nav-pages';

const LINKS = [
  { key: 'nav.home', href: '/' },
  { key: 'nav.blog', href: '/blog' },
  { key: 'nav.pricing', href: '/pricing' },
  { key: 'nav.support', href: '/support' },
];

export function AppHeader() {
  const { t, locale } = useI18n();
  const { study, theme, motionEnabled, setMotionEnabled, setStudy, setTheme, studies, themes } =
    useThemeProvider();
  const pathname = usePathname();
  const navPages = useNavPages();
  const legalPages = useLegalPages();
  const [legalOpen, setLegalOpen] = useState(false);
  const legalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!legalOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (legalRef.current && !legalRef.current.contains(event.target as Node)) setLegalOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLegalOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [legalOpen]);

  const basePath = stripLocalePrefix(pathname ?? '/').basePath;
  const isActive = (href: string) =>
    href === '/' ? basePath === '/' : basePath === href || basePath.startsWith(`${href}/`);

  const leadingPages = navPages.filter((page) => page.order === 2);
  const trailingPages = navPages.filter((page) => page.order !== 2);
  const hasDynamicFeatures = navPages.some((page) => page.slug.startsWith('features'));

  const renderStatic = (link: (typeof LINKS)[number]) => (
    <Link
      key={link.href}
      href={localizeHref(link.href, locale)}
      aria-current={isActive(link.href) ? 'page' : undefined}
      data-assistant-target={`nav-${link.href === '/' ? 'home' : link.href.replace(/\//g, '')}`}
      className={`font-label text-label-lg whitespace-nowrap ${
        isActive(link.href) ? 'text-accent' : 'text-muted hover:opacity-80'
      }`}
    >
      {t(link.key)}
    </Link>
  );

  const renderPage = (page: (typeof navPages)[number]) => (
    <Link
      key={page.slug}
      href={localizeHref(`/${page.slug}`, locale)}
      aria-current={isActive(`/${page.slug}`) ? 'page' : undefined}
      className={`font-label text-label-lg whitespace-nowrap ${
        isActive(`/${page.slug}`) ? 'text-accent' : 'text-muted hover:opacity-80'
      }`}
    >
      {page.title}
    </Link>
  );

  return (
    <header
      className={`safe-top sticky top-0 z-30 surface-nav rounded-full px-4 lg:px-6 py-3 hidden lg:flex items-center justify-between gap-4`}
    >
      <Link
        href={localizeHref('/', locale)}
        className="font-headline text-[21px] leading-none tracking-tight whitespace-nowrap"
        aria-label="focustime — início"
      >
        <span className="font-bold">focus</span>
        <span className="font-normal">time</span>
      </Link>

      <nav aria-label="Navegação principal" className="hidden lg:flex items-center gap-6">
        {LINKS.filter((link) => link.href === '/').map(renderStatic)}
        {!hasDynamicFeatures && (
          <Link
            href={localizeHref('/features', locale)}
            aria-current={isActive('/features') ? 'page' : undefined}
            className={`font-label text-label-lg whitespace-nowrap ${
              isActive('/features') ? 'text-accent' : 'text-muted hover:opacity-80'
            }`}
          >
            {t('nav.features')}
          </Link>
        )}
        {leadingPages.map(renderPage)}
        {LINKS.filter((link) => link.href !== '/').map(renderStatic)}
        {trailingPages.map(renderPage)}
        {legalPages.length > 0 && (
          <div className="relative" ref={legalRef}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={legalOpen}
              onClick={() => setLegalOpen((value) => !value)}
              className="font-label text-label-lg whitespace-nowrap text-muted hover:opacity-80 inline-flex items-center gap-1"
            >
              Legal
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${legalOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {legalOpen && (
              <div
                role="menu"
                aria-label="Legal"
                className="menu-surface absolute right-0 top-full mt-3 min-w-[220px] rounded-lg p-1.5 shadow-lg flex flex-col gap-0.5"
              >
                {legalPages.map((page) => (
                  <Link
                    key={page.slug}
                    href={localizeHref(`/${page.slug}`, locale)}
                    role="menuitem"
                    onClick={() => setLegalOpen(false)}
                    className={`px-3 py-2 rounded-sm font-label text-[12px] leading-none ${
                      isActive(`/${page.slug}`) ? 'text-accent' : 'text-muted'
                    }`}
                  >
                    {page.title}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </nav>

      <div className="flex items-center gap-2.5">
        <NotificationBell />
        <LayoutMenu
          study={study}
          theme={theme}
          motionEnabled={motionEnabled}
          studies={studies}
          themes={themes}
          setStudy={setStudy}
          setTheme={setTheme}
          setMotionEnabled={setMotionEnabled}
        />
        <AuthMenu />
      </div>
    </header>
  );
}
