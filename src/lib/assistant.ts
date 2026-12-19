import { SignJWT, jwtVerify } from 'jose';
import { prisma } from '@/lib/prisma';
import { getAccountLimitAccess } from '@/lib/account-access';
import { accessibleTeamIds } from '@/lib/resource-access';
import {
  detectLocale,
  formatKnowledgeContext,
  lookupContentAnswer,
  lookupFaqAnswer,
  normalizeText,
  searchKnowledge,
} from '@/lib/assistant-knowledge';

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantOption {
  label: string;
  value: string;
}

export interface AssistantUiAction {
  label: string;
  href?: string;
  target?: string;
}

export interface AssistantClientAction {
  type: 'start_pomodoro';
  focusMinutes: number;
  breakMinutes: number;
  taskId?: string;
  taskName?: string;
}

export interface PendingProjectAction {
  kind: 'project';
  token: string;
  clientId: string;
  clientName: string;
  templateId: string;
  templateName: string;
  projectName: string;
  summary: string;
}

export interface PendingTasksAction {
  kind: 'tasks';
  token: string;
  projectId: string;
  projectName: string;
  taskNames: string[];
  summary: string;
}

export interface PendingWorkspaceAction {
  kind: 'workspace';
  token: string;
  client: { id?: string | null; name: string; create: boolean };
  projects: Array<{
    name: string;
    templateId?: string | null;
    templateName?: string | null;
    tasks: string[];
  }>;
  summary: string;
}

export type AssistantPendingAction =
  | PendingProjectAction
  | PendingTasksAction
  | PendingWorkspaceAction;

export interface AssistantReply {
  reply: string;
  pendingAction?: AssistantPendingAction;
  options?: AssistantOption[];
  uiActions?: AssistantUiAction[];
  clientActions?: AssistantClientAction[];
}

export interface AssistantChatContext {
  pathname?: string;
}

const ASSISTANT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'your-super-secret-jwt-key-min-32-chars'
);

export function assistantConfig() {
  return {
    baseUrl: (process.env.ASSISTANT_BASE_URL || 'http://assistant:11434').replace(/\/+$/, ''),
    model: process.env.ASSISTANT_MODEL || 'qwen3.5:0.8b',
    timeoutMs: Number(process.env.ASSISTANT_TIMEOUT_MS || 90000),
    maxQueue: Math.max(1, Number(process.env.ASSISTANT_MAX_QUEUE || 8)),
    queueTimeoutMs: Math.max(5000, Number(process.env.ASSISTANT_QUEUE_TIMEOUT_MS || 120000)),
  };
}

export class AssistantBusyError extends Error {
  code = 'ASSISTANT_BUSY';
  constructor(message = 'O assistente está com muitos pedidos neste momento. Tenta novamente em breve.') {
    super(message);
    this.name = 'AssistantBusyError';
  }
}

// Fila local: só uma inferência de cada vez no modelo (o Ollama também está com
// NUM_PARALLEL=1); pedidos em excesso esperam ou recebem 503 sem bloquear.
let modelBusy = false;
const modelWaiters: Array<{
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}> = [];

async function acquireModelSlot(): Promise<void> {
  if (!modelBusy) {
    modelBusy = true;
    return;
  }
  const { maxQueue, queueTimeoutMs } = assistantConfig();
  if (modelWaiters.length >= maxQueue) {
    throw new AssistantBusyError(
      'O assistente está com muitos pedidos em fila. Tenta novamente dentro de alguns instantes.'
    );
  }
  await new Promise<void>((resolve, reject) => {
    const entry = {
      resolve,
      reject,
      timer: setTimeout(() => {
        const index = modelWaiters.indexOf(entry);
        if (index >= 0) modelWaiters.splice(index, 1);
        reject(new AssistantBusyError('O assistente esteve ocupado demasiado tempo. Tenta novamente.'));
      }, queueTimeoutMs),
    };
    modelWaiters.push(entry);
  });
}

function releaseModelSlot() {
  const next = modelWaiters.shift();
  if (next) {
    clearTimeout(next.timer);
    next.resolve();
  } else {
    modelBusy = false;
  }
}

