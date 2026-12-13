import { NextRequest } from 'next/server';
import { buildMessages, type AICommand } from '@/lib/ai/prompts';
import { requireAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

/**
 * Proxy de IA compatível com a API OpenAI (chat/completions com streaming).
 * Funciona com Ollama local, NVIDIA NIM e OpenAI — basta configurar:
 *   AI_BASE_URL   ex.: http://ollama_ollama_1:11434/v1  ou  https://integrate.api.nvidia.com/v1
 *   AI_MODEL      ex.: qwen3.5:4b-32k
 *   AI_API_KEY    (opcional) chave do provider
 */
export async function POST(req: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  const baseURL = (process.env.AI_BASE_URL || '').replace(/\/+$/, '');
  const apiKey = process.env.AI_API_KEY || '';
  const model = process.env.AI_MODEL || '';

  const jsonError = (message: string, status: number) =>
    new Response(JSON.stringify({ error: message }), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  if (!baseURL || !model) {
    return jsonError(
      'IA não configurada. Define AI_BASE_URL e AI_MODEL no ambiente (ex.: AI_BASE_URL=http://ollama_ollama_1:11434/v1, AI_MODEL=qwen3.5:4b-32k).',
      503,
    );
  }

  const body = (await req.json().catch(() => null)) as {
    command?: AICommand;
    text?: string;
    prompt?: string;
  } | null;

  const command = (body?.command || 'custom') as AICommand;
  const text = String(body?.text ?? '');
  const prompt = typeof body?.prompt === 'string' ? body.prompt : '';

  if (!text.trim() && !prompt.trim()) {
    return jsonError('Sem texto para processar.', 400);
  }

  const { system, user } = buildMessages(command, text, prompt);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  const upstream = await fetch(`${baseURL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    signal: controller.signal,
    body: JSON.stringify({
      model,
      stream: true,
      temperature: 0.7,
      max_tokens: Number(process.env.AI_MAX_TOKENS || 2048),
      ...(baseURL.includes('nvidia')
        ? { chat_template_kwargs: { enable_thinking: process.env.AI_THINKING === '1' } }
        : {}),
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  }).catch(() => null);
  clearTimeout(timer);

  if (!upstream || !upstream.ok || !upstream.body) {
    return jsonError(
      'A IA não respondeu a tempo. O modelo local pode estar lento — configura um provider mais rápido (NIM/OpenAI) via AI_BASE_URL/AI_MODEL/AI_API_KEY.',
      504,
    );
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstream.body!.getReader();
      let buffer = '';
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const data = trimmed.slice(5).trim();
            if (data === '[DONE]') {
              controller.close();
              return;
            }
            try {
              const parsed = JSON.parse(data);
              const delta = parsed?.choices?.[0]?.delta?.content;
              if (typeof delta === 'string' && delta) controller.enqueue(encoder.encode(delta));
            } catch {
              /* linha parcial/ inválida — ignora */
            }
          }
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
    cancel() {
      upstream.body?.cancel().catch(() => undefined);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
