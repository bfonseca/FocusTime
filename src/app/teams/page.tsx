import type { Metadata } from 'next';
import { PageShell } from '@/components/ui/PageShell';
import { TeamManager } from '@/components/teams/TeamManager';

export const metadata: Metadata = {
  title: 'Equipas · focustime',
  description: 'Gere equipas, membros e permissões no focustime.',
  alternates: { canonical: '/teams' },
  robots: { index: false, follow: false },
};

export default function TeamsPage() {
  return (
    <PageShell>
      <TeamManager />
    </PageShell>
  );
}
