import { AdminUsers } from '@/components/admin/AdminUsers';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Utilizadores · Administração · focustime',
  robots: { index: false, follow: false },
};

export default async function AdminUsersPage() {
  return <AdminUsers />;
}