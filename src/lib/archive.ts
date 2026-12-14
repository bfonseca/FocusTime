import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { prisma } from '@/lib/prisma';

const RETENTION_MONTHS = 12;

interface ArchiveRow {
  id: string;
  original_user_id: string;
  email: string;
  snapshot: ArchiveSnapshot;
  deleted_at: Date;
  purge_after: Date;
  restored_at: Date | null;
  purge_requested_at: Date | null;
  size_bytes: string | number;
}

interface ArchiveMeta {
  id: string;
  originalUserId: string;
  email: string;
  deletedAt: string;
  purgeAfter: string;
  restoredAt: string | null;
  sizeBytes: number;
}

export interface ArchiveSnapshot {
  version: 1;
  user: Record<string, unknown>;
  clients: Record<string, unknown>[];
  projects: Record<string, unknown>[];
  tasks: Record<string, unknown>[];
  timerSessions: Record<string, unknown>[];
  templates: Record<string, unknown>[];
  teams: Record<string, unknown>[];
  teamMembers: Record<string, unknown>[];
  anonymousSessions: Record<string, unknown>[];
}

declare global {
  // eslint-disable-next-line no-var
  var __focustimeArchivePool: Pool | undefined;
}

export function archiveConfigured(): boolean {
  return Boolean(process.env.ARCHIVE_DATABASE_URL);
}

function getPool(): Pool {
  if (!process.env.ARCHIVE_DATABASE_URL) {
    throw new Error('Arquivo de contas não configurado');
  }
  if (!globalThis.__focustimeArchivePool) {
    globalThis.__focustimeArchivePool = new Pool({
      connectionString: process.env.ARCHIVE_DATABASE_URL,
      max: 5,
    });
  }
  return globalThis.__focustimeArchivePool;
}

let schemaReady: Promise<void> | null = null;

