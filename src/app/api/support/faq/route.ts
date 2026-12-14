import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { defaultLocale, isLocale } from '@/i18n/config';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get('locale') ?? defaultLocale;
  const locale = isLocale(raw) ? raw : defaultLocale;

  try {
    const item = await prisma.contentItem.findFirst({
      where: { type: 'support', key: `faq-${locale}`, active: true },
    });
    if (!item) {
      return NextResponse.json({ error: 'FAQ não encontrada' }, { status: 404 });
    }
    const data = (item.data ?? {}) as { title?: string; groups?: unknown };
    return NextResponse.json({
      title: typeof data.title === 'string' ? data.title : '',
      groups: Array.isArray(data.groups) ? data.groups : [],
    });
  } catch (error) {
    console.error('Support FAQ error:', error);
    return NextResponse.json({ error: 'Não foi possível carregar a FAQ' }, { status: 500 });
  }
}
