import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { invalidateResolvedTierLimits } from '@/lib/tier-limits';

export const dynamic = 'force-dynamic';

const TYPES = [
  'block',
  'ad',
  'pricing',
  'campaign',
  'translation',
  'blog',
  'faq',
  'support',
  'page',
  'newsletter',
] as const;

const createSchema = z.object({
  type: z.enum(TYPES),
  key: z.string().min(1).max(120),
  locale: z.string().max(10).nullish(),
  data: z.record(z.unknown()),
  active: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function GET(request: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  const type = request.nextUrl.searchParams.get('type');
  const where = type ? { type } : {};
  const items = await prisma.contentItem.findMany({
    where,
    orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }, { key: 'asc' }],
  });
  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, { status: 400 });
  }

  const { type, key, locale, data, active, sortOrder } = parsed.data;

  try {
    const item = await prisma.contentItem.upsert({
      where: { type_key: { type, key } },
      update: { data: data as Prisma.InputJsonValue, active: active ?? true, sortOrder: sortOrder ?? 0, locale: locale ?? null },
      create: {
        type,
        key,
        locale: locale ?? null,
        data: data as Prisma.InputJsonValue,
        active: active ?? true,
        sortOrder: sortOrder ?? 0,
      },
    });
    invalidateResolvedTierLimits();
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error('Admin content create error:', error);
    return NextResponse.json({ error: 'Não foi possível guardar' }, { status: 500 });
  }
}
