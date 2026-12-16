import { PageShell } from '@/components/ui/PageShell';
import { AgendaClient } from '@/components/agenda/AgendaClient';

export default function AgendaPage() {
  return (
    <PageShell>
      <AgendaClient />
    </PageShell>
  );
}
