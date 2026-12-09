import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { z } from 'zod';

const updateMemberSchema = z.object({
  role: z.enum(['OWNER', 'ADMIN', 'MEMBER']),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; memberId: string }> }
) {
  try {
    const session = await requireAuth();
    const { teamId, memberId } = await params;
    const body = await request.json();
    const data = updateMemberSchema.parse(body);

    // Verify requester is owner
    const requesterMembership = await prisma.teamMember.findFirst({
      where: { teamId, userId: session.userId, role: 'OWNER' },
    });

    if (!requesterMembership) {
      return NextResponse.json({ error: 'Apenas o dono pode alterar roles' }, { status: 403 });
    }

    // Cannot change own role
    if (memberId === session.userId) {
      return NextResponse.json({ error: 'Não pode alterar o seu próprio role' }, { status: 400 });
    }

    const member = await prisma.teamMember.findUnique({
      where: { id: memberId },
    });

    if (!member || member.teamId !== teamId) {
      return NextResponse.json({ error: 'Membro não encontrado' }, { status: 404 });
    }

    // Cannot demote another owner
    if (member.role === 'OWNER') {
      return NextResponse.json({ error: 'Não pode alterar role de outro dono' }, { status: 400 });
    }

    const updatedMember = await prisma.teamMember.update({
      where: { id: memberId },
      data: { role: data.role },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({ member: updatedMember });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Update member error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; memberId: string }> }
) {
  try {
    const session = await requireAuth();
    const { teamId, memberId } = await params;

    // Verify requester is owner or admin, or member removing themselves
    const requesterMembership = await prisma.teamMember.findFirst({
      where: { teamId, userId: session.userId },
    });

    if (!requesterMembership) {
      return NextResponse.json({ error: 'Não é membro desta equipa' }, { status: 403 });
    }

    const isOwner = requesterMembership.role === 'OWNER';
    const isAdmin = requesterMembership.role === 'ADMIN';
    const isSelf = memberId === session.userId;

    if (!isOwner && !isAdmin && !isSelf) {
      return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
    }

    const member = await prisma.teamMember.findUnique({
      where: { id: memberId },
    });

    if (!member || member.teamId !== teamId) {
      return NextResponse.json({ error: 'Membro não encontrado' }, { status: 404 });
    }

    // Cannot remove owner
    if (member.role === 'OWNER') {
      return NextResponse.json({ error: 'Não pode remover o dono da equipa' }, { status: 400 });
    }

    // Admin cannot remove another admin
    if (isAdmin && member.role === 'ADMIN' && !isOwner) {
      return NextResponse.json({ error: 'Admin não pode remover outro admin' }, { status: 400 });
    }

    await prisma.teamMember.delete({ where: { id: memberId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Remove member error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}