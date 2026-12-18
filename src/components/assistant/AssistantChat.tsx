'use client';

import { Sparkles } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { AssistantConversation } from '@/components/assistant/AssistantConversation';

export function AssistantChat() {
  return (
    <PageShell>
      <header className="flex flex-col gap-1">
        <p className="font-label text-label-sm text-accent uppercase tracking-wider flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> IA local
        </p>
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Assistente</h1>
        <p className="font-body text-body-lg text-muted max-w-2xl">
          Pede ajuda para usar a app (FAQ, guias e blog) ou cria projetos, tarefas e clientes. O
          modelo corre localmente no teu servidor e só executa depois da tua confirmação. A
          conversa mantém-se ativa quando navegas pelo site.
        </p>
      </header>
      <AssistantConversation variant="page" />
    </PageShell>
  );
}
