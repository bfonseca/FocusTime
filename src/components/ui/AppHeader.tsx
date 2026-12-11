'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useThemeProvider } from '@/components/providers/theme-provider';
import { useI18n } from '@/components/providers/i18n-provider';
import { LayoutMenu } from '@/components/ui/LayoutMenu';
import { AuthMenu } from '@/components/ui/AuthMenu';
import { useNavPages } from '@/lib/use-nav-pages';

const LINKS = [
  { key: 'nav.home', href: '/' },
  { key: 'nav.features', href: '/features' },
  { key: 'nav.blog', href: '/blog' },
  { key: 'nav.pricing', href: '/pricing' },
  { key: 'nav.support', href: '/support' },
];

export function AppHeader() {
  const { t } = useI18n();
  const { study, theme, motionEnabled, setMotionEnabled, setStudy, setTheme, studies, themes } =
    useThemeProvider();
  const pathname = usePathname();
  const navPages = useNavPages();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      className={`safe-top sticky top-0 z-30 surface-nav${scrolled ? ' is-stuck' : ''} rounded-full px-4 lg:px-6 py-3 flex items-center justify-between gap-4`}
    >
      <Link
        href="/"
        className="font-headline text-[21px] leading-none tracking-tight whitespace-nowrap"
        aria-label="focustime — início"
      >
        <span className="font-bold">focus</span>
        <span className="font-normal">time</span>
      </Link>

      <nav aria-label="Navegação principal" className="hidden lg:flex items-center gap-6">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive(link.href) ? 'page' : undefined}
            className={`font-label text-label-lg whitespace-nowrap ${
              isActive(link.href) ? 'text-accent' : 'text-muted hover:opacity-80'
            }`}
          >
            {t(link.key)}
          </Link>
        ))}
        {navPages.map((page) => (
          <Link
            key={page.slug}
            href={`/${page.slug}`}
            aria-current={isActive(`/${page.slug}`) ? 'page' : undefined}
            className={`font-label text-label-lg whitespace-nowrap ${
              isActive(`/${page.slug}`) ? 'text-accent' : 'text-muted hover:opacity-80'
            }`}
          >
            {page.title}
          </Link>
        ))}
      </nav>

      <div className="flex items-center gap-2.5">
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
