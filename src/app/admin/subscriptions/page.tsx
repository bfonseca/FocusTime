import { AdminSubscriptions } from '@/components/admin/AdminSubscriptions';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Subscrições · focustime',
  robots: { index: false, follow: false },
};

export default function AdminSubscriptionsPage() {
  return <AdminSubscriptions />;
}