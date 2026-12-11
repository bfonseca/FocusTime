import { NextRequest, NextResponse } from 'next/server';
import { defaultLocale, isLocale } from '@/i18n/config';
import { getNavPages } from '@/lib/site-content';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const localeParam = request.nextUrl.searchParams.get('locale') ?? defaultLocale;
  const locale = isLocale(localeParam) ? localeParam : defaultLocale;
  const pages = await getNavPages(locale);
  return NextResponse.json({ pages });
}
