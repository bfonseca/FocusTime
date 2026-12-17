import { AdminSettings } from '@/components/admin/AdminSettings';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Diagnóstico e Definições · Administração · focustime',
  robots: { index: false, follow: false },
};

export default function AdminSettingsPage() {
  return <AdminSettings />;
}