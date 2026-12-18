import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { verifyPendingProjectAction } from '@/lib/assistant';
import { ActionError, actionErrorResponse, createProjectFromTemplateCore } from '@/lib/api-v1';

export const dynamic = 'force-dynamic';

const schema = z.object({ token: z.string().min(10) });

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const { token } = schema.parse(body);
    const pending = await verifyPendingProjectAction(token, session.userId);
    if (!pending) {
      return NextResponse.json(
        { error: 'A proposta expirou ou é inválida. Pede novamente ao assistente.', code: 'INVALID_ACTION' },
        { status: 400 }
      );
    }

    const project = await createProjectFromTemplateCore(session.userId, pending);
    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    if (error instanceof ActionError) return actionErrorResponse(error);
    console.error('Assistant confirm error:', error);
    return NextResponse.json({ error: 'Não foi possível criar o projeto.' }, { status: 500 });
  }
}
