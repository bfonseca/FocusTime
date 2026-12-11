import { NextResponse } from 'next/server';
import { getCurrentUser, getSession } from '@/lib/auth';

/**
 * Administração: só os emails listados em ADMIN_EMAILS (env) entram.
 * Mantido simples e fora da BD para não haver escalada acidental de privilégios.
 */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null) {
  if (!email) return false;
  const list = adminEmails();
  if (list.length === 0) return false;
  return list.includes(email.toLowerCase());
}

export async function getAdminUser() {
  const session = await getSession();
  if (!session?.email || !isAdminEmail(session.email)) return null;
  const user = await getCurrentUser();
  return user && isAdminEmail(user.email) ? user : null;
}

/** Devolve o utilizador admin ou uma resposta 403 pronta a devolver. */
export async function requireAdmin() {
  const user = await getAdminUser();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json({ error: 'Sem permissões de administração' }, { status: 403 }),
    } as const;
  }
  return { user, response: null } as const;
}
