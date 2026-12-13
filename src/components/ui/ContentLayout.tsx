import type { ReactNode } from 'react';

/**
 * Grelha comum das páginas públicas: conteúdo principal (8) + lateral (4)
 * a partir de 768px; em mobile empilha, com a lateral depois do conteúdo.
 */
export function ContentLayout({
  children,
  aside,
  className = '',
}: {
  children: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-start ${className}`}>
      <div className="md:col-span-8 min-w-0 flex flex-col gap-4 md:gap-5">{children}</div>
      {aside ? <aside className="md:col-span-4 w-full flex flex-col gap-4">{aside}</aside> : null}
    </div>
  );
}

export default ContentLayout;
