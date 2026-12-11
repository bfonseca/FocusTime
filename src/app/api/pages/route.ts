import { NextRequest, NextResponse } from 'next/server';
import { defaultLocale, isLocale } from '@/i18n/config';
import { getPage, getPages } from '@/lib/site-content';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const localeParam = request.nextUrl.searchParams.get('locale') ?? defaultLocale;
  const locale = isLocale(localeParam) ? localeParam : defaultLocale;
  const slug = request.nextUrl.searchParams.get('slug');

  if (slug) {
    const page = await getPage(slug, locale);
    if (!page) return NextResponse.json({ error: 'Página não encontrada' }, { status: 404 });
    return NextResponse.json({ page });
  }

  const pages = await getPages(locale);
  return NextResponse.json({ pages });
}
