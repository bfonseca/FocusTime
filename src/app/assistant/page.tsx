import type { Metadata } from 'next';
import { AssistantChat } from '@/components/assistant/AssistantChat';

export const metadata: Metadata = {
  title: 'Assistente · focustime',
  description: 'Assistente local do focustime para dúvidas e criação de projetos a partir de modelos.',
  robots: { index: false, follow: false },
};

export default function AssistantPage() {
  return <AssistantChat />;
}