function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS archived_accounts (
          id UUID PRIMARY KEY,
          original_user_id TEXT NOT NULL,
          email TEXT NOT NULL,
          snapshot JSONB NOT NULL,
          deleted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          purge_after TIMESTAMPTZ NOT NULL,
          restored_at TIMESTAMPTZ,
          purge_requested_at TIMESTAMPTZ,
          size_bytes BIGINT NOT NULL DEFAULT 0
        )
      `);
      await pool.query(
        'CREATE INDEX IF NOT EXISTS archived_accounts_email_idx ON archived_accounts (email, deleted_at DESC)'
      );
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

function toJson<T>(value: T): Record<string, unknown> | Record<string, unknown>[] {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown> | Record<string, unknown>[];
}

function toJsonArray(value: unknown): Record<string, unknown>[] {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>[];
}

function mapMeta(row: ArchiveRow): ArchiveMeta {
  return {
    id: row.id,
    originalUserId: row.original_user_id,
    email: row.email,
    deletedAt: new Date(row.deleted_at).toISOString(),
    purgeAfter: new Date(row.purge_after).toISOString(),
    restoredAt: row.restored_at ? new Date(row.restored_at).toISOString() : null,
    sizeBytes: Number(row.size_bytes ?? 0),
  };
}

function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

/** Bloqueia a eliminação se o utilizador for dono de uma equipa com mais membros. */
export async function accountDeletionBlockers(userId: string): Promise<string[]> {
  const blockers: string[] = [];
  const ownedTeams = await prisma.team.findMany({
    where: { ownerId: userId },
    select: { id: true, name: true, _count: { select: { members: true } } },
  });
  for (const team of ownedTeams) {
    if (team._count.members > 1) {
      blockers.push(
        `É administrador da equipa “${team.name}” com outros membros. Transfira ou remova os membros antes de apagar a conta.`
      );
    }
  }
  return blockers;
}

export async function buildAccountSnapshot(userId: string): Promise<ArchiveSnapshot> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      ownedTeams: { include: { members: true } },
      teamMemberships: true,
    },
  });
  if (!user) throw new Error('Utilizador não encontrado');

  const ownedTeamIds = user.ownedTeams.map((team) => team.id);

  const [
    clients,
    projects,
    tasksAll,
    timerSessions,
    templates,
    anonymousSessions,
    teamClients,
    teamProjects,
    teamTasks,
    teamSessions,
    teamTemplates,
  ] = await Promise.all([
    prisma.client.findMany({ where: { userId, teamId: null } }),
    prisma.project.findMany({ where: { userId, teamId: null } }),
    prisma.task.findMany({
      where: {
        teamId: null,
        OR: [{ userId }, { project: { userId } }],
      },
    }),
    prisma.timerSession.findMany({ where: { userId, teamId: null } }),
    prisma.template.findMany({ where: { userId, teamId: null } }),
    prisma.anonymousSession.findMany({ where: { userId } }),
    ownedTeamIds.length
      ? prisma.client.findMany({ where: { teamId: { in: ownedTeamIds } } })
      : Promise.resolve([]),
    ownedTeamIds.length
      ? prisma.project.findMany({ where: { teamId: { in: ownedTeamIds } } })
      : Promise.resolve([]),
    ownedTeamIds.length
      ? prisma.task.findMany({ where: { teamId: { in: ownedTeamIds } } })
      : Promise.resolve([]),
    ownedTeamIds.length
      ? prisma.timerSession.findMany({ where: { teamId: { in: ownedTeamIds } } })
      : Promise.resolve([]),
    ownedTeamIds.length
      ? prisma.template.findMany({ where: { teamId: { in: ownedTeamIds } } })
      : Promise.resolve([]),
  ]);

  const jsonUser = toJson(user) as Record<string, unknown>;
  delete jsonUser.ownedTeams;
  delete jsonUser.teamMemberships;

  const teams = user.ownedTeams.map((team) => {
    const copy = toJson(team) as Record<string, unknown>;
    delete copy.members;
    return copy;
  });

  return {
    version: 1,
    user: jsonUser,
    clients: [...toJsonArray(clients), ...toJsonArray(teamClients)],
    projects: [...toJsonArray(projects), ...toJsonArray(teamProjects)],
    tasks: [...toJsonArray(tasksAll), ...toJsonArray(teamTasks)],
    timerSessions: [...toJsonArray(timerSessions), ...toJsonArray(teamSessions)],
    templates: [...toJsonArray(templates), ...toJsonArray(teamTemplates)],
    teams: teams as Record<string, unknown>[],
    teamMembers: Array.from(
      new Map(
        [
          ...user.teamMemberships,
          ...user.ownedTeams.flatMap((team) => team.members),
        ].map((membership) => [membership.id, toJson(membership) as Record<string, unknown>])
      ).values()
    ),
    anonymousSessions: toJsonArray(anonymousSessions),
  };
}

/** Remove os dados pessoais do utilizador da BD principal (após snapshot). */
export async function deletePrimaryAccountData(userId: string, ownedTeamIds: string[]): Promise<void> {
  const teamFilter = ownedTeamIds.length > 0 ? { teamId: { in: ownedTeamIds } } : null;
  const sessionWhere = {
    OR: [
      { userId, teamId: null },
      ...(teamFilter ? [teamFilter] : []),
    ],
  };
  const taskWhere = {
    OR: [
      { teamId: null, userId },
      { teamId: null, project: { userId } },
      ...(teamFilter ? [teamFilter] : []),
    ],
  };
  const projectWhere = {
    OR: [{ userId, teamId: null }, ...(teamFilter ? [teamFilter] : [])],
  };
  const clientWhere = {
    OR: [{ userId, teamId: null }, ...(teamFilter ? [teamFilter] : [])],
  };
  const templateWhere = {
    OR: [{ userId, teamId: null }, ...(teamFilter ? [teamFilter] : [])],
  };

  await prisma.$transaction(async (tx) => {
    await tx.timerSession.deleteMany({ where: sessionWhere });
    await tx.task.deleteMany({ where: taskWhere });
    await tx.template.deleteMany({ where: templateWhere });
    await tx.project.deleteMany({ where: projectWhere });
    await tx.client.deleteMany({ where: clientWhere });
    await tx.anonymousSession.deleteMany({ where: { userId } });
    await tx.teamMember.deleteMany({ where: { userId } });
    if (ownedTeamIds.length > 0) {
      await tx.team.deleteMany({ where: { id: { in: ownedTeamIds } } });
    }
    await tx.user.delete({ where: { id: userId } });
  }, { timeout: 30000 });
}

export async function createArchive(
  userId: string,
  snapshot: ArchiveSnapshot,
  deletedAt = new Date()
): Promise<ArchiveMeta> {
  await ensureSchema();
  const pool = getPool();
  const id = randomUUID();
  const email = String(snapshot.user.email ?? '').toLowerCase();
  const purgeAfter = addMonths(deletedAt, RETENTION_MONTHS);
  const size = Buffer.byteLength(JSON.stringify(snapshot), 'utf8');
  const result = await pool.query(
    `INSERT INTO archived_accounts
      (id, original_user_id, email, snapshot, deleted_at, purge_after, size_bytes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, original_user_id, email, deleted_at, purge_after, restored_at, purge_requested_at, size_bytes`,
    [id, userId, email, JSON.stringify(snapshot), deletedAt, purgeAfter, size]
  );
  return mapMeta(result.rows[0] as ArchiveRow);
}

export async function getArchiveByEmail(
  email: string,
  options: { includeSnapshot?: boolean } = {}
): Promise<{ meta: ArchiveMeta; snapshot?: ArchiveSnapshot } | null> {
  if (!archiveConfigured()) return null;
  await ensureSchema();
  const pool = getPool();
  const columns = options.includeSnapshot
    ? '*'
    : 'id, original_user_id, email, deleted_at, purge_after, restored_at, purge_requested_at, size_bytes';
  const result = await pool.query(
    `SELECT ${columns} FROM archived_accounts
     WHERE email = $1 AND restored_at IS NULL AND purge_after > now()
     ORDER BY deleted_at DESC LIMIT 1`,
    [email.toLowerCase().trim()]
  );
  const row = result.rows[0] as ArchiveRow | undefined;
  if (!row) return null;
  return {
    meta: mapMeta(row),
    ...(options.includeSnapshot
      ? {
          snapshot:
            typeof row.snapshot === 'string'
              ? (JSON.parse(row.snapshot) as ArchiveSnapshot)
              : row.snapshot,
        }
      : {}),
  };
}

export async function getArchiveById(id: string): Promise<{ meta: ArchiveMeta; snapshot: ArchiveSnapshot } | null> {
  if (!archiveConfigured()) return null;
  await ensureSchema();
  const pool = getPool();
  const result = await pool.query('SELECT * FROM archived_accounts WHERE id = $1', [id]);
  const row = result.rows[0] as ArchiveRow | undefined;
  if (!row) return null;
  const snapshot =
    typeof row.snapshot === 'string'
      ? (JSON.parse(row.snapshot) as ArchiveSnapshot)
      : row.snapshot;
  return { meta: mapMeta(row), snapshot };
}

export async function listArchives(options: { q?: string; includeRestored?: boolean; limit?: number } = {}): Promise<{
  archives: ArchiveMeta[];
  total: number;
}> {
  if (!archiveConfigured()) return { archives: [], total: 0 };
  await ensureSchema();
  const pool = getPool();
  const limit = Math.min(100, Math.max(1, options.limit ?? 50));
  const params: unknown[] = [];
  const where: string[] = [];
  if (!options.includeRestored) where.push('restored_at IS NULL');
  if (options.q) {
    params.push(`%${options.q.toLowerCase()}%`);
    where.push(`email ILIKE $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const countRes = await pool.query(`SELECT count(*)::int AS total FROM archived_accounts ${whereSql}`, params);
  const listRes = await pool.query(
    `SELECT id, original_user_id, email, deleted_at, purge_after, restored_at, purge_requested_at, size_bytes
     FROM archived_accounts ${whereSql}
     ORDER BY deleted_at DESC LIMIT ${limit}`,
    params
  );
  return {
    archives: (listRes.rows as ArchiveRow[]).map(mapMeta),
    total: Number(countRes.rows[0]?.total ?? 0),
  };
}

