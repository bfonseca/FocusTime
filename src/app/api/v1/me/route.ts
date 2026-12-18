import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireApiAuth, apiJsonError } from '@/lib/api-auth';
import { getAccountLimitAccess } from '@/lib/account-access';

export async function GET(request: NextRequest) {
  const { auth, response } = await requireApiAuth(request, 'read');
  if (!auth) return response;

  try {
    const [user, access] = await Promise.all([
      prisma.user.findUnique({
        where: { id: auth.userId },
        select: { id: true, email: true, name: true, tier: true, createdAt: true },
      }),
      getAccountLimitAccess(auth.userId),
    ]);
    if (!user) return apiJsonError('Utilizador não encontrado.', 404, 'USER_NOT_FOUND');

    return NextResponse.json({
      user: { ...user, effectiveTier: access.tier },
      usage: access.counts,
      limits: access.limits,
      scopes: auth.scopes,
    });
  } catch (error) {
    console.error('API v1 me error:', error);
    return apiJsonError('Erro interno', 500, 'INTERNAL_ERROR');
  }
}
