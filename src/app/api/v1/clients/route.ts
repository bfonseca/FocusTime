import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireApiAuth, apiJsonError } from '@/lib/api-auth';
import { accessibleTeamIds, checkTeamCreate } from '@/lib/resource-access';
import { getAccountLimitAccess, isClientLocked, paywallResponse } from '@/lib/account-access';
import { normalizePostalCode, postalCodeError } from '@/lib/location';

const clientSchema = z.object({
  name: z.string().trim().min(1, 'Nome obrigatório').max(200),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  taxId: z.string().trim().max(100).optional().nullable(),
  addressLine1: z.string().trim().max(200).optional().nullable(),
  addressLine2: z.string().trim().max(200).optional().nullable(),
  postalCode: z.string().trim().max(20).optional().nullable(),
  locality: z.string().trim().max(120).optional().nullable(),
  city: z.string().trim().max(120).optional().nullable(),
  district: z.string().trim().max(120).optional().nullable(),
  country: z.string().trim().max(2).optional().nullable(),
  email: z.string().trim().max(200).optional().nullable(),
  phone: z.string().trim().max(80).optional().nullable(),
  socialNetworks: z.string().trim().max(1000).optional().nullable(),
  teamId: z.string().min(1).optional().nullable(),
});

function emptyToNull(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function GET(request: NextRequest) {
  const { auth, response } = await requireApiAuth(request, 'read');
  if (!auth) return response;

  try {
    const teamIds = await accessibleTeamIds(auth.userId, 'clients.view');
    const [access, clients] = await Promise.all([
      getAccountLimitAccess(auth.userId),
      prisma.client.findMany({
        where: {
          OR: [
            { userId: auth.userId },
            ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
          ],
        },
        include: { _count: { select: { projects: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return NextResponse.json({
      clients: clients.map((client) => ({
        ...client,
        locked: isClientLocked(access, client),
      })),
    });
  } catch (error) {
    console.error('API v1 list clients error:', error);
    return apiJsonError('Erro interno', 500, 'INTERNAL_ERROR');
  }
}

export async function POST(request: NextRequest) {
  const { auth, response } = await requireApiAuth(request, 'write');
  if (!auth) return response;

  try {
    const body = await request.json().catch(() => null);
    const data = clientSchema.parse(body);

    if (data.postalCode) {
      const postalError = postalCodeError(data.country ?? null, data.postalCode);
      if (postalError) return apiJsonError(postalError, 400, 'VALIDATION_ERROR');
    }

    const teamCheck = await checkTeamCreate(auth.userId, data.teamId, 'clients.create');
    if (!teamCheck.ok) {
      return apiJsonError(teamCheck.error ?? 'Sem permissão', teamCheck.status ?? 403, 'FORBIDDEN');
    }

    const client = await prisma.client.create({
      data: {
        ...data,
        name: data.name.trim(),
        taxId: emptyToNull(data.taxId),
        addressLine1: emptyToNull(data.addressLine1),
        addressLine2: emptyToNull(data.addressLine2),
        postalCode: data.postalCode
          ? emptyToNull(normalizePostalCode(data.country ?? null, data.postalCode))
          : null,
        locality: emptyToNull(data.locality),
        city: emptyToNull(data.city),
        district: emptyToNull(data.district),
        country: emptyToNull(data.country?.toUpperCase()),
        email: emptyToNull(data.email),
        phone: emptyToNull(data.phone),
        socialNetworks: emptyToNull(data.socialNetworks),
        teamId: data.teamId ?? null,
        userId: auth.userId,
      },
    });

    const access = await getAccountLimitAccess(auth.userId);
    return NextResponse.json(
      { client: { ...client, locked: isClientLocked(access, client) } },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiJsonError(error.errors[0].message, 400, 'VALIDATION_ERROR');
    }
    if (error instanceof Error && error.message === 'OVER_LIMIT_PAYWALL') {
      return paywallResponse('clients');
    }
    console.error('API v1 create client error:', error);
    return apiJsonError('Erro interno', 500, 'INTERNAL_ERROR');
  }
}
