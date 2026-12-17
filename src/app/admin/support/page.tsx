import AdminSupport from '@/components/admin/AdminSupport';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Suporte · focustime',
  robots: { index: false, follow: false },
};

export default function AdminSupportPage() {
  return <AdminSupport />;
}