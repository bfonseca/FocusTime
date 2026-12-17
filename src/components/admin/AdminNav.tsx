'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAdminOptional } from '@/components/admin/ui/AdminShell';

const LINKS = [
  { href: '/admin', label: 'Conteúdo' },
  { href: '/admin/overview', label: 'Visão geral' },
  { href: '/admin/users', label: 'Utilizadores' },
  { href: '/admin/subscriptions', label: 'Subscrições' },
  { href: '/admin/payments', label: 'Pagamentos' },
  { href: '/admin/teams', label: 'Equipas' },
  { href: '/admin/support', label: 'Suporte' },
  { href: '/admin/newsletter', label: 'Newsletter' },
  { href: '/admin/audit', label: 'Auditoria' },
  { href: '/admin/archive', label: 'Arquivo' },
  { href: '/admin/settings', label: 'Definições' },
];

/**
 * Navegação legacy do backoffice. Quando existe AdminShell (layout novo),
 * não renderiza nada para evitar navegação duplicada durante a migração.
 */
export function AdminNav({ current }: { current?: string }) {
  const pathname = usePathname();
  const adminShell = useAdminOptional();
  if (adminShell) return null;
  const active = current ?? pathname;
  return (
    <nav className="flex flex-wrap gap-1.5 mb-5" aria-label="Administração">
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={`rounded-full px-3 py-1.5 font-label text-[11px] ${
            active === link.href ? 'btn-accent' : 'pill-track text-muted'
          }`}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
