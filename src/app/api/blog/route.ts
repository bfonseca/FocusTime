import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

function shape(item: { key: string; data: unknown; active: boolean; sortOrder: number }) {
  const data = (item.data ?? {}) as Record<string, unknown>;
  return {
    slug: item.key,
    title: String(data.title ?? item.key),
    excerpt: String(data.excerpt ?? ''),
    body: String(data.body ?? ''),
    published: item.active,
    order: item.sortOrder,
  };
}

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get('slug');
  try {
    if (slug) {
      const item = await prisma.contentItem.findUnique({
        where: { type_key: { type: 'blog', key: slug } },
      });
      if (!item || !item.active) {
        return NextResponse.json({ error: 'Artigo não encontrado' }, { status: 404 });
      }
      return NextResponse.json({ post: shape(item) });
    }

    const items = await prisma.contentItem.findMany({
      where: { type: 'blog', active: true },
      orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
    });
    return NextResponse.json({ posts: items.map(shape) });
  } catch (error) {
    console.error('Blog API error:', error);
    return NextResponse.json({ posts: [] });
  }
}
