import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { accessibleTeamIds, checkTeamCreate } from '@/lib/resource-access';
import { getAccountLimitAccess } from '@/lib/account-access';
import { normalizePostalCode, postalCodeError } from '@/lib/location';
import { z } from 'zod';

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
  try {
    const session = await requireAuth();

    const teamIds = await accessibleTeamIds(session.userId, 'clients.view');
    const clients = await prisma.client.findMany({
      where: {
        OR: [
          { userId: session.userId },
          ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
        ],
      },
      include: {
        _count: { select: { projects: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const access = await getAccountLimitAccess(session.userId);
    const enriched = clients.map((client) => ({
      ...client,
      locked: access.blockedClients.has(client.id),
    }));

    return NextResponse.json({ clients: enriched });
  } catch (error) {
    console.error('Get clients error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await request.json();
    const data = clientSchema.parse(body);

    if (data.postalCode) {
      const postalError = postalCodeError(data.country ?? null, data.postalCode);
      if (postalError) {
        return NextResponse.json({ error: postalError }, { status: 400 });
      }
    }

    const teamCheck = await checkTeamCreate(session.userId, data.teamId, 'clients.create');
    if (!teamCheck.ok) {
      return NextResponse.json(
        { error: teamCheck.error ?? 'Sem permissão' },
        { status: teamCheck.status ?? 403 }
      );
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
        userId: session.userId,
      },
    });
    const after = await getAccountLimitAccess(session.userId);

    return NextResponse.json(
      { client: { ...client, locked: after.blockedClients.has(client.id) } },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create client error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}