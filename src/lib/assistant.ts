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

export interface PendingTaskAction {
  kind: 'task';
  token: string;
  projectId: string;
  projectName: string;
  taskName: string;
  summary: string;
}

export type AssistantPendingAction = PendingProjectAction | PendingTaskAction;

export interface AssistantReply {
  reply: string;
  pendingAction?: AssistantPendingAction;
}

const ASSISTANT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'your-super-secret-jwt-key-min-32-chars'
);

export function assistantConfig() {
  return {
    baseUrl: (process.env.ASSISTANT_BASE_URL || 'http://assistant:11434').replace(/\/+$/, ''),
    model: process.env.ASSISTANT_MODEL || 'qwen3.5:0.8b',
    timeoutMs: Number(process.env.ASSISTANT_TIMEOUT_MS || 90000),
  };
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
  knowledgeContext: string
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
Tens acesso à base de conhecimento do focustime (FAQ, páginas de ajuda e blog) no bloco CONTEXTO. Usa-a para responder a perguntas sobre a app: funcionalidades, planos, privacidade, instalação, tarefas, relatórios, etc. Quando o contexto tiver uma resposta da FAQ, segue-a sem a contradizer. Responde apenas com informação que conste no CONTEXTO; não inventes planos, preços nem funcionalidades que não estejam lá. Quando usares o contexto, indica a fonte entre parênteses (ex.: "FAQ — /support").
Nunca respondas "não posso ajudar" a perguntas sobre o focustime. Se a resposta não estiver no contexto, diz que não encontraste essa informação e sugere /support.

${APP_MAP}

Ações que podes preparar (só são executadas depois de confirmação na interface; nunca digas que criaste antes de confirmar):
- Criar projeto a partir de um modelo: ferramenta propose_project_from_template. Precisas de cliente, nome do projeto e modelo. Se faltar algum, pergunta só o que falta. Mesmo que exista uma só opção, pergunta qual quer usar; nunca assumas. Usa exatamente os nomes das listas. Se o pedido já tiver os três dados, chama já a ferramenta.
- Criar tarefa: ferramenta propose_create_task. Precisas do projeto e do nome da tarefa; nunca peças cliente nem modelo para criar uma tarefa. Se o projeto não for indicado, podes listar os projetos disponíveis abaixo. Se o pedido já tiver projeto e nome da tarefa, chama já a ferramenta.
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

function findKnownByMention<T extends { name: string }>(
  text: string,
  items: T[]
): T | null {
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

/** Fallback determinístico para o modelo pequeno não chamar a ferramenta de projeto. */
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
): Promise<{ message?: { content?: string; tool_calls?: Array<{ function?: { name?: string; arguments?: unknown } }> } }> {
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

async function signPendingTaskAction(payload: {
  userId: string;
  projectId: string;
  projectName: string;
  taskName: string;
}) {
  return new SignJWT({ kind: 'assistant_task', ...payload })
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
      kind: 'task';
      projectId: string;
      projectName: string;
      taskName: string;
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
    if (payload.kind === 'assistant_task') {
      return {
        kind: 'task',
        projectId: String(payload.projectId || ''),
        projectName: String(payload.projectName || ''),
        taskName: String(payload.taskName || ''),
      };
    }
    return null;
  } catch {
    return null;
  }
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

function isNavigationQuestion(text: string): boolean {
  const normalized = normalizeText(text);
  return (
    /\b(onde|where)\b/.test(normalized) ||
    /\b(como|how)\b.*\b(ver|vejo|aceder|acedo|consultar|consulto|encontrar|encontro|abrir|abro|aceder|access|see|find|open)\b/.test(
      normalized
    )
  );
}

const NAV_TARGETS: Array<{ pattern: RegExp; label: string; path: string; note?: string }> = [
  { pattern: /\b(relatorios?|reports?)\b/, label: 'Relatórios', path: '/reports', note: 'Se o teu plano não incluir relatórios, a página mostra as opções de upgrade em /pricing.' },
  { pattern: /\b(faturacao|invoic(?:es?|ing)?)\b/, label: 'Faturação', path: '/invoicing' },
  { pattern: /\b(agenda|planificacao|calendario|calendar)\b/, label: 'Agenda', path: '/agenda' },
  { pattern: /\b(tarefas?|tasks?)\b/, label: 'Tarefas', path: '/tasks' },
  { pattern: /\b(projetos?|projects?)\b/, label: 'Projetos', path: '/projects' },
  { pattern: /\b(clientes?|clients?)\b/, label: 'Clientes', path: '/clients' },
  { pattern: /\b(modelos?|templates?)\b/, label: 'Modelos de projeto', path: '/templates' },
  { pattern: /\b(equipas?|teams?)\b/, label: 'Equipas', path: '/teams' },
  { pattern: /\b(conta|account|perfil)\b/, label: 'Conta', path: '/account' },
  { pattern: /\b(suporte|support|faq|ajuda|help)\b/, label: 'Suporte e FAQ', path: '/support' },
  { pattern: /\b(precos?|planos?|pricing|plans?)\b/, label: 'Preços e planos', path: '/pricing' },
];

function directNavigationAnswer(text: string): string | null {
  if (!isNavigationQuestion(text)) return null;
  const normalized = normalizeText(text);
  const matches = NAV_TARGETS.filter((target) => target.pattern.test(normalized));
  if (matches.length === 0) return null;
  const unique = matches.filter((target, index) => matches.findIndex((item) => item.path === target.path) === index);
  if (unique.length === 1) {
    const target = unique[0];
    const note = target.note ? ` ${target.note}` : '';
    return `${target.label} fica em ${target.path} (no menu ${target.label}).${note}`;
  }
  const list = unique
    .map((target) => `${target.label}: ${target.path}`)
    .join('\n');
  return `Podes encontrar estas áreas nestes endereços:\n${list}`;
}

function listProjectsAnswer(
  context: Awaited<ReturnType<typeof loadAssistantContext>>,
  options: { taskName?: string } = {}
): string {
  if (context.projects.length === 0) {
    return 'Ainda não tens projetos disponíveis na tua conta. Cria um projeto em /projects e depois podes pedir-me para adicionar tarefas.';
  }
  const lines = context.projects
    .map((project) => `• ${project.name}${project.clientName ? ` (cliente: ${project.clientName})` : ''}`)
    .join('\n');
  if (options.taskName) {
    return `Projetos disponíveis:\n${lines}\n\nQual queres usar para a tarefa “${options.taskName}”?`;
  }
  return `Projetos disponíveis:\n${lines}\n\nQual queres usar? Indica o projeto e o nome da tarefa (ex.: “Projeto X — Revisão”).`;
}

function extractTaskNameFromTexts(texts: string[], lastAssistant: string, projects: Array<{ name: string }>): string {
  const patterns = [
    /\bnome\s+(?:da\s+)?tarefa\s*(?:[:=]|é|chamada)?\s*["“']?([^,;.\n]+)/i,
    /\btarefa\s+(?:chamada|com\s+nome)\s*(?:[:=]|é)?\s*["“']?([^,;.\n]+)/i,
    /\btarefa\s*[:=]\s*["“']?([^,;.\n]+)/i,
    /\btarefa\s+(?!(?:nova|novo|para|no|na|do|da|em|com|urgente)\b)["“']?([^,;.\n]+)/i,
    /\bchamad[ao]\s+["“']?([^,;.\n]+)/i,
  ];
  for (let index = texts.length - 1; index >= 0; index -= 1) {
    const text = texts[index];
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (!match?.[1]) continue;
      const candidate = cleanCapturedName(match[1]);
      if (candidate && !/^(para|no|na|do|da|de|com|que|uma|um)\b/i.test(candidate)) {
        return candidate;
      }
    }
  }

  // Resposta curta à pergunta "Qual o nome da tarefa?".
  const normalizedLastAssistant = normalizeText(lastAssistant);
  if (/\bnome da tarefa\b/.test(normalizedLastAssistant) && texts.length > 0) {
    const latest = texts[texts.length - 1].trim();
    if (latest && latest.length <= 160 && !latest.includes('?')) {
      let candidate = latest
        .replace(/^(?:a\s+)?tarefa\s*(?:é|:|-)?\s*/i, '')
        .replace(/^["“']|["”']$/g, '')
        .trim();
      for (const project of projects) {
        candidate = candidate.replace(new RegExp(project.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' ');
      }
      candidate = candidate.replace(/\s*[—–-]\s*/g, ' ').replace(/\s+/g, ' ').trim();
      const cleaned = cleanCapturedName(candidate);
      if (cleaned && !/^(para|no|na|do|da|de|com|que)\b/i.test(cleaned)) return cleaned;
    }
  }
  return '';
}

async function handleTaskFlow(
  userId: string,
  messages: AssistantMessage[],
  context: Awaited<ReturnType<typeof loadAssistantContext>>
): Promise<AssistantReply> {
  const userMessages = messages.filter((message) => message.role === 'user').slice(-8);
  const userTexts = userMessages.map((message) => message.content);
  const latestText = userTexts[userTexts.length - 1] ?? '';
  const lastAssistant =
    [...messages].reverse().find((message) => message.role === 'assistant')?.content ?? '';
  const combined = userTexts.join('\n');
  const project = findKnownByMention(combined, context.projects);
  const taskName = extractTaskNameFromTexts(userTexts, lastAssistant, context.projects);

  if (!project && !taskName) {
    return { reply: `Para criar uma tarefa preciso do nome da tarefa e do projeto. ${listProjectsAnswer(context)}`.slice(0, 2500) };
  }
  if (!project) {
    return { reply: listProjectsAnswer(context, { taskName }) };
  }
  if (!taskName) {
    return {
      reply: `Certo, o projeto é “${project.name}”. Qual é o nome da tarefa?`,
    };
  }

  const token = await signPendingTaskAction({
    userId,
    projectId: project.id,
    projectName: project.name,
    taskName,
  });
  return {
    reply: `Preparei a criação da tarefa “${taskName}” no projeto “${project.name}”. Confirma na caixa abaixo para criar.`,
    pendingAction: {
      kind: 'task',
      token,
      projectId: project.id,
      projectName: project.name,
      taskName,
      summary: `Criar a tarefa “${taskName}” no projeto “${project.name}”?`,
    },
  };
}

export async function chatWithAssistant(
  userId: string,
  messages: AssistantMessage[]
): Promise<AssistantReply> {
  const context = await loadAssistantContext(userId);
  const userMessages = messages.filter((message) => message.role === 'user');
  const latestUserText = userMessages[userMessages.length - 1]?.content ?? '';
  const locale = detectLocale(latestUserText);
  const lastAssistant =
    [...messages].reverse().find((message) => message.role === 'assistant')?.content ?? '';

  // Respostas determinísticas para navegação e listagem (evitam alucinações do modelo pequeno).
  if (!isCreateTaskIntent(latestUserText)) {
    const nav = directNavigationAnswer(latestUserText);
    if (nav) return { reply: nav };
  }

  const recentUserTexts = userMessages.slice(-8).map((message) => message.content);
  const hasTaskIntent = recentUserTexts.some((text) => isCreateTaskIntent(text));
  const latestHasTaskWord = /\b(tarefa|tarefas|task|tasks)\b/.test(normalizeText(latestUserText));
  const latestMentionsProject = Boolean(findKnownByMention(latestUserText, context.projects));
  const lastAssistantAsksTask = /\b(tarefa|task)\b/.test(normalizeText(lastAssistant));

  if (isCreateTaskIntent(latestUserText)) {
    return handleTaskFlow(userId, messages, context);
  }
  if (isListProjectsIntent(latestUserText)) {
    return {
      reply: listProjectsAnswer(context, {
        taskName: hasTaskIntent ? extractTaskNameFromTexts(recentUserTexts, lastAssistant, context.projects) : undefined,
      }),
    };
  }
  if (
    hasTaskIntent &&
    (latestMentionsProject ||
      latestHasTaskWord ||
      (lastAssistantAsksTask &&
        latestUserText.trim().length > 0 &&
        latestUserText.trim().length <= 160 &&
        !latestUserText.includes('?')))
  ) {
    return handleTaskFlow(userId, messages, context);
  }

  // Perguntas que coincidem com a FAQ respondem diretamente com o texto da FAQ.
  const faqAnswer = await lookupFaqAnswer(latestUserText, locale);
  if (faqAnswer) return { reply: faqAnswer };

  const contentAnswer = await lookupContentAnswer(latestUserText, locale);
  if (contentAnswer) return { reply: contentAnswer };

  const knowledge = await searchKnowledge(latestUserText, { locale, limit: 3 });
  const knowledgeContext = formatKnowledgeContext(knowledge.chunks);
  const system = buildSystemPrompt(context, knowledgeContext);
  const history = messages
    .filter((message) => message.content.trim())
    .slice(-10)
    .map((message) => ({ role: message.role, content: message.content.slice(0, 3000) }));

  const data = await fetchOllamaChat([{ role: 'system', content: system }, ...history]);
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
        reply: `Falta indicar ${missing.join(' e ')}. ${!projectQuery ? listProjectsAnswer(context) : 'Qual é o nome da tarefa?'}`,
      };
    }
    const project = findKnownByMention(projectQuery, context.projects);
    if (!project) {
      return { reply: listProjectsAnswer(context, { taskName }) };
    }
    const token = await signPendingTaskAction({
      userId,
      projectId: project.id,
      projectName: project.name,
      taskName,
    });
    return {
      reply:
        message?.content?.trim() ||
        `Preparei a criação da tarefa “${taskName}” no projeto “${project.name}”. Confirma na caixa abaixo para criar.`,
      pendingAction: {
        kind: 'task',
        token,
        projectId: project.id,
        projectName: project.name,
        taskName,
        summary: `Criar a tarefa “${taskName}” no projeto “${project.name}”?`,
      },
    };
  }

  if (!projectToolCall) {
    const fallback =
      context.access.templatesUnlocked &&
      extractExplicitProjectRequest(
        userMessages
          .slice(-6)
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
        'Não percebi bem o pedido. Podes reformular? Por exemplo: “Cria um projeto a partir de um modelo” ou “Onde vejo os meus relatórios?”.',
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
