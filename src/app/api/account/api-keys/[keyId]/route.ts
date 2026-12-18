import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ keyId: string }> }
) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    const { keyId } = await params;

    const existing = await prisma.apiKey.findFirst({
      where: { id: keyId, userId: session.userId },
    });
    if (!existing) return NextResponse.json({ error: 'Chave não encontrada' }, { status: 404 });

    const key = await prisma.apiKey.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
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
          action: 'api_key.revoke',
          entityType: 'apiKey',
          entityId: key.id,
          metadata: { name: key.name },
        },
      })
      .catch(() => {});

    return NextResponse.json({ apiKey: key });
  } catch (error) {
    console.error('Revoke API key error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
