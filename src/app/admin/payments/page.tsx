import { AdminPayments } from '@/components/admin/AdminPayments';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Pagamentos e Faturação · focustime',
  robots: { index: false, follow: false },
};

export default function AdminPaymentsPage() {
  return <AdminPayments />;
}