export async function purgeArchive(id: string): Promise<boolean> {
  if (!archiveConfigured()) return false;
  await ensureSchema();
  const pool = getPool();
  const result = await pool.query('DELETE FROM archived_accounts WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function purgeExpiredArchives(): Promise<number> {
  if (!archiveConfigured()) return 0;
  await ensureSchema();
  const pool = getPool();
  const result = await pool.query(
    'DELETE FROM archived_accounts WHERE purge_after < now() AND restored_at IS NULL'
  );
  return result.rowCount ?? 0;
}

function date(value: unknown): Date | null {
  if (!value) return null;
  return value instanceof Date ? value : new Date(String(value));
}

function reviveUser(raw: Record<string, unknown>) {
  return {
    id: String(raw.id),
    email: String(raw.email),
    passwordHash: (raw.passwordHash as string | null) ?? null,
    name: (raw.name as string | null) ?? null,
    avatarUrl: (raw.avatarUrl as string | null) ?? null,
    tier: 'FREE' as const,
    hourlyRate: (raw.hourlyRate as number | null) ?? null,
    emailVerified: Boolean(raw.emailVerified),
    notifications: (raw.notifications ?? undefined) as object | undefined,
    stripeCustomerId: (raw.stripeCustomerId as string | null) ?? null,
    subscriptionStatus: 'CANCELED' as const,
    suspendedAt: null,
    pendingArchiveAction: null,
    pendingArchiveId: null,
    createdAt: date(raw.createdAt) ?? new Date(),
    updatedAt: new Date(),
  };
}

function reviveTimestamps<T extends Record<string, unknown>>(raw: T, keys: string[]): T {
  const copy: Record<string, unknown> = { ...raw };
  for (const key of keys) {
    if (copy[key] !== undefined) copy[key] = date(copy[key]);
  }
  return copy as T;
}

export async function restoreArchive(
  archiveId: string
): Promise<{ id: string; email: string; name: string | null; avatarUrl: string | null; tier: string }> {
  if (!archiveConfigured()) throw new Error('Arquivo de contas não configurado');
  const archive = await getArchiveById(archiveId);
  if (!archive) throw new Error('Conta arquivada não encontrada');
  if (archive.meta.restoredAt) throw new Error('Conta já restaurada');
  if (new Date(archive.meta.purgeAfter).getTime() < Date.now()) {
    throw new Error('Prazo de recuperação expirou');
  }
  const snapshot = archive.snapshot;
  const email = String(snapshot.user.email ?? '').toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new Error('Já existe uma conta ativa com este email');

  const userId = String(snapshot.user.id);
  const ownedTeamIds = new Set(snapshot.teams.map((team) => String(team.id)));

  await prisma.$transaction(async (tx) => {
    await tx.user.create({ data: reviveUser(snapshot.user) });

    for (const team of snapshot.teams) {
      const t = reviveTimestamps(team, ['createdAt', 'updatedAt']);
      await tx.team.create({
        data: {
          id: String(t.id),
          name: String(t.name),
          ownerId: userId,
          hourlyRate: (t.hourlyRate as number | null) ?? null,
          maxMembers: Number(t.maxMembers ?? 10),
          createdAt: (t.createdAt as Date) ?? new Date(),
          updatedAt: (t.updatedAt as Date) ?? new Date(),
        },
      });
    }

    for (const membership of snapshot.teamMembers) {
      const m = reviveTimestamps(membership, ['joinedAt']);
      const teamId = String(m.teamId);
      // Só restaura filiações em equipas que existam (próprias ou de terceiros).
      if (!ownedTeamIds.has(teamId)) {
        const team = await tx.team.findUnique({ where: { id: teamId }, select: { id: true } });
        if (!team) continue;
      }
      await tx.teamMember.create({
        data: {
          id: String(m.id),
          teamId,
          userId: String(m.userId),
          role: (m.role as 'OWNER' | 'ADMIN' | 'MEMBER') ?? 'MEMBER',
          permissions: (m.permissions ?? undefined) as object | undefined,
          joinedAt: (m.joinedAt as Date) ?? new Date(),
        },
      });
    }

    for (const client of snapshot.clients) {
      const c = reviveTimestamps(client, ['createdAt', 'updatedAt']);
      await tx.client.create({
        data: {
          id: String(c.id),
          name: String(c.name),
          color: (c.color as string | null) ?? '#6366f1',
          hourlyRate: (c.hourlyRate as number | null) ?? null,
          hidden: Boolean(c.hidden),
          userId: (c.userId as string | null) ?? null,
          teamId: (c.teamId as string | null) ?? null,
          createdAt: (c.createdAt as Date) ?? new Date(),
          updatedAt: (c.updatedAt as Date) ?? new Date(),
        },
      });
    }

    for (const project of snapshot.projects) {
      const p = reviveTimestamps(project, ['createdAt', 'updatedAt']);
      await tx.project.create({
        data: {
          id: String(p.id),
          name: String(p.name),
          description: (p.description as string | null) ?? null,
          color: (p.color as string | null) ?? '#6366f1',
          pomodoroConfig: (p.pomodoroConfig ?? {
            work: 25,
            shortBreak: 5,
            longBreak: 15,
            longBreakInterval: 4,
          }) as object,
          hourlyRate: (p.hourlyRate as number | null) ?? null,
          hidden: Boolean(p.hidden),
          clientId: (p.clientId as string | null) ?? null,
          userId: (p.userId as string | null) ?? null,
          teamId: (p.teamId as string | null) ?? null,
          createdAt: (p.createdAt as Date) ?? new Date(),
          updatedAt: (p.updatedAt as Date) ?? new Date(),
        },
      });
    }

    for (const task of snapshot.tasks) {
      const t = reviveTimestamps(task, ['createdAt', 'updatedAt']);
      await tx.task.create({
        data: {
          id: String(t.id),
          name: String(t.name),
          description: (t.description as string | null) ?? null,
          estimatedSeconds: (t.estimatedSeconds as number | null) ?? null,
          accumulatedSeconds: Number(t.accumulatedSeconds ?? 0),
          completed: Boolean(t.completed),
          position: Number(t.position ?? 0),
          hourlyRate: (t.hourlyRate as number | null) ?? null,
          hidden: Boolean(t.hidden),
          projectId: String(t.projectId),
          userId: (t.userId as string | null) ?? null,
          teamId: (t.teamId as string | null) ?? null,
          createdAt: (t.createdAt as Date) ?? new Date(),
          updatedAt: (t.updatedAt as Date) ?? new Date(),
        },
      });
    }

    for (const session of snapshot.timerSessions) {
      const s = reviveTimestamps(session, [
        'startedAt',
        'pausedAt',
        'completedAt',
        'invoiceDate',
        'createdAt',
        'updatedAt',
      ]);
      await tx.timerSession.create({
        data: {
          id: String(s.id),
          type: (s.type as 'POMODORO' | 'STOPWATCH') ?? 'STOPWATCH',
          status: (s.status as 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'DISCARDED') ?? 'COMPLETED',
          durationSeconds: Number(s.durationSeconds ?? 0),
          pomodoroCycle: Number(s.pomodoroCycle ?? 0),
          startedAt: (s.startedAt as Date) ?? new Date(),
          pausedAt: (s.pausedAt as Date | null) ?? null,
          completedAt: (s.completedAt as Date | null) ?? null,
          taskId: (s.taskId as string | null) ?? null,
          invoiced: Boolean(s.invoiced),
          invoiceNumber: (s.invoiceNumber as string | null) ?? null,
          invoiceDate: (s.invoiceDate as Date | null) ?? null,
          hidden: Boolean(s.hidden),
          projectId: (s.projectId as string | null) ?? null,
          userId: (s.userId as string | null) ?? null,
          teamId: (s.teamId as string | null) ?? null,
          createdAt: (s.createdAt as Date) ?? new Date(),
          updatedAt: (s.updatedAt as Date) ?? new Date(),
        },
      });
    }

    for (const template of snapshot.templates) {
      const t = reviveTimestamps(template, ['createdAt', 'updatedAt']);
      await tx.template.create({
        data: {
          id: String(t.id),
          name: String(t.name),
          description: (t.description as string | null) ?? null,
          sourceType: String(t.sourceType ?? 'manual'),
          sourceProjectId: (t.sourceProjectId as string | null) ?? null,
          data: (t.data ?? {}) as object,
          userId: (t.userId as string | null) ?? null,
          teamId: (t.teamId as string | null) ?? null,
          createdAt: (t.createdAt as Date) ?? new Date(),
          updatedAt: (t.updatedAt as Date) ?? new Date(),
        },
      });
    }

    for (const anonymous of snapshot.anonymousSessions) {
      const a = reviveTimestamps(anonymous, ['expiresAt', 'createdAt']);
      // Ignora fingerprint que já esteja em uso.
      const clash = await tx.anonymousSession.findUnique({
        where: { deviceFingerprint: String(a.deviceFingerprint) },
        select: { id: true },
      });
      if (clash) continue;
      await tx.anonymousSession.create({
        data: {
          id: String(a.id),
          deviceFingerprint: String(a.deviceFingerprint),
          data: (a.data ?? {}) as object,
          expiresAt: (a.expiresAt as Date) ?? new Date(),
          userId: (a.userId as string | null) ?? null,
          createdAt: (a.createdAt as Date) ?? new Date(),
        },
      });
    }
  }, { timeout: 30000 });

  const pool = getPool();
  await pool.query('UPDATE archived_accounts SET restored_at = now() WHERE id = $1', [archiveId]);

  return {
    id: userId,
    email,
    name: (snapshot.user.name as string | null) ?? null,
    avatarUrl: (snapshot.user.avatarUrl as string | null) ?? null,
    tier: 'FREE',
  };
}