async function loadAssistantContext(userId: string) {
  const [access, clientTeamIds] = await Promise.all([
    getAccountLimitAccess(userId),
    accessibleTeamIds(userId, 'clients.view'),
  ]);

  const [clients, templates, projects] = await Promise.all([
    prisma.client.findMany({
      where: {
        hidden: false,
        OR: [
          { userId },
          ...(clientTeamIds.length > 0 ? [{ teamId: { in: clientTeamIds } }] : []),
        ],
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
      take: 60,
    }),
    access.templatesUnlocked
      ? prisma.template.findMany({
          where: {
            OR: [
              { userId },
              { team: { members: { some: { userId } } } },
            ],
          },
          select: { id: true, name: true },
          orderBy: { name: 'asc' },
          take: 60,
        })
      : Promise.resolve([] as Array<{ id: string; name: string }>),
    prisma.project.findMany({
      where: {
        hidden: false,
        OR: [{ userId }, { team: { members: { some: { userId } } } }],
      },
      select: {
        id: true,
        name: true,
        clientId: true,
        client: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
      take: 60,
    }),
  ]);

  const safeProjects = projects
    .filter(
      (project) =>
        !access.blockedProjects.has(project.id) &&
        !(project.clientId && access.blockedClients.has(project.clientId))
    )
    .map((project) => ({
      id: project.id,
      name: project.name,
      clientId: project.clientId,
      clientName: project.client?.name ?? null,
    }));

  return {
    access,
    clients: clients.filter((client) => !access.blockedClients.has(client.id)),
    templates,
    projects: safeProjects,
  };
}

const APP_MAP = `Mapa da app (rotas):
- Foco / cronómetro / pomodoro: /
- Tarefas: /tasks
- Projetos: /projects
- Clientes: /clients
- Modelos de projeto: /templates
- Agenda / planificação: /agenda
- Relatórios: /reports
- Faturação: /invoicing
- Equipas: /teams
- Conta / chaves de API: /account
- Suporte / FAQ: /support
- Preços e planos: /pricing`;

function buildSystemPrompt(
  context: Awaited<ReturnType<typeof loadAssistantContext>>,
  knowledgeContext: string,
  pathname: string
) {
  const clientLines =
    context.clients.length > 0
      ? context.clients.map((client) => client.name).join(' | ')
      : '(sem clientes)';
  const templateLines =
    context.templates.length > 0
      ? context.templates.map((template) => template.name).join(' | ')
      : context.access.templatesUnlocked
        ? '(sem modelos)'
        : '(o plano atual não inclui modelos de projetos)';
  const projectLines =
    context.projects.length > 0
      ? context.projects
          .map((project) =>
            project.clientName ? `${project.name} [cliente: ${project.clientName}]` : project.name
          )
          .join(' | ')
      : '(sem projetos)';

  return `És o assistente do focustime. Responde no idioma do utilizador, de forma breve e clara.
Página atual: ${pathname || '(desconhecida)'}.
Tens acesso à base de conhecimento do focustime (FAQ, páginas de ajuda e blog) no bloco CONTEXTO. Usa-a para responder a perguntas sobre a app: funcionalidades, planos, privacidade, instalação, tarefas, relatórios, etc. Quando o contexto tiver uma resposta da FAQ, segue-a sem a contradizer. Responde apenas com informação que conste no CONTEXTO; não inventes planos, preços nem funcionalidades que não estejam lá. Quando usares o contexto, indica a fonte entre parênteses (ex.: "FAQ — /support").
Nunca respondas "não posso ajudar" a perguntas sobre o focustime. Se a resposta não estiver no contexto, diz que não encontraste essa informação e sugere /support.

${APP_MAP}

Ações que podes preparar (só são executadas depois de confirmação na interface; nunca digas que criaste antes de confirmar):
- Criar projeto a partir de um modelo: ferramenta propose_project_from_template. Precisas de cliente, nome do projeto e modelo. Se faltar algum, pergunta só o que falta. Mesmo que exista uma só opção, pergunta qual quer usar; nunca assumas. Usa exatamente os nomes das listas. Se o pedido já tiver os três dados, chama já a ferramenta.
- Criar tarefa(s) num projeto existente: ferramenta propose_create_task. Precisas do projeto e do nome da tarefa (ou das tarefas); nunca peças cliente nem modelo para criar tarefas. Se o projeto não for indicado, podes listar os projetos disponíveis abaixo.
- Criar projeto novo com tarefas ou criar cliente + projetos (com ou sem modelo): pergunta o cliente primeiro; a interface mostra opções selecionáveis. Só depois de o utilizador escolher o cliente é que avanças. Usa apenas os nomes das listas; nunca inventes projetos nem clientes.
- Se o utilizador pedir para listar projetos, usa apenas a lista de Projetos disponíveis; nunca inventes nem mostres páginas do menu como se fossem projetos.

Projetos disponíveis: ${projectLines}
Clientes disponíveis: ${clientLines}
Modelos disponíveis: ${templateLines}

CONTEXTO (base de conhecimento — FAQ, páginas e blog):
${knowledgeContext}`;
}

const PROPOSE_PROJECT_TOOL = {
  type: 'function',
  function: {
    name: 'propose_project_from_template',
    description:
      'Prepara uma proposta de projeto a partir de um modelo. Chamar apenas quando cliente, nome do projeto e modelo forem conhecidos.',
    parameters: {
      type: 'object',
      properties: {
        client: { type: 'string', description: 'Nome exato do cliente da lista.' },
        template: { type: 'string', description: 'Nome exato do modelo da lista.' },
        projectName: { type: 'string', description: 'Nome do novo projeto.' },
      },
      required: ['client', 'template', 'projectName'],
    },
  },
};

const PROPOSE_TASK_TOOL = {
  type: 'function',
  function: {
    name: 'propose_create_task',
    description:
      'Prepara a criação de uma tarefa num projeto existente. Chamar apenas quando o projeto e o nome da tarefa forem conhecidos. Não pedir cliente nem modelo.',
    parameters: {
      type: 'object',
      properties: {
        project: { type: 'string', description: 'Nome exato do projeto da lista.' },
        taskName: { type: 'string', description: 'Nome da nova tarefa.' },
      },
      required: ['project', 'taskName'],
    },
  },
};

function cleanCapturedName(value: string): string {
  return value
    .replace(/[*"“”']/g, '')
    .replace(/\s+(?:no|na|para o|para a|do|da)\s+projeto\b.*$/i, '')
    .replace(/\s+(?:para|do|da|com|no|na)\s+.*$/i, '')
    .replace(/[.?!;:]+$/g, '')
    .trim()
    .slice(0, 200);
}

function cleanEntityName(value: string, maxLength = 120): string {
  return value
    .replace(/^[\s\-–—•*]+/, '')
    .replace(/[*"“”'`]/g, '')
    .replace(
      /^(?:o\s+|a\s+|os\s+|as\s+)?(?:nov[oa]s?\s+)?(?:cliente|projeto|projetos|tarefa|tarefas|modelo)\s*(?:chamad[oa]s?|com\s+nome|nome)?\s*(?:é|:|=|-)?\s*/i,
      ''
    )
    .replace(/[.?!;:]+$/g, '')
    .trim()
    .slice(0, maxLength);
}

function stripTaskClauses(value: string): string {
  return value
    .replace(/\s+(?:dentro do|dentro de|no|na|para o|para a|do|da)\s+projeto\b.*$/i, '')
    .replace(/\s+(?:para o|para a|do|da|no|na)\s+cliente\b.*$/i, '')
    .replace(/\s+(?:usando|com|sem)\s+(?:o\s+)?(?:modelo|template)\b.*$/i, '')
    .replace(/\s+["“']?cliente\s*:.*$/i, '');
}

function splitNameList(value: string): string[] {
  return value
    .split(/\n|;|,|\s+e\s+|\s+&\s+|\s*\/\s*/i)
    .map((item) =>
      item
        .replace(/^[\s\-–—•*]+/, '')
        .replace(/^\d+[.)]\s*/, '')
        .replace(/[*"“”'`]/g, '')
        .replace(/[.?!;:]+$/g, '')
        .trim()
    )
    .filter(Boolean)
    .slice(0, 30);
}

function cleanTaskNames(rawNames: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawNames) {
    const name = cleanEntityName(stripTaskClauses(raw), 200);
    if (!name) continue;
    const norm = normalizeText(name);
    if (
      !norm ||
      /^(?:nenhuma|nenhum|nada|sem tarefas?|tarefa|tarefas|nova tarefa|novas tarefas)$/.test(norm)
    ) {
      continue;
    }
    if (seen.has(norm)) continue;
    seen.add(norm);
    result.push(name);
    if (result.length >= 30) break;
  }
  return result;
}

function findKnownByMention<T extends { name: string }>(text: string, items: T[]): T | null {
  const normalizedText = normalizeText(text);
  let best: T | null = null;
  let bestIndex = -1;
  for (const item of items) {
    const nameNorm = normalizeText(item.name);
    if (!nameNorm) continue;
    const index = normalizedText.lastIndexOf(nameNorm);
    if (index > bestIndex) {
      bestIndex = index;
      best = item;
    }
  }
  return bestIndex >= 0 ? best : null;
}

function extractExplicitProjectRequest(
  text: string,
  clients: Array<{ id: string; name: string }>,
  templates: Array<{ id: string; name: string }>
) {
  const client = findKnownByMention(text, clients);
  const template = findKnownByMention(text, templates);
  if (!client || !template) return null;

  const patterns = [
    /\bnome(?!\s+(?:do|da)\s+(?:cliente|modelo))(?:\s+(?:do\s+projeto|para\s+o\s+projeto))?\s*(?:[:=]|é|chamado)?\s*["“']?([^,;.\n]+)/i,
    /\bchamado\s+["“']?([^,;.\n]+)/i,
    /\bprojeto\s+(?:com\s+)?nome\s+["“']?([^,;.\n]+)/i,
  ];
  let projectName = '';
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match?.[1]) continue;
    const candidate = cleanCapturedName(match[1]);
    if (candidate) {
      projectName = candidate;
      break;
    }
  }
  if (!projectName) return null;
  return { client, template, projectName };
}

function parseToolArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object') return raw as Record<string, unknown>;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return {};
}

async function fetchOllamaChat(
  messages: Array<{ role: string; content: string }>
): Promise<{
  message?: {
    content?: string;
    tool_calls?: Array<{ function?: { name?: string; arguments?: unknown } }>;
  };
}> {
  const config = assistantConfig();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetch(`${config.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        stream: false,
        think: false,
        keep_alive: '10m',
        options: { num_ctx: 6144, temperature: 0.2, num_predict: 600 },
        messages,
        tools: [PROPOSE_PROJECT_TOOL, PROPOSE_TASK_TOOL],
      }),
    });
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`Ollama ${response.status}: ${text.slice(0, 200)}`);
    }
    const data = await response.json();
    return data ?? {};
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOllamaChatQueued(messages: Array<{ role: string; content: string }>) {
  await acquireModelSlot();
  try {
    return await fetchOllamaChat(messages);
  } finally {
    releaseModelSlot();
  }
}

async function signPendingProjectAction(payload: {
  userId: string;
  clientId: string;
  clientName: string;
  templateId: string;
  templateName: string;
  projectName: string;
}) {
  return new SignJWT({ kind: 'assistant_project', ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(ASSISTANT_SECRET);
}

async function signPendingTasksAction(payload: {
  userId: string;
  projectId: string;
  projectName: string;
  taskNames: string[];
}) {
  return new SignJWT({ kind: 'assistant_tasks', ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(ASSISTANT_SECRET);
}

async function signPendingWorkspaceAction(payload: {
  userId: string;
  client: { id?: string | null; name: string; create: boolean };
  projects: Array<{
    name: string;
    templateId?: string | null;
    templateName?: string | null;
    tasks: string[];
  }>;
}) {
  return new SignJWT({ kind: 'assistant_workspace', ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(ASSISTANT_SECRET);
}

export type PendingVerifiedAction =
  | {
      kind: 'project';
      clientId: string;
      clientName: string;
      templateId: string;
      templateName: string;
      projectName: string;
    }
  | {
      kind: 'tasks';
      projectId: string;
      projectName: string;
      taskNames: string[];
    }
  | {
      kind: 'workspace';
      client: { id?: string | null; name: string; create: boolean };
      projects: Array<{
        name: string;
        templateId?: string | null;
        templateName?: string | null;
        tasks: string[];
      }>;
    };

export async function verifyPendingAction(
  token: string,
  userId: string
): Promise<PendingVerifiedAction | null> {
  try {
    const { payload } = await jwtVerify(token, ASSISTANT_SECRET);
    if (payload.userId !== userId) return null;
    if (payload.kind === 'assistant_project') {
      return {
        kind: 'project',
        clientId: String(payload.clientId || ''),
        clientName: String(payload.clientName || ''),
        templateId: String(payload.templateId || ''),
        templateName: String(payload.templateName || ''),
        projectName: String(payload.projectName || ''),
      };
    }
    if (payload.kind === 'assistant_task' || payload.kind === 'assistant_tasks') {
      const names = Array.isArray(payload.taskNames)
        ? payload.taskNames.map((name) => String(name))
        : [String(payload.taskName || '')];
      const taskNames = cleanTaskNames(names);
      if (taskNames.length === 0) return null;
      return {
        kind: 'tasks',
        projectId: String(payload.projectId || ''),
        projectName: String(payload.projectName || ''),
        taskNames,
      };
    }
    if (payload.kind === 'assistant_workspace') {
      const rawClient = payload.client as
        | { id?: unknown; name?: unknown; create?: unknown }
        | undefined;
      const clientName = String(rawClient?.name || '').trim();
      if (!clientName) return null;
      const rawProjects = Array.isArray(payload.projects) ? payload.projects : [];
      const projects = rawProjects
        .map((raw) => {
          const project = raw as Record<string, unknown>;
          const name = String(project.name || '').trim();
          if (!name) return null;
          const tasks = cleanTaskNames(
            Array.isArray(project.tasks) ? project.tasks.map((task) => String(task)) : []
          );
          return {
            name,
            templateId: project.templateId ? String(project.templateId) : null,
            templateName: project.templateName ? String(project.templateName) : null,
            tasks,
          };
        })
        .filter(
          (
            project
          ): project is {
            name: string;
            templateId: string | null;
            templateName: string | null;
            tasks: string[];
          } => Boolean(project)
        );
      return {
        kind: 'workspace',
        client: {
          id: rawClient?.id ? String(rawClient.id) : null,
          name: clientName,
          create: Boolean(rawClient?.create),
        },
        projects,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function clientOptions(context: Awaited<ReturnType<typeof loadAssistantContext>>): AssistantOption[] {
  return context.clients.map((client) => ({
    label: client.name,
    value: `Cliente: ${client.name}`,
  }));
}

function projectOptions(
  context: Awaited<ReturnType<typeof loadAssistantContext>>
): AssistantOption[] {
  return context.projects.map((project) => ({
    label: project.clientName ? `${project.name} · ${project.clientName}` : project.name,
    value: `Projeto: ${project.name}`,
  }));
}

function templateOptions(
  context: Awaited<ReturnType<typeof loadAssistantContext>>
): AssistantOption[] {
  return context.templates.map((template) => ({
    label: template.name,
    value: `Modelo: ${template.name}`,
  }));
}

function isCreateTaskIntent(text: string): boolean {
  const normalized = normalizeText(text);
  if (!/\b(tarefa|tarefas|task|tasks)\b/.test(normalized)) return false;
  if (/^(como|onde|qual|quais|o que|que|how|where|what|when|why)\b/.test(normalized)) return false;
  if (/\b(como|how)\b.*\b(criar|crio|adicionar|adiciono|create|add)\b/.test(normalized)) return false;
  return /\b(cria|criar|cria-me|adiciona|adicionar|nova|novo|quero|preciso|create|add)\b/.test(normalized);
}

function isListProjectsIntent(text: string): boolean {
  const normalized = normalizeText(text);
  const wantsList =
    /\b(mostra|mostrar|mostra-me|lista|listar|list|quais|ver|selecionar|selecciona|escolher|escolhe|show)\b/.test(
      normalized
    ) && /\b(projetos?|projects?)\b/.test(normalized);
  if (wantsList) return true;
  return /\b(nao sei|nao conheco|nao lembro|dont know|don t know)\b.*\b(projeto|project)\b/.test(
    normalized
  );
}

function isWorkspaceIntent(text: string): boolean {
  const normalized = normalizeText(text);
  if (!normalized) return false;
  if (/^(como|onde|qual|quais|o que|que|how|where|what|when|why)\b/.test(normalized)) return false;
  if (/\b(como|how)\b.*\b(criar|crio|adicionar|adiciono)\b/.test(normalized)) return false;
  const hasProject = /\bprojetos?\b|\bprojects?\b/.test(normalized);
  const pluralProject = /\bprojetos\b|\bprojects\b/.test(normalized);
  const hasTask = /\btarefas?\b|\btasks?\b/.test(normalized);
  const createClient =
    /\b(?:criar|cria|adicionar|adiciona|novo|nova)\s+(?:um\s+|uma\s+)?(?:cliente|clientes)\b|\bcliente\s+novo\b/.test(
      normalized
    );
  if (createClient) return true;
  if (!hasProject) return false;

  const newProject =
    /\b(?:projeto|projetos)\s+novos?\b|\bnovos?\s+(?:projeto|projetos)\b|\bcriar\s+(?:um\s+)?projeto\b|\bcria\s+(?:um\s+)?projeto\b|\bprojetos?\s+(?:chamad|com nome|nome)\b/.test(
      normalized
    );
  const hasTemplate =
    /\b(?:a partir d[eo]|usando|com|sem)\s+(?:o\s+)?(?:modelo|template)\b/.test(normalized) ||
    /\bmodelos?\b|\btemplates?\b/.test(normalized);
  if (newProject && hasTemplate && !hasTask && !pluralProject) {
    return false;
  }
  return newProject && (hasTask || /\bcliente\b|\bclientes\b/.test(normalized) || pluralProject);
}

function isNavigationQuestion(text: string): boolean {
  const normalized = normalizeText(text);
  return (
    /\b(onde|where)\b/.test(normalized) ||
    /\b(como|how)\b.*\b(ver|vejo|aceder|acedo|consultar|consulto|encontrar|encontro|abrir|abro|access|see|find|open)\b/.test(
      normalized
    )
  );
}

const NAV_TARGETS: Array<{
  pattern: RegExp;
  label: string;
  path: string;
  note?: string;
  target?: string;
  targetLabel?: string;
}> = [
  { pattern: /\b(relatorios?|reports?)\b/, label: 'Relatórios', path: '/reports', note: 'Se o teu plano não incluir relatórios, a página mostra as opções de upgrade em /pricing.' },
  { pattern: /\b(faturacao|invoic(?:es?|ing)?)\b/, label: 'Faturação', path: '/invoicing' },
  { pattern: /\b(agenda|planificacao|calendario|calendar)\b/, label: 'Agenda', path: '/agenda', target: 'new-block', targetLabel: 'Novo bloco' },
  { pattern: /\b(tarefas?|tasks?)\b/, label: 'Tarefas', path: '/tasks', target: 'new-task', targetLabel: 'Nova tarefa' },
  { pattern: /\b(projetos?|projects?)\b/, label: 'Projetos', path: '/projects', target: 'new-project', targetLabel: 'Novo projeto' },
  { pattern: /\b(clientes?|clients?)\b/, label: 'Clientes', path: '/clients', target: 'new-client', targetLabel: 'Novo cliente' },
  { pattern: /\b(modelos?|templates?)\b/, label: 'Modelos de projeto', path: '/templates', target: 'new-template', targetLabel: 'Novo modelo' },
  { pattern: /\b(equipas?|teams?)\b/, label: 'Equipas', path: '/teams' },
  { pattern: /\b(conta|account|perfil)\b/, label: 'Conta', path: '/account' },
  { pattern: /\b(suporte|support|faq|ajuda|help)\b/, label: 'Suporte e FAQ', path: '/support', target: 'support-faq', targetLabel: 'FAQ' },
  { pattern: /\b(precos?|planos?|pricing|plans?)\b/, label: 'Preços e planos', path: '/pricing' },
];

function directNavigationAnswer(
  text: string
): { reply: string; uiActions?: AssistantUiAction[] } | null {
  if (!isNavigationQuestion(text)) return null;
  const normalized = normalizeText(text);
  const matches = NAV_TARGETS.filter((target) => target.pattern.test(normalized));
  if (matches.length === 0) return null;
  const unique = matches.filter(
    (target, index) => matches.findIndex((item) => item.path === target.path) === index
  );
  const uiActions: AssistantUiAction[] = unique.map((target) => ({
    label: target.target ? `Abrir ${target.label} e destacar “${target.targetLabel}”` : `Abrir ${target.label}`,
    href: target.path,
    ...(target.target ? { target: target.target } : {}),
  }));
  if (unique.length === 1) {
    const target = unique[0];
    const note = target.note ? ` ${target.note}` : '';
    return {
      reply: `${target.label} fica em ${target.path} (no menu ${target.label}).${note}`,
      uiActions,
    };
  }
  const list = unique.map((target) => `${target.label}: ${target.path}`).join('\n');
  return { reply: `Podes encontrar estas áreas nestes endereços:\n${list}`, uiActions };
}

function listProjectsReply(
  context: Awaited<ReturnType<typeof loadAssistantContext>>,
  options: { taskNames?: string[] } = {}
): { reply: string; options?: AssistantOption[] } {
  if (context.projects.length === 0) {
    return {
      reply:
        'Ainda não tens projetos disponíveis na tua conta. Cria um projeto em /projects e depois podes pedir-me para adicionar tarefas.',
    };
  }
  const lines = context.projects
    .map((project) => `• ${project.name}${project.clientName ? ` (cliente: ${project.clientName})` : ''}`)
    .join('\n');
  if (options.taskNames && options.taskNames.length > 0) {
    const taskLabel =
      options.taskNames.length === 1
        ? `a tarefa “${options.taskNames[0]}”`
        : `as tarefas ${options.taskNames.map((name) => `“${name}”`).join(', ')}`;
    return {
      reply: `Projetos disponíveis:\n${lines}\n\nQual queres usar para ${taskLabel}?`,
      options: projectOptions(context),
    };
  }
  return {
    reply: `Projetos disponíveis:\n${lines}\n\nQual queres usar? Indica o projeto e o nome da(s) tarefa(s) (ex.: “Projeto X — Revisão”).`,
    options: projectOptions(context),
  };
}

function isAssistantAskingTasks(text: string): boolean {
  const normalized = normalizeText(text);
  return /\b(quais sao (?:os nomes das )?tarefas|quais tarefas|nome da tarefa|nome das tarefas)\b/.test(
    normalized
  );
}

function isAssistantAskingProject(text: string): boolean {
  const normalized = normalizeText(text);
  return /\b(qual e o nome do projeto|qual o nome do projeto|nome do projeto|quais sao os projetos)\b/.test(
    normalized
  );
}

function isAssistantAskingClient(text: string): boolean {
  const normalized = normalizeText(text);
  return /\b(qual e o cliente|qual o cliente|cliente do projeto|qual e o nome do cliente|qual e o cliente novo)\b/.test(
    normalized
  );
}

function isAssistantAskingTemplate(text: string): boolean {
  const normalized = normalizeText(text);
  return /\b(qual e o modelo a usar|qual modelo a usar|modelo a usar|qual e o modelo)\b/.test(normalized);
}

function extractTaskNamesFromTexts(
  texts: string[],
  lastAssistant: string,
  projects: Array<{ name: string }>
): string[] {
  const patterns = [
    /\bnome\s+(?:das?\s+)?tarefas?\s*(?:[:=]|é|chamad[ao]s?)?\s*["“']?([^,;.\n]+)/i,
    /\btarefas?\b[^:\n]{0,100}:\s*([^\n]+)/i,
    /\btarefas?\s+(?:chamadas?|com\s+nome|nome)\s*[:=]?\s*["“']?([^\n]+)/i,
    /\btarefas?\s*[:=]\s*["“']?([^\n]+)/i,
    /\btarefas?\s+(?!(?:novas?|novos?|para|no|na|do|da|em|com|dentro|usando|sem)\b)["“']?([^\n]+)/i,
    /\bchamad[ao]s?\s+["“']?([^,;.\n]+)/i,
  ];
  for (let index = texts.length - 1; index >= 0; index -= 1) {
    const text = texts[index];
    if (
      /^\s*(?:cria|criar|adicionar|adiciona|quero|preciso)\s+(?:uma\s+|um\s+)?(?:nova\s+|novo\s+)?tarefas?\s*$/i.test(
        text.trim()
      )
    ) {
      continue;
    }
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (!match?.[1]) continue;
      const captured = match[1];
      const cleanedSegment = cleanEntityName(stripTaskClauses(captured));
      if (!cleanedSegment) continue;
      if (/^(?:para|no|na|do|da|de|com|que|uma|um)\b/i.test(cleanedSegment)) continue;
      const names = cleanTaskNames(splitNameList(cleanedSegment));
      if (names.length > 0) return names;
    }
    const quoted = [...text.matchAll(/["“']([^"”']{2,160})["”']/g)].map((m) => m[1]);
    if (quoted.length > 0 && /\btarefas?\b/i.test(text)) {
      const names = cleanTaskNames(quoted);
      if (names.length > 0) return names;
    }
  }

  if (isAssistantAskingTasks(lastAssistant) && texts.length > 0) {
    const latest = texts[texts.length - 1];
    if (latest.length <= 300 && !latest.includes('?')) {
      let candidate = latest
        .replace(/^(?:as\s+|a\s+)?tarefas?\s*(?:são|é|:|-)?\s*/i, '')
        .replace(/^["“']|["”']$/g, '')
        .trim();
      for (const project of projects) {
        candidate = candidate.replace(
          new RegExp(project.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
          ' '
        );
      }
      candidate = candidate.replace(/^(?:o\s+)?projeto\s*[:\-—]?\s*/i, '').replace(/\s+/g, ' ').trim();
      const names = cleanTaskNames(splitNameList(candidate));
      if (names.length > 0) return names;
    }
  }
  return [];
}

function extractProjectNamesFromTexts(texts: string[], lastAssistant: string): string[] {
  const cleanProjectCapture = (value: string) =>
    value
      .replace(/\s+(?:para|do|da|no|na|com)\s+(?:o\s+|a\s+|os\s+|as\s+)?(?:cliente|projetos?|tarefas?|modelos?)\b.*$/i, '')
      .replace(/\s+(?:usando|com|sem)\s+(?:o\s+)?(?:modelo|template)\b.*$/i, '')
      .replace(/\s+["“']?cliente\s*:.*$/i, '')
      .replace(/[.?!;:]+$/g, '')
      .trim();

  const patterns: Array<{ re: RegExp; plural?: boolean }> = [
    { re: /\bprojetos?\s+(?:novos?\s+)?(?:chamados?|com\s+nome|nome)\s*[:=]?\s*["“']?([^.;\n]+)/i },
    { re: /\bprojetos?\s*[:=]\s*["“']?([^.;\n]+)/i, plural: true },
    { re: /\bprojetos?\s+["“']([^"”']+)["”']/i, plural: true },
    { re: /\bcriar?\s+(?:o\s+)?projeto\s+(?!novos?\b|a partir\b|com\b|sem\b|para\b|no\b|do\b|da\b|usando\b)([^,;.\n]+)/i },
    { re: /\bprojetos?\s+(?!(?:novos?|existente|existentes|atuais?|a partir|com|sem|para|do|da|no|na|usando|dentro|que|de|em)\b)["“']?([^.;\n]+)/i },
  ];

  for (let index = texts.length - 1; index >= 0; index -= 1) {
    const text = texts[index];
    for (const pattern of patterns) {
      const match = text.match(pattern.re);
      if (!match?.[1]) continue;
      const cleaned = cleanProjectCapture(match[1]);
      if (!cleaned) continue;
      const split =
        pattern.plural ||
        /\bprojetos\b/i.test(text) ||
        /[,;]/.test(cleaned) ||
        /\s+e\s+/i.test(cleaned);
      const names = (split ? splitNameList(cleaned) : [cleanEntityName(cleaned)])
        .map((name) => cleanEntityName(name, 200))
        .filter(
          (name) =>
            name &&
            !/^(?:novos?|nova|projeto|projetos|existente|existentes|chamad[ao]|sem modelo|usando modelo)\b/i.test(
              normalizeText(name)
            )
        );
      if (names.length > 0) return names;
    }
  }

  if (isAssistantAskingProject(lastAssistant) && texts.length > 0) {
    const latest = texts[texts.length - 1].trim();
    if (
      latest &&
      latest.length <= 220 &&
      !latest.includes('?') &&
      !/^(?:cliente|modelo|tarefa)\s*:/i.test(latest)
    ) {
      const raw = latest
        .replace(/^(?:o\s+)?(?:nome\s+do(?:s)?\s+)?projetos?\s*(?:é|são|:|-)?\s*/i, '')
        .trim();
      const cleaned = cleanProjectCapture(raw);
      if (cleaned) {
        const names = splitNameList(cleaned)
          .map((name) => cleanEntityName(name, 200))
          .filter(Boolean);
        if (names.length > 0) return names;
      }
    }
  }
  return [];
}

interface ClientDraft {
  id?: string | null;
  name: string;
  create: boolean;
}

function cleanClientName(value: string): string {
  return cleanEntityName(
    value
      .replace(/\s+(?:com|e)\s+(?:os\s+)?projetos?\b.*$/i, '')
      .replace(/\s+(?:com|e)\s+(?:os\s+)?projeto\b.*$/i, '')
      .replace(/\s+(?:usando|com|sem)\s+(?:o\s+)?(?:modelo|template)\b.*$/i, '')
      .replace(/\s+para\s+(?:o\s+)?projeto\b.*$/i, '')
      .replace(/\s+(?:novo|nova)\s+projeto\b.*$/i, ''),
    120
  );
}

function parseClientFromText(
  text: string,
  context: Awaited<ReturnType<typeof loadAssistantContext>>,
  wantsCreateClient: boolean,
  allowUnknownAsNew: boolean
): { draft?: ClientDraft; unknownName?: string } {
  const colon = text.match(/\bcliente\s*:\s*([^\n]+)/i);
  let candidate = '';
  if (colon?.[1]) {
    candidate = cleanClientName(colon[1]);
  }
  if (!candidate) {
    const patterns = [
      /\bcliente\s+(?:novo\s+)?(?:chamad[oa]|com\s+nome|nome)\s*[:=]?\s*["“']?([^,;.\n]+)/i,
      /\b(?:criar|cria|adicionar|adiciona|novo|nova)\s+(?:um\s+|uma\s+)?(?:cliente|clientes)\s+(?:novo\s+|nova\s+)?(?:chamad[oa]|com\s+nome|nome)?\s*["“']?([^,;.\n]+)/i,
      /\bcliente\s*[:=]\s*["“']?([^,;.\n]+)/i,
    ];
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (!match?.[1]) continue;
      const cleaned = cleanClientName(match[1]);
      if (cleaned) {
        candidate = cleaned;
        break;
      }
    }
  }
  if (candidate) {
    const existing = context.clients.find(
      (client) => normalizeText(client.name) === normalizeText(candidate)
    );
    if (existing) return { draft: { id: existing.id, name: existing.name, create: false } };
    if (wantsCreateClient || allowUnknownAsNew) {
      return { draft: { id: null, name: candidate, create: true } };
    }
    return { unknownName: candidate };
  }
  const known = findKnownByMention(text, context.clients);
  if (known) return { draft: { id: known.id, name: known.name, create: false } };
  return {};
}

function extractWorkspaceDraft(
  messages: AssistantMessage[],
  context: Awaited<ReturnType<typeof loadAssistantContext>>
) {
  const userMessages = messages.filter((message) => message.role === 'user').slice(-12);
  const allUserTexts = userMessages.map((message) => message.content);
  const combined = allUserTexts.join('\n');
  const normalizedCombined = normalizeText(combined);
  const wantsCreateClient =
    /\b(?:criar|cria|adicionar|adiciona|novo|nova)\s+(?:um\s+|uma\s+)?(?:cliente|clientes)\b|\bcliente\s+novo\b/.test(
      normalizedCombined
    );
  const wantsTasks = /\btarefas?\b|\btasks?\b/.test(normalizedCombined);
  const mentionsProjects = /\bprojetos?\b|\bprojects?\b/.test(normalizedCombined);

  let clientDraft: ClientDraft | undefined;
  let clientUnknownName: string | undefined;
  let projectNames: string[] = [];
  let taskNames: string[] = [];
  let template: { id: string; name: string } | null | undefined;
  let templateMissing = false;

  let lastAssistant = '';
  for (const message of messages) {
    if (message.role === 'assistant') {
      lastAssistant = message.content;
      continue;
    }
    const askingClient = isAssistantAskingClient(lastAssistant);
    const askingProject = isAssistantAskingProject(lastAssistant);
    const askingTasks = isAssistantAskingTasks(lastAssistant);
    const askingTemplate = isAssistantAskingTemplate(lastAssistant);

    if (askingClient && message.content.trim()) {
      const parsed = parseClientFromText(
        message.content,
        context,
        wantsCreateClient,
        wantsCreateClient || context.clients.length === 0
      );
      if (parsed.draft) clientDraft = parsed.draft;
      else if (parsed.unknownName) clientUnknownName = parsed.unknownName;
    } else {
      const parsed = parseClientFromText(message.content, context, wantsCreateClient, false);
      if (parsed.draft) clientDraft = parsed.draft;
      else if (parsed.unknownName) clientUnknownName = parsed.unknownName;
    }

    if (askingProject && message.content.trim()) {
      const raw = message.content
        .replace(/^(?:o\s+)?(?:nome\s+do(?:s)?\s+)?projetos?\s*(?:é|são|:|:|-)?\s*/i, '')
        .replace(/^(?:os\s+)?projetos?\s*:\s*/i, '')
        .trim();
      const names = splitNameList(raw)
        .map((name) => cleanEntityName(name, 200))
        .filter(Boolean);
      if (names.length > 0) projectNames = names;
    } else {
      const explicit = extractProjectNamesFromTexts([message.content], '');
      if (explicit.length > 0) projectNames = explicit;
    }

    if (askingTasks && message.content.trim()) {
      const names = cleanTaskNames(
        splitNameList(
          message.content.replace(/^(?:as\s+|a\s+)?tarefas?\s*(?:são|é|:|-)?\s*/i, '').trim()
        )
      );
      if (names.length > 0) taskNames = names;
    } else {
      const explicit = extractTaskNamesFromTexts([message.content], '', context.projects);
      if (explicit.length > 0) taskNames = explicit;
    }

    if (/\b(modelo|modelos|template|templates)\b/.test(normalizeText(message.content))) {
      const norm = normalizeText(message.content);
      if (/\bsem\s+(?:modelo|template)\b/.test(norm)) {
        template = null;
        templateMissing = false;
      } else {
        const parsedTemplate =
          findKnownByMention(message.content, context.templates) ??
          (() => {
            const match = message.content.match(/\bmodelo\s*:\s*([^\n]+)/i);
            if (!match?.[1]) return null;
            const name = match[1].trim();
            return (
              context.templates.find((item) => normalizeText(item.name) === normalizeText(name)) ??
              null
            );
          })();
        if (parsedTemplate) {
          template = { id: parsedTemplate.id, name: parsedTemplate.name };
          templateMissing = false;
        } else if (askingTemplate || /\b(modelo|template)\b/.test(norm)) {
          templateMissing = true;
        }
      }
    }
  }

  return {
    clientDraft,
    clientUnknownName,
    projectNames,
    taskNames,
    wantsCreateClient,
    wantsTasks,
    mentionsProjects,
    template,
    templateMissing,
  };
}

async function handleWorkspaceFlow(
  userId: string,
  messages: AssistantMessage[],
  context: Awaited<ReturnType<typeof loadAssistantContext>>
): Promise<AssistantReply> {
  const draft = extractWorkspaceDraft(messages, context);

  let client = draft.clientDraft;
  if (!client && draft.clientUnknownName) {
    if (draft.wantsCreateClient) {
      client = { id: null, name: draft.clientUnknownName, create: true };
    } else {
      return {
        reply: `Não encontrei o cliente “${draft.clientUnknownName}”. Seleciona um cliente existente ou diz “criar cliente ${draft.clientUnknownName}”.`,
        options: clientOptions(context),
      };
    }
  }
  if (!client) {
    if (context.clients.length === 0) {
      return {
        reply:
          'Ainda não tens clientes. Qual é o nome do cliente novo? Podes dizer, por exemplo: “cliente ACME”.',
      };
    }
    return {
      reply: 'Qual é o cliente do projeto? Seleciona uma das opções:',
      options: clientOptions(context),
    };
  }
  if (client.create) {
    const existing = context.clients.find(
      (item) => normalizeText(item.name) === normalizeText(client!.name)
    );
    if (existing) client = { id: existing.id, name: existing.name, create: false };
  }

  if (draft.projectNames.length === 0 && !draft.mentionsProjects) {
    if (!draft.wantsCreateClient) {
      return {
        reply:
          'Qual é o nome do projeto? Podes indicar um ou vários (ex.: “Site e App”) ou dizer “usar modelo Web”.',
      };
    }
    const projects: PendingWorkspaceAction['projects'] = [];
    const summary = `Criar o cliente “${client.name}”?`;
    const token = await signPendingWorkspaceAction({
      userId,
      client: { id: client.id ?? null, name: client.name, create: client.create },
      projects,
    });
    return {
      reply: 'Preparei a criação do cliente. Confirma na caixa abaixo para criar.',
      pendingAction: {
        kind: 'workspace',
        token,
        client: { id: client.id ?? null, name: client.name, create: client.create },
        projects,
        summary,
      },
    };
  }

  if (draft.projectNames.length === 0) {
    return {
      reply:
        'Qual é o nome do projeto? Podes indicar um ou vários, separados por vírgula ou “e” (ex.: “Site e App”).',
    };
  }

  if (draft.wantsTasks && draft.taskNames.length === 0) {
    return {
      reply: `Quais são as tarefas do projeto${draft.projectNames.length > 1 ? 's' : ''}? Indica os nomes separados por vírgulas ou linhas.`,
    };
  }

  if (draft.templateMissing) {
    if (!context.access.templatesUnlocked) {
      return {
        reply:
          'O teu plano atual não inclui modelos de projetos. Diz “sem modelo” para criar sem modelo ou faz upgrade em /pricing.',
      };
    }
    if (context.templates.length === 0) {
      return {
        reply:
          'Não tens modelos de projetos disponíveis. Cria um em /templates ou diz “sem modelo” para continuar sem modelo.',
      };
    }
    return {
      reply: 'Qual é o modelo a usar? Escolhe uma opção ou diz “sem modelo”.',
      options: templateOptions(context),
    };
  }

  const template = draft.template ?? null;
  if (template && !context.access.templatesUnlocked) {
    return {
      reply:
        'O teu plano atual não inclui modelos de projetos. Para usar um modelo precisas de fazer upgrade em /pricing.',
    };
  }

  const projects: PendingWorkspaceAction['projects'] = draft.projectNames.map((name) => ({
    name,
    templateId: template?.id ?? null,
    templateName: template?.name ?? null,
    tasks: draft.taskNames,
  }));

  const projectSummaries = projects.map((project) => {
    const bits = [`“${project.name}”`];
    if (project.templateName) bits.push(`(modelo “${project.templateName}”)`);
    if (project.tasks.length > 0) {
      bits.push(
        `com ${project.tasks.length === 1 ? 'a tarefa' : `${project.tasks.length} tarefas`}: ${project.tasks.join(', ')}`
      );
    }
    return bits.join(' ');
  });
  const summary = client.create
    ? `Criar o cliente “${client.name}” e ${projects.length === 1 ? 'o projeto' : `os ${projects.length} projetos`} ${projectSummaries.join('; ')}?`
    : `Criar ${projects.length === 1 ? 'o projeto' : `os ${projects.length} projetos`} ${projectSummaries.join('; ')} para o cliente “${client.name}”?`;

  const token = await signPendingWorkspaceAction({
    userId,
    client: { id: client.id ?? null, name: client.name, create: client.create },
    projects,
  });
  return {
    reply: `Preparei o seguinte plano: ${summary} Confirma na caixa abaixo para criar.`,
    pendingAction: {
      kind: 'workspace',
      token,
      client: { id: client.id ?? null, name: client.name, create: client.create },
      projects,
      summary,
    },
  };
}

async function handleTaskFlow(
  userId: string,
  messages: AssistantMessage[],
  context: Awaited<ReturnType<typeof loadAssistantContext>>
): Promise<AssistantReply> {
  const userTexts = messages
    .filter((message) => message.role === 'user')
    .slice(-10)
    .map((message) => message.content);
  const lastAssistant =
    [...messages].reverse().find((message) => message.role === 'assistant')?.content ?? '';

  let project: { id: string; name: string; clientName: string | null } | null = null;
  let taskNames: string[] = [];
  let previousAssistant = '';

  for (const message of messages) {
    if (message.role === 'assistant') {
      previousAssistant = message.content;
      continue;
    }
    if (isAssistantAskingProject(previousAssistant) || isAssistantAskingProject(lastAssistant)) {
      const rawProject = message.content
        .replace(/^(?:o\s+)?projeto\s*(?:é|:|-)?\s*/i, '')
        .replace(/^projeto\s*:\s*/i, '')
        .trim();
      const mentioned = findKnownByMention(rawProject, context.projects);
      if (mentioned) project = mentioned;
    }
    if (!project) {
      const mentioned = findKnownByMention(message.content, context.projects);
      if (mentioned) project = mentioned;
    }
    if (isAssistantAskingTasks(previousAssistant)) {
      const parsed = cleanTaskNames(
        splitNameList(
          message.content
            .replace(/^(?:as\s+|a\s+)?tarefas?\s*(?:são|é|:|-)?\s*/i, '')
            .replace(/^(?:o\s+)?projeto\s*[:\-—]?\s*[^,\n]+[,;]?\s*/i, '')
            .trim()
        )
      );
      if (parsed.length > 0) taskNames = parsed;
    }
    const explicit = extractTaskNamesFromTexts([message.content], '', context.projects);
    if (explicit.length > 0) taskNames = explicit;
  }

  if (!project) {
    const mentioned = findKnownByMention(userTexts.join('\n'), context.projects);
    if (mentioned) project = mentioned;
  }
  if (taskNames.length === 0) {
    taskNames = extractTaskNamesFromTexts(userTexts, lastAssistant, context.projects);
  }

  if (!project && taskNames.length === 0) {
    const listed = listProjectsReply(context);
    return {
      reply: `Para criar tarefas preciso do projeto e dos nomes das tarefas. ${listed.reply}`,
      options: listed.options,
    };
  }
  if (!project) {
    return listProjectsReply(context, { taskNames });
  }
  if (taskNames.length === 0) {
    return {
      reply: `Certo, o projeto é “${project.name}”. Quais são os nomes das tarefas?`,
    };
  }

  const token = await signPendingTasksAction({
    userId,
    projectId: project.id,
    projectName: project.name,
    taskNames,
  });
  const summaryLabel =
    taskNames.length === 1
      ? `a tarefa “${taskNames[0]}”`
      : `as tarefas ${taskNames.map((name) => `“${name}”`).join(', ')}`;
  const creationLabel =
    taskNames.length === 1
      ? `Preparei a criação da tarefa “${taskNames[0]}” no projeto “${project.name}”.`
      : `Preparei a criação das tarefas ${taskNames.map((name) => `“${name}”`).join(', ')} no projeto “${project.name}”.`;
  return {
    reply: `${creationLabel} Confirma na caixa abaixo para criar.`,
    pendingAction: {
      kind: 'tasks',
      token,
      projectId: project.id,
      projectName: project.name,
      taskNames,
      summary: `Criar ${summaryLabel} no projeto “${project.name}”?`,
    },
  };
}

function parsePomodoroStartRequest(text: string): { focusMinutes: number; breakMinutes: number } | null {
  const normalized = normalizeText(text);
  if (!normalized) return null;
  if (/^(como|how)\b/.test(normalized)) return null;
  if (!/\b(pomodoro|tempo de foco|sessao de (?:estudo|foco)|sessao de estudo|estudo|foco)\b/.test(normalized)) {
    return null;
  }
  const hasCommand =
    /\b(inicia|iniciar|inicia-me|comeca|comecar|arranca|arrancar|start|begin|quero iniciar|podes iniciar|pode iniciar|consegues iniciar)\b/.test(
      normalized
    );
  if (!hasCommand) return null;
  // Não confundir pedidos de criação de projetos/clientes com o temporizador,
  // mas permitir pedidos de Pomodoro que mencionem cliente/projeto/tarefa.
  if (
    /\b(projeto|projetos|cliente|clientes|modelo|modelos)\b/.test(normalized) &&
    !/\b(pomodoro|tempo de foco|sessao de (?:estudo|foco)|sessao de estudo)\b/.test(normalized)
  ) {
    return null;
  }

  const clamp = (value: number, min: number, max: number, fallback: number) => {
    if (!Number.isFinite(value)) return fallback;
    return Math.max(min, Math.min(max, Math.round(value)));
  };

  let remaining = text;
  let breakMinutes = 5;
  const minuteUnit = '(?:min(?:ute|uto)?s?|m)';
  const breakMatch =
    remaining.match(
      new RegExp(`(\\d+)\\s*(?:${minuteUnit}\\b)?\\s*(?:de\\s+)?(?:pausa|descanso|break|pause)\\b`, 'i')
    ) ??
    remaining.match(
      new RegExp(`(?:pausa|descanso|break|pause)\\D{0,15}(\\d+)\\s*(?:${minuteUnit}\\b)?`, 'i')
    );
  if (breakMatch) {
    breakMinutes = Number(breakMatch[1]);
    remaining = remaining.replace(breakMatch[0], ' ');
  }

  let focusMinutes = 25;
  const focusMatch = remaining.match(new RegExp(`(\\d+)\\s*(?:${minuteUnit}\\b)?`, 'i'));
  if (focusMatch) focusMinutes = Number(focusMatch[1]);

  return {
    focusMinutes: clamp(focusMinutes, 1, 180, 25),
    breakMinutes: clamp(breakMinutes, 1, 60, 5),
  };
}

function wantsPomodoroWithoutTask(text: string): boolean {
  const normalized = normalizeText(text);
  return /\b(sem tarefa|sem tarefas|sem associar|sem projeto|no task|without task|no project)\b/.test(normalized);
}

type PomodoroOptionStage = 'client' | 'project' | 'task';

function selectionValue(text: string, prefix: 'Cliente' | 'Projeto' | 'Tarefa'): string | null {
  let match: RegExpMatchArray | null = null;
  if (prefix === 'Cliente') match = text.trim().match(/^Cliente\s*:\s*(.+)$/i);
  else if (prefix === 'Projeto') match = text.trim().match(/^Projeto\s*:\s*(.+)$/i);
  else match = text.trim().match(/^Tarefa\s*:\s*(.+)$/i);
  return match?.[1]?.trim() || null;
}

async function handlePomodoroTaskFlow(
  userId: string,
  messages: AssistantMessage[],
  context: Awaited<ReturnType<typeof loadAssistantContext>>
): Promise<AssistantReply | null> {
  // Localiza o pedido de Pomodoro mais recente que iniciou o fluxo de seleção.
  let startIndex = -1;
  let durations: { focusMinutes: number; breakMinutes: number } | null = null;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role !== 'user') continue;
    if (wantsPomodoroWithoutTask(messages[i].content)) continue;
    const parsed = parsePomodoroStartRequest(messages[i].content);
    if (parsed) {
      startIndex = i;
      durations = parsed;
      break;
    }
  }
  if (startIndex < 0 || !durations) return null;
  const latestIndex = messages.length - 1;
  if (latestIndex <= startIndex) return null;
  const latest = messages[latestIndex];
  if (latest.role !== 'user') return null;

  const latestText = latest.content.trim();
  const latestClient = selectionValue(latestText, 'Cliente');
  const latestProject = selectionValue(latestText, 'Projeto');
  const latestTask = selectionValue(latestText, 'Tarefa');
  if (!latestClient && !latestProject && !latestTask) return null;

  let clientName: string | null = null;
  let projectName: string | null = null;
  let taskName: string | null = null;
  for (let i = startIndex + 1; i <= latestIndex; i += 1) {
    if (messages[i].role !== 'user') continue;
    const content = messages[i].content.trim();
    const fromClient = selectionValue(content, 'Cliente');
    if (fromClient) {
      clientName = fromClient;
      projectName = null;
      taskName = null;
      continue;
    }
    const fromProject = selectionValue(content, 'Projeto');
    if (fromProject) {
      projectName = fromProject;
      taskName = null;
      continue;
    }
    const fromTask = selectionValue(content, 'Tarefa');
    if (fromTask) {
      taskName = fromTask;
    }
  }

  const pt = detectLocale(messages[startIndex].content) === 'pt';
  if (!clientName) {
    if (context.clients.length === 0) {
      return {
        reply: pt
          ? 'Ainda não tens clientes para associar uma tarefa. Cria um cliente em /clients ou pede “inicia um pomodoro sem tarefa”.'
          : 'You have no clients to assign a task yet. Create a client in /clients or say “start a pomodoro without a task”.',
      };
    }
    return {
      reply: pt
        ? 'Para escolher a tarefa, começa pelo cliente. Qual é o cliente? Seleciona uma das opções:'
        : 'To choose the task, start with the client. Which client? Select one option:',
      options: clientOptions(context),
    };
  }

  const client =
    context.clients.find((item) => normalizeText(item.name) === normalizeText(clientName!)) ?? null;
  if (!client) {
    return {
      reply: pt
        ? `Não encontrei o cliente “${clientName}”. Seleciona um cliente existente:`
        : `I could not find the client “${clientName}”. Select an existing client:`,
      options: clientOptions(context),
    };
  }
  if (context.clients.length === 0) {
    return {
      reply: pt
        ? 'Ainda não tens clientes para associar uma tarefa.'
        : 'You have no clients to assign a task yet.',
    };
  }

  const clientProjects = context.projects.filter(
    (project) =>
      project.clientId === client.id ||
      (!project.clientId && normalizeText(project.clientName ?? '') === normalizeText(client.name))
  );
  const projectOptionList = clientProjects.map((project) => ({
    label: project.name,
    value: `Projeto: ${project.name}`,
  }));

  if (!projectName) {
    if (clientProjects.length === 0) {
      return {
        reply: pt
          ? `O cliente “${client.name}” não tem projetos disponíveis. Escolhe outro cliente ou cria um projeto em /projects.`
          : `The client “${client.name}” has no available projects. Choose another client or create a project in /projects.`,
        options: clientOptions(context),
      };
    }
    return {
      reply: pt
        ? `Para o cliente “${client.name}”, qual é o projeto? Seleciona uma das opções:`
        : `For the client “${client.name}”, which project? Select one option:`,
      options: projectOptionList,
    };
  }

  const project =
    clientProjects.find((item) => normalizeText(item.name) === normalizeText(projectName!)) ?? null;
  if (!project) {
    return {
      reply: pt
        ? `Não encontrei o projeto “${projectName}” no cliente “${client.name}”. Seleciona um dos projetos disponíveis:`
        : `I could not find the project “${projectName}” under client “${client.name}”. Select one of the available projects:`,
      options: projectOptionList,
    };
  }

  const rawTasks = await prisma.task.findMany({
    where: { projectId: project.id, hidden: false, completed: false },
    select: { id: true, name: true },
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
    take: 100,
  });
  const tasks = rawTasks.filter((task) => !context.access.blockedTasks.has(task.id));
  const taskOptionList = tasks.map((task) => ({
    label: task.name,
    value: `Tarefa: ${task.name}`,
  }));

  if (!taskName) {
    if (tasks.length === 0) {
      return {
        reply: pt
          ? `O projeto “${project.name}” não tem tarefas por concluir. Cria uma tarefa em /tasks ou escolhe outro projeto.`
          : `The project “${project.name}” has no open tasks. Create a task in /tasks or choose another project.`,
        options: projectOptionList,
      };
    }
    return {
      reply: pt
        ? `Para o projeto “${project.name}” (cliente “${client.name}”), qual é a tarefa? Seleciona uma das opções:`
        : `For the project “${project.name}” (client “${client.name}”), which task? Select one option:`,
      options: taskOptionList,
    };
  }

  const task = tasks.find((item) => normalizeText(item.name) === normalizeText(taskName!)) ?? null;
  if (!task) {
    return {
      reply: pt
        ? `Não encontrei a tarefa “${taskName}” no projeto “${project.name}”. Seleciona uma das tarefas disponíveis:`
        : `I could not find the task “${taskName}” in project “${project.name}”. Select one of the available tasks:`,
      options: taskOptionList,
    };
  }

  return {
    reply: pt
      ? `Vou iniciar o Pomodoro de ${durations.focusMinutes} min de foco e ${durations.breakMinutes} min de pausa na tarefa “${task.name}” (${project.name} · ${client.name}).`
      : `Starting a Pomodoro with ${durations.focusMinutes} min focus and ${durations.breakMinutes} min break for task “${task.name}” (${project.name} · ${client.name}).`,
    clientActions: [
      {
        type: 'start_pomodoro',
        focusMinutes: durations.focusMinutes,
        breakMinutes: durations.breakMinutes,
        taskId: task.id,
        taskName: task.name,
      },
    ],
  };
}

function directTimerHelpAnswer(
  text: string,
  locale: 'pt' | 'en'
): { reply: string; uiActions?: AssistantUiAction[] } | null {
  const normalized = normalizeText(text);
  const asksHow = /^(como|how)\b/.test(normalized) || /\b(como|how)\b.*\b(inicio|iniciar|comeco|comecar|start|begin)\b/.test(normalized);
  const timerTopic =
    /\b(tempo de foco|sessao de (?:estudo|foco)|sessao de estudo|pomodoro|cronometro|contagem|estud(?:o|ar)|focus|timer|study session)\b/.test(
      normalized
    );
  const startTopic = /\b(inicio|iniciar|comeco|comecar|start|begin|contar)\b/.test(normalized);
  if (!asksHow || !timerTopic || !startTopic) return null;

  if (locale === 'en') {
    return {
      reply:
        'To start a focus session: open the home page (/), choose “Pomodoro” (or “Stopwatch”) and press Start. You do not need an account, a project or a template to start; when you stop you can assign the time to a task. Pomodoro durations are set in the settings (gear icon), or you can ask me: “Start a pomodoro with 15 minutes and a 2 minute break”.',
      uiActions: [{ label: 'Open home and highlight “Pomodoro”', href: '/', target: 'timer-pomodoro' }],
    };
  }
  return {
    reply:
      'Para iniciar um tempo de foco: abre a página inicial (/), escolhe “Pomodoro” (ou “Cronómetro”) e carrega em Iniciar. Não precisas de conta, projeto nem modelo para começar; ao parar podes associar o tempo a uma tarefa. Os tempos do Pomodoro definem-se nas definições (ícone de engrenagem) ou podes pedir-me, por exemplo: “Inicia um pomodoro com 15 minutos e 2 de pausa”.',
    uiActions: [{ label: 'Abrir foco e destacar “Pomodoro”', href: '/', target: 'timer-pomodoro' }],
  };
}

function directHelpAnswer(
  text: string,
  locale: 'pt' | 'en'
): { reply: string; uiActions?: AssistantUiAction[] } | null {
  const normalized = normalizeText(text);
  const asksForHelp =
    /^(consegues|consegue|podes|pode)\s+(ajudar|ajudar-me|ajuda)$/.test(normalized) ||
    /^(ajuda|ajudar|help|can you help)$/.test(normalized);
  if (!asksForHelp) return null;
  if (locale === 'en') {
    return {
      reply:
        'Yes! I can explain how to use focustime, start a Pomodoro with the durations you ask for (e.g. “Start a pomodoro with 15 minutes and a 2 minute break”), and create tasks, projects and clients. What would you like to do?',
      uiActions: [{ label: 'Open home and highlight “Pomodoro”', href: '/', target: 'timer-pomodoro' }],
    };
  }
  return {
    reply:
      'Sim! Posso explicar como usar o focustime, iniciar um Pomodoro com os tempos que pedires (ex.: “Inicia um pomodoro com 15 minutos e 2 de pausa”) e criar tarefas, projetos e clientes. O que queres fazer?',
    uiActions: [{ label: 'Abrir foco e destacar “Pomodoro”', href: '/', target: 'timer-pomodoro' }],
  };
}

export async function chatWithAssistant(
  userId: string,
  messages: AssistantMessage[],
  chatContext: AssistantChatContext = {}
): Promise<AssistantReply> {
  const context = await loadAssistantContext(userId);
  const userMessages = messages.filter((message) => message.role === 'user');
  const latestUserText = userMessages[userMessages.length - 1]?.content ?? '';
  const locale = detectLocale(latestUserText);
  const lastAssistant =
    [...messages].reverse().find((message) => message.role === 'assistant')?.content ?? '';

  const pomodoroRequest = parsePomodoroStartRequest(latestUserText);
  if (pomodoroRequest) {
    if (wantsPomodoroWithoutTask(latestUserText)) {
      return {
        reply:
          locale === 'en'
            ? `Starting a Pomodoro with ${pomodoroRequest.focusMinutes} min focus and ${pomodoroRequest.breakMinutes} min break.`
            : `Vou iniciar um Pomodoro de ${pomodoroRequest.focusMinutes} min de foco e ${pomodoroRequest.breakMinutes} min de pausa.`,
        clientActions: [
          {
            type: 'start_pomodoro',
            focusMinutes: pomodoroRequest.focusMinutes,
            breakMinutes: pomodoroRequest.breakMinutes,
          },
        ],
      };
    }
    if (context.clients.length === 0) {
      return {
        reply:
          locale === 'en'
            ? 'You have no clients to assign a task yet. Create a client in /clients or say “start a pomodoro without a task”.'
            : 'Ainda não tens clientes para associar uma tarefa. Cria um cliente em /clients ou pede “inicia um pomodoro sem tarefa”.',
      };
    }
    return {
      reply:
        locale === 'en'
          ? `Let's assign a task to the Pomodoro (${pomodoroRequest.focusMinutes} min focus + ${pomodoroRequest.breakMinutes} min break). First, which client? Select one option:`
          : `Para associar uma tarefa ao Pomodoro (${pomodoroRequest.focusMinutes} min de foco + ${pomodoroRequest.breakMinutes} min de pausa), começa pelo cliente. Qual é o cliente? Seleciona uma das opções:`,
      options: clientOptions(context),
    };
  }
  const pomodoroFlow = await handlePomodoroTaskFlow(userId, messages, context);
  if (pomodoroFlow) return pomodoroFlow;
  const timerHelp = directTimerHelpAnswer(latestUserText, locale);
  if (timerHelp) return timerHelp;
  const help = directHelpAnswer(latestUserText, locale);
  if (help) return help;

  const recentUserTexts = userMessages.slice(-10).map((message) => message.content);
  const hasTaskIntent = recentUserTexts.some((text) => isCreateTaskIntent(text));
  const hasWorkspaceIntent = recentUserTexts.some((text) => isWorkspaceIntent(text));
  const latestHasTaskWord = /\b(tarefa|tarefas|task|tasks)\b/.test(normalizeText(latestUserText));
  const latestMentionsProject = Boolean(findKnownByMention(latestUserText, context.projects));
  const lastAssistantAsksTask =
    isAssistantAskingTasks(lastAssistant) ||
    (/\bprojeto\b/.test(normalizeText(lastAssistant)) &&
      /\btarefa\b/.test(normalizeText(lastAssistant)));
  const lastAssistantAsksWorkspace =
    isAssistantAskingClient(lastAssistant) ||
    isAssistantAskingProject(lastAssistant) ||
    isAssistantAskingTemplate(lastAssistant) ||
    /\btarefas do projeto|quais sao as tarefas\b/.test(normalizeText(lastAssistant));

  if (isWorkspaceIntent(latestUserText)) {
    return handleWorkspaceFlow(userId, messages, context);
  }
  if (lastAssistantAsksWorkspace && hasWorkspaceIntent) {
    return handleWorkspaceFlow(userId, messages, context);
  }

  if (isCreateTaskIntent(latestUserText)) {
    return handleTaskFlow(userId, messages, context);
  }
  if (isListProjectsIntent(latestUserText)) {
    return listProjectsReply(context, {
      taskNames: hasTaskIntent
        ? extractTaskNamesFromTexts(recentUserTexts, lastAssistant, context.projects)
        : undefined,
    });
  }
  if (
    hasTaskIntent &&
    !hasWorkspaceIntent &&
    (latestMentionsProject ||
      latestHasTaskWord ||
      (lastAssistantAsksTask &&
        latestUserText.trim().length > 0 &&
        latestUserText.trim().length <= 180 &&
        !latestUserText.includes('?')))
  ) {
    return handleTaskFlow(userId, messages, context);
  }

  const faqAnswer = await lookupFaqAnswer(latestUserText, locale);
  if (faqAnswer) return { reply: faqAnswer };

  const nav = directNavigationAnswer(latestUserText);
  if (nav) return nav;

  const contentAnswer = await lookupContentAnswer(latestUserText, locale);
  if (contentAnswer) return { reply: contentAnswer };

  const knowledge = await searchKnowledge(latestUserText, { locale, limit: 3 });
  const knowledgeContext = formatKnowledgeContext(knowledge.chunks);
  const system = buildSystemPrompt(context, knowledgeContext, chatContext.pathname ?? '');
  const history = messages
    .filter((message) => message.content.trim())
    .slice(-10)
    .map((message) => ({ role: message.role, content: message.content.slice(0, 3000) }));

  const data = await fetchOllamaChatQueued([{ role: 'system', content: system }, ...history]);
  const message = data?.message;
  const toolCalls = Array.isArray(message?.tool_calls) ? message.tool_calls : [];
  const projectToolCall = toolCalls.find(
    (call) => call.function?.name === 'propose_project_from_template'
  );
  const taskToolCall = toolCalls.find((call) => call.function?.name === 'propose_create_task');

  if (taskToolCall) {
    const args = parseToolArgs(taskToolCall.function?.arguments);
    const projectQuery = String(args.project ?? args.projectName ?? '').trim();
    const taskName = String(args.taskName ?? args.name ?? '').trim();
    const missing: string[] = [];
    if (!projectQuery) missing.push('o projeto');
    if (!taskName) missing.push('o nome da tarefa');
    if (missing.length > 0) {
      return {
        reply: `Falta indicar ${missing.join(' e ')}. Qual queres usar?`,
        options: !projectQuery ? projectOptions(context) : undefined,
      };
    }
    const project = findKnownByMention(projectQuery, context.projects);
    if (!project) {
      return listProjectsReply(context, { taskNames: [taskName] });
    }
    const token = await signPendingTasksAction({
      userId,
      projectId: project.id,
      projectName: project.name,
      taskNames: [taskName],
    });
    return {
      reply:
        message?.content?.trim() ||
        `Preparei a criação da tarefa “${taskName}” no projeto “${project.name}”. Confirma na caixa abaixo para criar.`,
      pendingAction: {
        kind: 'tasks',
        token,
        projectId: project.id,
        projectName: project.name,
        taskNames: [taskName],
        summary: `Criar a tarefa “${taskName}” no projeto “${project.name}”?`,
      },
    };
  }

  if (!projectToolCall) {
    const fallback =
      context.access.templatesUnlocked &&
      extractExplicitProjectRequest(
        userMessages
          .slice(-8)
          .map((message) => message.content)
          .join('\n'),
        context.clients,
        context.templates
      );
    if (fallback) {
      const token = await signPendingProjectAction({
        userId,
        clientId: fallback.client.id,
        clientName: fallback.client.name,
        templateId: fallback.template.id,
        templateName: fallback.template.name,
        projectName: fallback.projectName,
      });
      return {
        reply: `Preparei a criação do projeto “${fallback.projectName}” a partir do modelo “${fallback.template.name}”, para o cliente “${fallback.client.name}”. Confirma na caixa abaixo para criar.`,
        pendingAction: {
          kind: 'project',
          token,
          clientId: fallback.client.id,
          clientName: fallback.client.name,
          templateId: fallback.template.id,
          templateName: fallback.template.name,
          projectName: fallback.projectName,
          summary: `Criar o projeto “${fallback.projectName}” a partir do modelo “${fallback.template.name}”, para o cliente “${fallback.client.name}”?`,
        },
      };
    }
    return {
      reply:
        message?.content?.trim() ||
        'Não percebi bem o pedido. Podes reformular? Por exemplo: “Cria um projeto a partir de um modelo”, “Cria um projeto novo com duas tarefas” ou “Onde vejo os meus relatórios?”.',
    };
  }

  const args = parseToolArgs(projectToolCall.function?.arguments);
  const clientQuery = String(args.client ?? args.clientName ?? '').trim();
  const templateQuery = String(args.template ?? args.templateName ?? '').trim();
  const projectName = String(args.projectName ?? args.name ?? '').trim();

  const missing: string[] = [];
  if (!clientQuery) missing.push('o cliente');
  if (!projectName) missing.push('o nome do projeto');
  if (!templateQuery) missing.push('o modelo');

  if (missing.length > 0) {
    return {
      reply: `Falta indicar ${missing.join(', ')}. Qual(is) queres usar?`,
    };
  }

  if (!context.access.templatesUnlocked) {
    return {
      reply:
        'O teu plano atual não inclui modelos de projetos. Para criar um projeto a partir de um modelo precisas de fazer upgrade em /pricing.',
    };
  }

  const normalize = (value: string) => value.trim().toLowerCase();
  const client =
    context.clients.find(
      (item) => item.id === clientQuery || normalize(item.name) === normalize(clientQuery)
    ) ?? null;
  if (!client) {
    const options = context.clients.map((item) => item.name).slice(0, 12);
    return {
      reply: options.length
        ? `Não encontrei o cliente “${clientQuery}” na tua conta. Clientes disponíveis: ${options.join(', ')}. Qual queres usar?`
        : 'Não tens clientes disponíveis na tua conta. Cria primeiro um cliente em /clients.',
    };
  }

  const template =
    context.templates.find(
      (item) => item.id === templateQuery || normalize(item.name) === normalize(templateQuery)
    ) ?? null;
  if (!template) {
    const options = context.templates.map((item) => item.name).slice(0, 12);
    return {
      reply: options.length
        ? `Não encontrei o modelo “${templateQuery}”. Modelos disponíveis: ${options.join(', ')}. Qual queres usar?`
        : 'Não tens modelos de projeto disponíveis. Cria um em /templates.',
    };
  }

  const token = await signPendingProjectAction({
    userId,
    clientId: client.id,
    clientName: client.name,
    templateId: template.id,
    templateName: template.name,
    projectName,
  });

  return {
    reply:
      message?.content?.trim() ||
      `Preparei a criação do projeto “${projectName}” a partir do modelo “${template.name}”, para o cliente “${client.name}”. Confirma na caixa abaixo para criar.`,
    pendingAction: {
      kind: 'project',
      token,
      clientId: client.id,
      clientName: client.name,
      templateId: template.id,
      templateName: template.name,
      projectName,
      summary: `Criar o projeto “${projectName}” a partir do modelo “${template.name}”, para o cliente “${client.name}”?`,
    },
  };
}
