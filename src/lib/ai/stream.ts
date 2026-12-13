export interface StreamAIArgs {
  command: string;
  text: string;
  prompt?: string;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}

/** Chama /api/ai e vai entregando o texto à medida que é gerado. */
export async function streamAI({ command, text, prompt, signal, onDelta }: StreamAIArgs): Promise<void> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command, text, prompt }),
    signal,
  });

  if (!res.ok) {
    let message = 'Falha na IA.';
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* corpo não-JSON */
    }
    throw new Error(message);
  }

  const reader = res.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    onDelta(decoder.decode(value, { stream: true }));
  }
}
