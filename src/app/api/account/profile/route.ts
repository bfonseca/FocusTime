import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { normalizePostalCode, postalCodeError } from '@/lib/location';

export const dynamic = 'force-dynamic';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v === '' ? null : v));

const PROFILE_SELECT = {
  id: true,
  email: true,
  name: true,
  avatarUrl: true,
  tier: true,
  hourlyRate: true,
  taxId: true,
  phone: true,
  socialNetworks: true,
  addressLine1: true,
  addressLine2: true,
  postalCode: true,
  locality: true,
  city: true,
  district: true,
  country: true,
  emailVerified: true,
  subscriptionStatus: true,
  subscriptionPeriodEnd: true,
} as const;

const profileSchema = z.object({
  name: z.string().max(120).optional().transform((v) => (v === '' ? null : v)),
  hourlyRate: z
    .number()
    .int()
    .min(0)
    .max(10_000_000)
    .nullable()
    .optional(),
  taxId: optionalText(100),
  phone: optionalText(80),
  socialNetworks: optionalText(1000),
  addressLine1: optionalText(200),
  addressLine2: optionalText(200),
  postalCode: optionalText(20),
  locality: optionalText(120),
  city: optionalText(120),
  district: optionalText(120),
  country: optionalText(2),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: PROFILE_SELECT,
  });

  if (!user) return NextResponse.json({ error: 'Conta não encontrada' }, { status: 404 });

  return NextResponse.json(user);
}

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const parsed = profileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Dados inválidos' },
      { status: 400 }
    );
  }

  const current = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { country: true },
  });
  if (!current) return NextResponse.json({ error: 'Conta não encontrada' }, { status: 404 });

  const {
    name,
    hourlyRate,
    taxId,
    phone,
    socialNetworks,
    addressLine1,
    addressLine2,
    postalCode,
    locality,
    city,
    district,
    country,
  } = parsed.data;

  if (postalCode !== undefined && postalCode !== null) {
    const postalError = postalCodeError(country !== undefined ? country : current.country, postalCode);
    if (postalError) {
      return NextResponse.json({ error: postalError }, { status: 400 });
    }
  }

  const data: {
    name?: string | null;
    hourlyRate?: number | null;
    taxId?: string | null;
    phone?: string | null;
    socialNetworks?: string | null;
    addressLine1?: string | null;
    addressLine2?: string | null;
    postalCode?: string | null;
    locality?: string | null;
    city?: string | null;
    district?: string | null;
    country?: string | null;
  } = {};
  if (name !== undefined) data.name = name;
  if (hourlyRate !== undefined) data.hourlyRate = hourlyRate;
  if (taxId !== undefined) data.taxId = taxId;
  if (phone !== undefined) data.phone = phone;
  if (socialNetworks !== undefined) data.socialNetworks = socialNetworks;
  if (addressLine1 !== undefined) data.addressLine1 = addressLine1;
  if (addressLine2 !== undefined) data.addressLine2 = addressLine2;
  if (postalCode !== undefined) {
    data.postalCode = postalCode
      ? normalizePostalCode(country !== undefined ? country : current.country, postalCode)
      : null;
  }
  if (locality !== undefined) data.locality = locality;
  if (city !== undefined) data.city = city;
  if (district !== undefined) data.district = district;
  if (country !== undefined) data.country = country ? country.toUpperCase() : null;

  const user = await prisma.user.update({
    where: { id: session.userId },
    data,
    select: PROFILE_SELECT,
  });

  await logAudit({
    actorId: session.userId,
    action: 'account.profile.update',
    entityType: 'User',
    entityId: session.userId,
    metadata: { changed: Object.keys(data) },
  });

  return NextResponse.json(user);
}