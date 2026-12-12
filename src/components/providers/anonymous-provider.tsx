'use client';

/**
 * Os dados sem sessão vivem apenas no dispositivo (localStorage) e só são
 * enviados para a base de dados quando o utilizador aceita importá-los
 * depois de entrar na conta. Não há sincronização automática.
 */
export function AnonymousProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
