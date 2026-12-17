import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { clientHasInvoicedSessions } from '@/lib/billing';
import { canActOnResource } from '@/lib/resource-access';
import {
  getAccountLimitAccess,
  isClientLocked,
  paywallResponse,
} from '@/lib/account-access';
import { logAudit } from '@/lib/audit';
import { normalizePostalCode, postalCodeError } from '@/lib/location';
import { z } from 'zod';

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable();

const updateClientSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  taxId: optionalText(100),
  addressLine1: optionalText(200),
  addressLine2: optionalText(200),
  postalCode: optionalText(20),
  locality: optionalText(120),
  city: optionalText(120),
  district: optionalText(120),
  country: optionalText(2),
  email: optionalText(200),
  phone: optionalText(80),
  socialNetworks: optionalText(1000),
  hidden: z.boolean().optional(),
});

function emptyToNull(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const session = await requireAuth();
    const { clientId } = await params;

    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        projects: {
          include: { _count: { select: { tasks: true } } },
        },
      },
    });

    if (!client) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isClientLocked(access, client)) return paywallResponse('clients');
    if (!(await canActOnResource(session.userId, client, 'clients.view'))) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }

    return NextResponse.json({ client });
  } catch (error) {
    console.error('Get client error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const session = await requireAuth();
    const { clientId } = await params;
    const body = await request.json();
    const data = updateClientSchema.parse(body);

    const client = await prisma.client.findUnique({ where: { id: clientId } });

    if (!client) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isClientLocked(access, client)) return paywallResponse('clients');

    if (data.postalCode !== undefined && data.postalCode !== null && data.postalCode.trim() !== '') {
      const country = data.country !== undefined ? data.country : client.country;
      const postalError = postalCodeError(country ?? null, data.postalCode);
      if (postalError) {
        return NextResponse.json({ error: postalError }, { status: 400 });
      }
    }

    const needsEdit = Object.keys(data).some((key) => key !== 'hidden' && data[key as keyof typeof data] !== undefined);
    if (needsEdit && !(await canActOnResource(session.userId, client, 'clients.edit'))) {
      return NextResponse.json({ error: 'Sem permissão para editar este cliente' }, { status: 403 });
    }
    if (data.hidden !== undefined && !(await canActOnResource(session.userId, client, 'billing.hide'))) {
      return NextResponse.json({ error: 'Sem permissão para esconder este cliente' }, { status: 403 });
    }

    const updatedClient = await prisma.client.update({
      where: { id: clientId },
      data: {
        ...data,
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.taxId !== undefined ? { taxId: emptyToNull(data.taxId) } : {}),
        ...(data.addressLine1 !== undefined
          ? { addressLine1: emptyToNull(data.addressLine1) }
          : {}),
        ...(data.addressLine2 !== undefined
          ? { addressLine2: emptyToNull(data.addressLine2) }
          : {}),
        ...(data.postalCode !== undefined
          ? {
              postalCode: data.postalCode
                ? emptyToNull(
                    normalizePostalCode(
                      data.country !== undefined ? data.country : client.country,
                      data.postalCode
                    )
                  )
                : null,
            }
          : {}),
        ...(data.locality !== undefined ? { locality: emptyToNull(data.locality) } : {}),
        ...(data.city !== undefined ? { city: emptyToNull(data.city) } : {}),
        ...(data.district !== undefined ? { district: emptyToNull(data.district) } : {}),
        ...(data.country !== undefined
          ? { country: emptyToNull(data.country?.toUpperCase()) }
          : {}),
        ...(data.email !== undefined ? { email: emptyToNull(data.email) } : {}),
        ...(data.phone !== undefined ? { phone: emptyToNull(data.phone) } : {}),
        ...(data.socialNetworks !== undefined
          ? { socialNetworks: emptyToNull(data.socialNetworks) }
          : {}),
      },
    });

    if (data.hidden !== undefined) {
      await logAudit({
        actorId: session.userId,
        action: data.hidden ? 'client.hide' : 'client.unhide',
        entityType: 'Client',
        entityId: clientId,
      });
    }

    return NextResponse.json({ client: updatedClient });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Update client error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const session = await requireAuth();
    const { clientId } = await params;

    const client = await prisma.client.findUnique({ where: { id: clientId } });

    if (!client) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isClientLocked(access, client)) return paywallResponse('clients');
    if (!(await canActOnResource(session.userId, client, 'clients.delete'))) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }

    if (await clientHasInvoicedSessions(clientId)) {
      return NextResponse.json(
        { error: 'Cliente tem registos faturados: só pode ser escondido, não eliminado' },
        { status: 409 }
      );
    }

    await prisma.client.delete({ where: { id: clientId } });
    await logAudit({
      actorId: session.userId,
      action: 'client.delete',
      entityType: 'Client',
      entityId: clientId,
      metadata: { name: client.name },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete client error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}