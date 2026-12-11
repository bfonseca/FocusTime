import { NextResponse } from 'next/server';
import { getPricingPlans } from '@/lib/site-content';

export const dynamic = 'force-dynamic';

export async function GET() {
  const plans = await getPricingPlans();
  return NextResponse.json({ plans });
}
