import { NextResponse } from 'next/server';
import { getAdSlots } from '@/lib/site-content';

export const dynamic = 'force-dynamic';

export async function GET() {
  const slots = await getAdSlots();
  return NextResponse.json(
    { slots },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
