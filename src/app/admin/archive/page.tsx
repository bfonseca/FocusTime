import { AdminArchive } from '@/components/admin/AdminArchive';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Arquivo de contas · focustime',
  robots: { index: false, follow: false },
};

export default function AdminArchivePage() {
  return <AdminArchive />;
}
