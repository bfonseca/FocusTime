import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { logAudit } from '@/lib/audit';
import { getSession } from '@/lib/auth';
import { getTeamAccess } from '@/lib/team-access';
import { hasPermission } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

const applySchema = z.object({
  teamId: z.string().min(1),
  proposals: z
    .array(
      z.object({
        taskId: z.string().min(1).nullable().optional(),
        title: z.string().max(200).optional(),
        memberId: z.string().min(1),
        startAt: z.string().datetime(),
        endAt: z.string().datetime(),
        type: z
          .enum(['TASK', 'MEETING', 'FOCUS', 'BREAK', 'PERSONAL', 'ROUTINE', 'UNAVAILABLE'])
          .optional(),
        notes: z.string().max(4000).nullable().optional(),
        visibility: z.enum(['BUSY', 'DETAILS']).optional(),
      })
    )
    .min(1)
    .max(60),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    const body = await request.json().catch(() => null);
    const parsed = applySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
    }
    const { teamId, proposals } = parsed.data;

    const access = await getTeamAccess(teamId, session.userId);
    if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
    const canManage =
      access.membership.role === 'OWNER' ||
      hasPermission(access.membership.role, access.membership.permissions, 'schedule.manage');
    if (!canManage) {
      return NextResponse.json(
        { error: 'Sem permissão para aplicar sugestões nesta equipa' },
        { status: 403 }
      );
    }

    const teamMembers = await prisma.teamMember.findMany({
      where: { teamId },
      select: { userId: true },
    });
    const memberIds = new Set(teamMembers.map((m) => m.userId));

    const prepared: Array<{
      title: string;
      notes: string | null;
      type: 'TASK' | 'MEETING' | 'FOCUS' | 'BREAK' | 'PERSONAL' | 'ROUTINE' | 'UNAVAILABLE';
      startAt: Date;
      endAt: Date;
      taskId: string | null;
      projectId: string | null;
      userId: string;
      visibility: 'BUSY' | 'DETAILS';
    }> = [];

    for (const prop of proposals) {
      const start = new Date(prop.startAt);
      const end = new Date(prop.endAt);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return NextResponse.json({ error: 'Datas inválidas numa proposta' }, { status: 400 });
      }
      if (end.getTime() <= start.getTime()) {
        return NextResponse.json(
          { error: 'A hora de fim tem de ser posterior ao início numa proposta' },
          { status: 400 }
        );
      }
      if (end.getTime() - start.getTime() > 24 * 60 * 60 * 1000) {
        return NextResponse.json({ error: 'Uma proposta não pode ter mais de 24 horas' }, { status: 400 });
      }
      if (!memberIds.has(prop.memberId)) {
        return NextResponse.json(
          { error: 'Um dos membros indicados não pertence à equipa' },
          { status: 400 }
        );
      }

      let task: {
        id: string;
        teamId: string | null;
        userId: string | null;
        completed: boolean;
        hidden: boolean;
        name: string;
        projectId: string;
      } | null = null;
      if (prop.taskId) {
        task = await prisma.task.findUnique({
          where: { id: prop.taskId },
          select: {
            id: true,
            teamId: true,
            userId: true,
            completed: true,
            hidden: true,
            name: true,
            projectId: true,
          },
        });
        if (!task) {
          return NextResponse.json({ error: 'Uma das tarefas não existe' }, { status: 400 });
        }
        if (task.teamId !== teamId && !(task.userId && memberIds.has(task.userId))) {
          return NextResponse.json(
            { error: 'Uma das tarefas não pertence à equipa' },
            { status: 400 }
          );
        }
        if (task.completed || task.hidden) {
          return NextResponse.json(
            { error: 'Uma das tarefas está concluída ou escondida' },
            { status: 400 }
          );
        }
      }

      const type = prop.type ?? 'TASK';
      const title = (prop.title ?? task?.name ?? '').trim();
      if (!title) {
        return NextResponse.json({ error: 'Título não pode ser vazio' }, { status: 400 });
      }
      const visibility: 'BUSY' | 'DETAILS' =
        prop.visibility ?? (access.team.schedulePrivacy === 'DETAILS' ? 'DETAILS' : 'BUSY');

      prepared.push({
        title,
        notes: prop.notes?.trim() || null,
        type,
        startAt: start,
        endAt: end,
        taskId: task?.id ?? null,
        projectId: task?.projectId ?? null,
        userId: prop.memberId,
        visibility,
      });
    }

    const created = await prisma.$transaction(
      prepared.map((item) =>
        prisma.planBlock.create({
          data: {
            title: item.title,
            notes: item.notes,
            type: item.type,
            startAt: item.startAt,
            endAt: item.endAt,
            taskId: item.taskId,
            projectId: item.projectId,
            userId: item.userId,
            createdById: session.userId,
            teamId,
            visibility: item.visibility,
          },
        })
      )
    );

    await logAudit({
      actorId: session.userId,
      teamId,
      action: 'schedule.advisor.apply',
      entityType: 'Team',
      entityId: teamId,
      metadata: { applied: created.length, blockIds: created.map((b) => b.id) },
    });

    return NextResponse.json(
      {
        blocks: created.map((b) => ({
          id: b.id,
          title: b.title,
          startAt: b.startAt.toISOString(),
          endAt: b.endAt.toISOString(),
          userId: b.userId,
          teamId: b.teamId,
        })),
        applied: created.length,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Apply advisor proposals error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
