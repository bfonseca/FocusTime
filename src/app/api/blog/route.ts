import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { defaultLocale, isLocale } from '@/i18n/config';

export const dynamic = 'force-dynamic';

function shape(item: { key: string; locale: string | null; data: unknown; active: boolean; sortOrder: number }) {
  const data = (item.data ?? {}) as Record<string, unknown>;
  return {
    slug: item.key,
    locale: item.locale,
    title: String(data.title ?? item.key),
    excerpt: String(data.excerpt ?? ''),
    body: String(data.body ?? ''),
    coverImage: String(data.coverImage ?? ''),
    gallery: Array.isArray(data.gallery) ? (data.gallery as unknown[]).map(String).filter(Boolean) : [],
    ads: String(data.ads ?? 'none'),
    published: item.active,
    order: item.sortOrder,
  };
}

export async function GET(request: NextRequest) {
  const localeParam = request.nextUrl.searchParams.get('locale') ?? defaultLocale;
  const locale = isLocale(localeParam) ? localeParam : defaultLocale;
  const slug = request.nextUrl.searchParams.get('slug');

  try {
    if (slug) {
      const items = await prisma.contentItem.findMany({
        where: { type: 'blog', key: slug, active: true },
      });
      if (items.length === 0) {
        return NextResponse.json({ error: 'Artigo não encontrado' }, { status: 404 });
      }
      const exact = items.find((item) => (item.locale ?? '') === locale);
      return NextResponse.json({ post: shape(exact ?? items[0]) });
    }

    const items = await prisma.contentItem.findMany({
      where: { type: 'blog', active: true },
      orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
    });

    // uma variante por slug, preferindo a língua pedida
    const bySlug = new Map<string, (typeof items)[number]>();
    for (const item of items) {
      const current = bySlug.get(item.key);
      if (!current) {
        bySlug.set(item.key, item);
        continue;
      }
      const preferred = (i: typeof item) => (i.locale ?? '') === locale;
      if (preferred(item) && !preferred(current)) bySlug.set(item.key, item);
    }

    const posts = Array.from(bySlug.values())
      .map(shape)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    return NextResponse.json({ posts });
  } catch (error) {
    console.error('Blog API error:', error);
    return NextResponse.json({ posts: [] });
  }
}
