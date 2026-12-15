import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

async function resolveMember(teamId: string, memberId: string) {
  return prisma.teamMember.findFirst({
    where: {
      teamId,
      OR: [{ id: memberId }, { userId: memberId }],
    },
    include: {
      user: { select: { id: true, email: true, name: true } },
    },
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ teamId: string; memberId: string }> }
) {
  const { user, response } = await requireAdmin();
  if (response) return response;

  try {
    const { teamId, memberId } = await params;

    const member = await resolveMember(teamId, memberId);
    if (!member) {
      return NextResponse.json({ error: 'Membro não encontrado' }, { status: 404 });
    }

    // Impede remover o OWNER/dono da equipa
    if (member.role === 'OWNER') {
      return NextResponse.json(
        { error: 'Não é possível remover o administrador da equipa' },
        { status: 400 }
      );
    }

    await prisma.teamMember.delete({ where: { id: member.id } });

    await logAudit({
      actorId: user?.id ?? null,
      teamId,
      action: 'team.member.remove.admin',
      entityType: 'TeamMember',
      entityId: member.id,
      metadata: {
        userId: member.userId,
        email: member.user.email,
        role: member.role,
        removedByAdmin: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin remove member error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}