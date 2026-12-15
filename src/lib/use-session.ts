'use client';

import { useEffect, useState } from 'react';

export interface SessionUser {
  id: string;
  email: string;
  name?: string | null;
  tier?: 'FREE' | 'PERSONAL' | 'PERSONAL_PLUS' | 'TEAM' | 'TEAM_PLUS' | string | null;
  isAdmin?: boolean;
}

let cachedUser: SessionUser | null | undefined;
let inflight: Promise<SessionUser | null> | null = null;
const listeners = new Set<(user: SessionUser | null) => void>();

function fetchUser(): Promise<SessionUser | null> {
  if (cachedUser !== undefined) return Promise.resolve(cachedUser);
  if (inflight) return inflight;

  inflight = fetch('/api/auth/me', { credentials: 'include' })
    .then((res) => (res.ok ? res.json() : { user: null }))
    .then((data) => {
      cachedUser = (data?.user as SessionUser | null) ?? null;
      listeners.forEach((listener) => listener(cachedUser ?? null));
      return cachedUser;
    })
    .catch(() => {
      cachedUser = null;
      return null;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/** Escreve a sessão na cache e avisa todos os consumidores. */
export function setSessionUser(user: SessionUser | null) {
  cachedUser = user;
  listeners.forEach((listener) => listener(user));
}

/** Invalida a cache (após login/logout). */
export function refreshSessionUser() {
  cachedUser = undefined;
  inflight = null;
}

/** Utilizador com sessão, ou null. `undefined` enquanto carrega. */
export function useSessionUser() {
  const [user, setUser] = useState<SessionUser | null | undefined>(cachedUser);

  useEffect(() => {
    let active = true;
    listeners.add(setUser);
    fetchUser().then((value) => {
      if (active) setUser(value);
    });
    return () => {
      active = false;
      listeners.delete(setUser);
    };
  }, []);

  return user;
}

/** Contas pagas (Pessoal/Equipa) não têm publicidade. */
export function useIsPaidUser() {
  const user = useSessionUser();
  const isPaid = Boolean(user && user.tier && user.tier !== 'FREE');
  return { user, isPaid };
}
