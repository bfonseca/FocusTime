import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { generateApiKey, normalizeApiKeyScopes } from '@/lib/api-keys';

const createSchema = z.object({
  name: z.string().trim().min(1, 'Dá um nome à chave').max(80),
  scopes: z.array(z.enum(['read', 'write'])).optional(),
  expiresAt: z.string().datetime().optional().nullable(),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const keys = await prisma.apiKey.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        prefix: true,
        scopes: true,
        expiresAt: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ keys });
  } catch (error) {
    console.error('List API keys error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const data = createSchema.parse(body);
    const scopes = normalizeApiKeyScopes(data.scopes);
    const generated = generateApiKey();

    const record = await prisma.apiKey.create({
      data: {
        name: data.name,
        prefix: generated.prefix,
        keyHash: generated.keyHash,
        scopes,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        userId: session.userId,
      },
      select: {
        id: true,
        name: true,
        prefix: true,
        scopes: true,
        expiresAt: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });

    await prisma.auditLog
      .create({
        data: {
          actorId: session.userId,
          action: 'api_key.create',
          entityType: 'apiKey',
          entityId: record.id,
          metadata: { scopes, name: record.name },
        },
      })
      .catch(() => {});

    return NextResponse.json({ key: generated.key, apiKey: record }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create API key error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
