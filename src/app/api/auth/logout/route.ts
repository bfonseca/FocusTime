import { NextResponse } from 'next/server';
import { appendLegacyCookieClear, clearAuthCookie } from '@/lib/auth';

export async function POST() {
  await clearAuthCookie();
  return appendLegacyCookieClear(NextResponse.json({ success: true }));
}