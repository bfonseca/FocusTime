/**
 * Permissões por membro de equipa.
 *
 * O proprietário (role OWNER = Administrador) tem sempre todas as permissões.
 * Gestor (ADMIN) e Utilizador (MEMBER) só têm as chaves que o Administrador
 * lhes atribuir; o Gestor pode delegar apenas se tiver `team.delegate` e apenas
 * permissões que ele próprio tem.
 */
export const PERMISSION_KEYS = [
  'clients.view',
  'clients.create',
  'clients.edit',
  'clients.delete',
  'projects.view',
  'projects.create',
  'projects.edit',
  'projects.delete',
  'tasks.view',
  'tasks.create',
  'tasks.edit',
  'tasks.delete',
  'schedule.view',
  'schedule.manage',
  'time.record',
  'reports.view',
  'reports.custom',
  'reports.export',
  'values.view',
  'billing.invoice',
  'billing.hide',
  'templates.manage',
  'templates.use',
  'team.manage',
  'team.delegate',
  'team.roles',
  'audit.view',
] as const;

export type Permission = (typeof PERMISSION_KEYS)[number];

export const PERMISSION_LABELS: Record<Permission, string> = {
  'clients.view': 'Ver clientes',
  'clients.create': 'Criar clientes',
  'clients.edit': 'Editar clientes',
  'clients.delete': 'Eliminar clientes',
  'projects.view': 'Ver projetos',
  'projects.create': 'Criar projetos',
  'projects.edit': 'Editar projetos',
  'projects.delete': 'Eliminar projetos',
  'tasks.view': 'Ver tarefas',
  'tasks.create': 'Criar tarefas',
  'tasks.edit': 'Editar tarefas',
  'tasks.delete': 'Eliminar tarefas',
  'schedule.view': 'Ver agenda da equipa',
  'schedule.manage': 'Gerir agenda da equipa',
  'time.record': 'Registar tempo',
  'reports.view': 'Consultar relatórios',
  'reports.custom': 'Relatórios personalizáveis',
  'reports.export': 'Exportar relatórios',
  'values.view': 'Consultar valores/horas',
  'billing.invoice': 'Faturar registos',
  'billing.hide': 'Esconder registos faturados',
  'templates.manage': 'Gerir modelos',
  'templates.use': 'Usar modelos',
  'team.manage': 'Gerir membros da equipa',
  'team.delegate': 'Delegar permissões',
  'team.roles': 'Alterar papéis',
  'audit.view': 'Consultar logs de auditoria',
};

export type TeamRole = 'OWNER' | 'ADMIN' | 'MEMBER';

export function normalizePermissions(value: unknown): Permission[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set<string>(PERMISSION_KEYS);
  return Array.from(new Set(value.filter((item): item is string => typeof item === 'string' && allowed.has(item)))) as Permission[];
}

/** Permissões efetivas de um membro (Administrador = todas). */
export function effectivePermissions(
  role: TeamRole | string,
  explicit: unknown
): Set<Permission> {
  if (role === 'OWNER') return new Set(PERMISSION_KEYS);
  return new Set(normalizePermissions(explicit));
}

export function hasPermission(
  role: TeamRole | string,
  explicit: unknown,
  permission: Permission
): boolean {
  return effectivePermissions(role, explicit).has(permission);
}

/**
 * Valida uma atribuição de permissões.
 * - O Administrador pode atribuir qualquer permissão.
 * - O Gestor só pode delegar se tiver `team.delegate` e apenas chaves que ele
 *   próprio possui.
 */
export function canAssignPermissions(
  actorRole: TeamRole | string,
  actorExplicit: unknown,
  requested: unknown
): { ok: true; permissions: Permission[] } | { ok: false; reason: string } {
  const permissions = normalizePermissions(requested);
  if (actorRole === 'OWNER') return { ok: true, permissions };

  const actorPermissions = effectivePermissions(actorRole, actorExplicit);
  if (actorRole !== 'ADMIN') {
    return { ok: false, reason: 'Apenas o administrador ou o gestor podem atribuir permissões' };
  }
  if (!actorPermissions.has('team.delegate')) {
    return { ok: false, reason: 'O gestor não tem permissão para delegar' };
  }
  const invalid = permissions.filter((permission) => !actorPermissions.has(permission));
  if (invalid.length > 0) {
    return { ok: false, reason: `Não pode delegar permissões que não tem: ${invalid.join(', ')}` };
  }
  return { ok: true, permissions };
}
