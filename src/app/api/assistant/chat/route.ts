import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { AssistantBusyError, chatWithAssistant } from '@/lib/assistant';

export const dynamic = 'force-dynamic';

const schema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(4000),
      })
    )
    .min(1)
    .max(20),
  context: z
    .object({
      pathname: z.string().max(300).optional(),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const data = schema.parse(body);
    const result = await chatWithAssistant(session.userId, data.messages, data.context ?? {});
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    if (error instanceof AssistantBusyError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    console.error('Assistant chat error:', error);
    return NextResponse.json(
      {
        error:
          'O assistente local não respondeu. Verifica se o serviço de inferência está a arrancar e tenta novamente.',
      },
      { status: 503 }
    );
  }
}
