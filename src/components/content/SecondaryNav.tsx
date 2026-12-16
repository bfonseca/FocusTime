'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/components/providers/i18n-provider';
import { localizeHref, stripLocalePrefix } from '@/i18n/routing';

const LINKS = {
  pt: [
    { href: '/', label: 'Início' },
    { href: '/blog', label: 'Blog' },
    { href: '/features', label: 'Funcionalidades' },
    { href: '/pricing', label: 'Preços' },
    { href: '/support', label: 'Suporte' },
  ],
  en: [
    { href: '/', label: 'Home' },
    { href: '/blog', label: 'Blog' },
    { href: '/features', label: 'Features' },
    { href: '/pricing', label: 'Pricing' },
    { href: '/support', label: 'Support' },
  ],
};

/** Navegação secundária da coluna lateral. */
export function SecondaryNav() {
  const { locale } = useI18n();
  const pathname = usePathname();
  const links = locale === 'en' ? LINKS.en : LINKS.pt;

  const basePath = stripLocalePrefix(pathname ?? '/').basePath;
  return (
    <nav className="surface-panel rounded-lg p-4" aria-label="Navegação secundária">
      <h2 className="font-label text-[10px] uppercase tracking-wider text-muted mb-2">
        {locale === 'en' ? 'Explore' : 'Explorar'}
      </h2>
      <ul className="flex flex-col gap-1">
        {links.map((link) => {
          const active = basePath === link.href;
          return (
            <li key={link.href}>
              <Link
                href={localizeHref(link.href, locale)}
                className={`block rounded-md px-2 py-1.5 font-body text-body-sm transition-colors ${
                  active ? 'text-accent bg-[color:var(--bg-card-subtle)]' : 'text-muted hover:text-foreground'
                }`}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default SecondaryNav;
