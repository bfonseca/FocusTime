import AdminTeams from '@/components/admin/AdminTeams';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Equipas · focustime',
  robots: { index: false, follow: false },
};

export default function AdminTeamsPage() {
  return <AdminTeams />;
}
