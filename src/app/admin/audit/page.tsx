import AdminAudit from '@/components/admin/AdminAudit';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Auditoria · focustime',
  robots: { index: false, follow: false },
};

export default function AdminAuditPage() {
  return <AdminAudit />;
}
