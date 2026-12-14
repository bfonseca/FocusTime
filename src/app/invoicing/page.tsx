import { PageShell } from '@/components/ui/PageShell';
import { InvoicingClient } from '@/components/billing/InvoicingClient';

export default function InvoicingPage() {
  return (
    <PageShell>
      <InvoicingClient />
    </PageShell>
  );
}