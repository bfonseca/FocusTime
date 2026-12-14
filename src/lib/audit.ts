import { prisma } from '@/lib/prisma';

export interface AuditInput {
  actorId?: string | null;
  teamId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}

/** Regista uma ação sensível; nunca deve interromper a operação principal. */
export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        teamId: input.teamId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: (input.metadata ?? undefined) as object | undefined,
      },
    });
  } catch (error) {
    console.error('Audit log error:', error);
  }
}
