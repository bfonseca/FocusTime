import { NextRequest, NextResponse } from 'next/server';
import { isLocale } from '@/i18n/config';
import { getTranslationOverrides } from '@/lib/site-content';

export const dynamic = 'force-dynamic';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return NextResponse.json({ error: 'Idioma não suportado' }, { status: 404 });
  }
  const overrides = await getTranslationOverrides(locale);
  return NextResponse.json({ locale, overrides });
}
