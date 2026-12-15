import { NextRequest, NextResponse } from 'next/server';
import { getSession, getCurrentUser } from '@/lib/auth';
import { isAdminEmail } from '@/lib/admin';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    return NextResponse.json({ user: { ...user, isAdmin: isAdminEmail(user.email) } });
  } catch (error) {
    console.error('Get me error:', error);
    return NextResponse.json({ user: null }, { status: 401 });
  }
}