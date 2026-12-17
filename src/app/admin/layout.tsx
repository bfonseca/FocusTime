import Link from 'next/link';
import { getAdminUser } from '@/lib/admin';
import { AdminShell } from '@/components/admin/ui/AdminShell';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getAdminUser();

  if (!user) {
    return (
      <div className="admin-root min-h-screen flex items-center justify-center px-4">
        <div className="surface-card rounded-lg p-6 max-w-md text-center flex flex-col gap-3">
          <h1 className="font-headline text-headline-md">Área reservada</h1>
          <p className="font-body text-body-sm text-muted">
            Esta área é só para administração. Entra com a tua conta (o email tem de estar em
            <code className="mx-1 admin-code">ADMIN_EMAILS</code>).
          </p>
          <Link href="/" className="btn-accent rounded-full px-4 py-2 font-label text-[11px] self-center">
            Voltar à app
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-root min-h-screen">
      <AdminShell adminEmail={user.email}>{children}</AdminShell>
    </div>
  );
}
