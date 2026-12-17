import { AdminOverview } from '@/components/admin/AdminOverview';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Visão geral · Administração · focustime',
  robots: { index: false, follow: false },
};

export default function AdminOverviewPage() {
  return <AdminOverview />;
}
