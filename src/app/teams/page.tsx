import type { Metadata } from 'next';
import { PageShell } from '@/components/ui/PageShell';
import { TeamManager } from '@/components/teams/TeamManager';

export const metadata: Metadata = {
  title: 'Equipas',
};

export default function TeamsPage() {
  return (
    <PageShell>
      <TeamManager />
    </PageShell>
  );
}
