import Link from 'next/link';
import { getAdminUser } from '@/lib/admin';
import AdminNewsletter from '@/components/admin/AdminNewsletter';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Newsletter · focustime',
  robots: { index: false, follow: false },
};

export default async function AdminNewsletterPage() {
  const user = await getAdminUser();

  if (!user) {
    return (
      <div className="admin-root min-h-screen flex items-center justify-center px-4" data-study="essencial" data-theme="dark">
        <div className="surface-card rounded-lg p-6 max-w-md text-center flex flex-col gap-3">
          <h1 className="font-headline text-headline-md">Área reservada</h1>
          <p className="font-body text-body-sm text-muted">Esta área é só para administração.</p>
          <Link href="/" className="btn-accent rounded-full px-4 py-2 font-label text-[11px]">
            Voltar à app
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div data-study="essencial" data-theme="dark" className="admin-root min-h-screen">
      <AdminNewsletter adminEmail={user.email} />
    </div>
  );
}
