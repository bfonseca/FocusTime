import { SignJWT, jwtVerify } from 'jose';
import { prisma } from '@/lib/prisma';
import { getAccountLimitAccess } from '@/lib/account-access';
import { accessibleTeamIds } from '@/lib/resource-access';

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface PendingProjectAction {
  token: string;
  clientId: string;
  clientName: string;
  templateId: string;
  templateName: string;
  projectName: string;
  summary: string;
}

export interface AssistantReply {
  reply: string;
  pendingAction?: PendingProjectAction;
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

  const [clients, templates] = await Promise.all([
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
  ]);

  return {
    access,
    clients: clients.filter((client) => !access.blockedClients.has(client.id)),
    templates,
  };
}

const HELP_SUMMARY = `focustime é uma app de gestão de tempo: cronómetro e pomodoro, tarefas, projetos, clientes, modelos de projeto, planificação/agenda, relatórios, faturação e equipas.
Rotas úteis: / (foco), /tasks, /projects, /clients, /templates, /agenda, /reports, /invoicing, /teams, /account, /support, /pricing.
Não tens acesso a dados de outras contas. Para dúvidas sobre a app responde de forma curta e útil; se não souberes, sugere /support.`;

function buildSystemPrompt(context: Awaited<ReturnType<typeof loadAssistantContext>>) {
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

  return `És o assistente do focustime. Responde no idioma do utilizador, de forma breve e clara.
Podes preparar a criação de um projeto a partir de um modelo com a ferramenta propose_project_from_template. A ferramenta só prepara uma proposta; o projeto só é criado depois de o utilizador confirmar na interface.

Precisas de três dados: cliente, nome do projeto e modelo.
- Se faltar algum, pergunta apenas pelos que faltam. Mesmo que exista uma só opção, pergunta qual quer usar; nunca assumas.
- Usa exatamente os nomes das listas abaixo; nunca inventes nomes.
- Se o último pedido já tiver os três dados, chama a ferramenta imediatamente; não respondas apenas com texto.
- Só podes usar clientes e modelos existentes; para criar novos, indica /clients ou /templates.

Clientes disponíveis: ${clientLines}
Modelos disponíveis: ${templateLines}

A app chama-se focustime: cronómetro e pomodoro, tarefas, projetos, clientes, modelos, agenda, relatórios, faturação e equipas. Dúvidas gerais: /support.`;
}

const PROPOSE_TOOL = {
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

/** Fallback determinístico para modelos pequenos que às vezes não chamam a ferramenta. */
function extractExplicitProjectRequest(
  text: string,
  clients: Array<{ id: string; name: string }>,
  templates: Array<{ id: string; name: string }>
) {
  const lower = text.toLowerCase();
  const findLast = (items: Array<{ id: string; name: string }>) => {
    let best: { id: string; name: string } | null = null;
    let bestIndex = -1;
    for (const item of items) {
      const index = lower.lastIndexOf(item.name.toLowerCase());
      if (index > bestIndex) {
        bestIndex = index;
        best = item;
      }
    }
    return best;
  };

  const client = findLast(clients);
  const template = findLast(templates);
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
    const candidate = match[1]
      .replace(/[*"“”']/g, '')
      .replace(/\s+(?:para|do|da|com|no|na)\s+.*$/i, '')
      .replace(/[.?!;:]+$/g, '')
      .trim();
    if (candidate) {
      projectName = candidate.slice(0, 200);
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
        options: { num_ctx: 4096, temperature: 0.2, num_predict: 500 },
        messages,
        tools: [PROPOSE_TOOL],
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

export async function verifyPendingProjectAction(token: string, userId: string) {
  try {
    const { payload } = await jwtVerify(token, ASSISTANT_SECRET);
    if (payload.kind !== 'assistant_project' || payload.userId !== userId) return null;
    return {
      clientId: String(payload.clientId || ''),
      clientName: String(payload.clientName || ''),
      templateId: String(payload.templateId || ''),
      templateName: String(payload.templateName || ''),
      projectName: String(payload.projectName || ''),
    };
  } catch {
    return null;
  }
}

export async function chatWithAssistant(
  userId: string,
  messages: AssistantMessage[]
): Promise<AssistantReply> {
  const context = await loadAssistantContext(userId);
  const system = buildSystemPrompt(context);
  const history = messages
    .filter((message) => message.content.trim())
    .slice(-12)
    .map((message) => ({ role: message.role, content: message.content.slice(0, 4000) }));

  const data = await fetchOllamaChat([{ role: 'system', content: system }, ...history]);
  const message = data?.message;
  const toolCall = message?.tool_calls?.find(
    (call) => call.function?.name === 'propose_project_from_template'
  );

  if (!toolCall) {
    const userText = messages
      .filter((message) => message.role === 'user')
      .slice(-6)
      .map((message) => message.content)
      .join('\n');
    const fallback =
      context.access.templatesUnlocked &&
      extractExplicitProjectRequest(userText, context.clients, context.templates);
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
        'Não percebi bem o pedido. Podes reformular? Por exemplo: “Cria um projeto a partir de um modelo”.',
    };
  }

  const args = parseToolArgs(toolCall.function?.arguments);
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
