import { getAdminUser } from '@/lib/admin';
import { AdminOverview } from '@/components/admin/AdminOverview';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Visão geral · Administração · focustime',
  robots: { index: false, follow: false },
};

export default async function AdminOverviewPage() {
  const user = await getAdminUser();

  if (!user) {
    return (
      <div className="admin-root min-h-screen flex items-center justify-center px-4" data-study="essencial" data-theme="dark">
        <div className="surface-card rounded-lg p-6 max-w-md text-center flex flex-col gap-3">
          <h1 className="font-headline text-headline-md">Área reservada</h1>
          <p className="font-body text-body-sm text-muted">
            Esta área é só para administração. Entra com a tua conta (o email tem de estar em
            <code className="mx-1 px-1 rounded bg-black/30">ADMIN_EMAILS</code>).
          </p>
          <Link href="/" className="btn-accent rounded-full px-4 py-2 font-label text-[11px]">
            Voltar à app
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div data-study="essencial" data-theme="dark" className="admin-root min-h-screen">
      <AdminOverview adminEmail={user.email} />
    </div>
  );
}
