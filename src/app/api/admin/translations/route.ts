import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { isLocale, locales, type Locale } from '@/i18n/config';
import { dictionaries } from '@/i18n/dictionaries';
import { logAudit } from '@/lib/audit';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const putSchema = z.object({
  locale: z.string().min(2).max(10),
  key: z.string().min(1).max(200),
  value: z.string().max(10000),
});

function buildBase(locale: Locale): Record<string, string> {
  return (dictionaries[locale] ?? {}) as Record<string, string>;
}

// GET /api/admin/translations
// Lista todas as chaves dos dicionários base e os overrides guardados na BD.
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  const allKeys = new Set<string>();
  for (const locale of locales) {
    for (const key of Object.keys(buildBase(locale))) allKeys.add(key);
  }
  const rows = await prisma.translation.findMany({
    select: { locale: true, key: true, value: true, active: true, updatedAt: true },
  });
  const overrideMap = new Map<string, { value: string; updatedAt: Date; active: boolean }>();
  for (const row of rows) {
    overrideMap.set(`${row.locale}:${row.key}`, {
      value: row.value,
      updatedAt: row.updatedAt,
      active: row.active,
    });
  }

  const items = Array.from(allKeys)
    .sort((a, b) => a.localeCompare(b))
    .map((key) => {
      const overrides: Record<string, { value: string; updatedAt: string }> = {};
      const base: Record<string, string> = {};
      for (const locale of locales) {
        base[locale] = buildBase(locale)[key] ?? '';
        const found = overrideMap.get(`${locale}:${key}`);
        if (found && found.active && found.value) {
          overrides[locale] = {
            value: found.value,
            updatedAt: found.updatedAt.toISOString(),
          };
        }
      }
      return { key, base, overrides };
    });

  return NextResponse.json({ locales, items });
}

// PUT /api/admin/translations — guardar override (upsert).
export async function PUT(request: NextRequest) {
  const { user, response } = await requireAdmin();
  if (response) return response;

  const body = await request.json().catch(() => null);
  const parsed = putSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  }
  const { locale, key, value } = parsed.data;
  if (!isLocale(locale)) {
    return NextResponse.json({ error: 'Idioma não suportado' }, { status: 400 });
  }
  const base = buildBase(locale)[key];
  const knownKey = locales.some((item) =>
    Object.prototype.hasOwnProperty.call(buildBase(item), key)
  );
  if (!knownKey) {
    return NextResponse.json({ error: 'Chave de tradução desconhecida' }, { status: 404 });
  }
  // base pode não existir neste idioma (ex.: novo idioma ainda sem dicionário);
  // nesse caso o override passa a ser a tradução desse idioma.
  void base;
  if (!value.trim()) {
    return NextResponse.json({ error: 'O texto não pode ficar vazio' }, { status: 400 });
  }

  const row = await prisma.translation.upsert({
    where: { locale_key: { locale, key } },
    update: { value, active: true },
    create: { locale, key, value, active: true },
  });

  await logAudit({
    actorId: user?.id ?? null,
    action: 'translation.update',
    entityType: 'Translation',
    entityId: `${locale}:${key}`,
    metadata: { locale, key },
  });

  return NextResponse.json({
    item: {
      locale: row.locale,
      key: row.key,
      value: row.value,
      updatedAt: row.updatedAt.toISOString(),
    },
  });
}

// DELETE /api/admin/translations?locale=pt&key=... — repor texto original.
export async function DELETE(request: NextRequest) {
  const { user, response } = await requireAdmin();
  if (response) return response;

  const locale = request.nextUrl.searchParams.get('locale') ?? '';
  const key = request.nextUrl.searchParams.get('key') ?? '';
  if (!isLocale(locale) || !key) {
    return NextResponse.json({ error: 'Parâmetros inválidos' }, { status: 400 });
  }

  await prisma.translation.deleteMany({ where: { locale, key } });
  // Limpar também eventual override legado em ContentItem.
  await prisma.contentItem
    .deleteMany({ where: { type: 'translation', key, locale } })
    .catch(() => {});

  await logAudit({
    actorId: user?.id ?? null,
    action: 'translation.reset',
    entityType: 'Translation',
    entityId: `${locale}:${key}`,
    metadata: { locale, key },
  });

  return NextResponse.json({ success: true });
}
