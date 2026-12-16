import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { invalidateResolvedTierLimits } from '@/lib/tier-limits';

export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  key: z.string().min(1).max(120).optional(),
  locale: z.string().max(10).nullish(),
  data: z.record(z.unknown()).optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { response } = await requireAdmin();
  if (response) return response;

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  }

  try {
    const item = await prisma.contentItem.update({
      where: { id },
      data: {
        ...(parsed.data.key !== undefined ? { key: parsed.data.key } : {}),
        ...(parsed.data.locale !== undefined ? { locale: parsed.data.locale ?? null } : {}),
        ...(parsed.data.data !== undefined ? { data: parsed.data.data as Prisma.InputJsonValue } : {}),
        ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
        ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
      },
    });
    invalidateResolvedTierLimits();
    return NextResponse.json({ item });
  } catch (error) {
    console.error('Admin content update error:', error);
    return NextResponse.json({ error: 'Não foi possível atualizar' }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    await prisma.contentItem.delete({ where: { id } });
    invalidateResolvedTierLimits();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Admin content delete error:', error);
    return NextResponse.json({ error: 'Não foi possível apagar' }, { status: 500 });
  }
}
