export function getOpenApiSpec() {
  const serverUrl = (process.env.APP_URL || 'http://localhost:3030').replace(/\/+$/, '');
  return {
    openapi: '3.1.0',
    info: {
      title: 'focustime API',
      version: '1.0.0',
      description:
        'API pública do focustime para agentes e integrações. Autenticação por chaves pessoais (Bearer). Todas as operações estão limitadas à conta da chave e aos limites do plano efetivo.',
    },
    servers: [{ url: `${serverUrl}/api/v1`, description: 'API v1' }],
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'ft_live_...',
          description:
            'Chave criada em Conta → Chaves de API. Também é aceite o header X-API-Key.',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            code: { type: 'string' },
            paywall: { type: 'boolean' },
            resource: { type: 'string' },
          },
          required: ['error', 'code'],
        },
        ClientInput: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string' },
            color: { type: 'string', example: '#6366f1' },
            hourlyRate: { type: 'integer', nullable: true, description: 'Cêntimos por hora' },
            taxId: { type: 'string', nullable: true },
            email: { type: 'string', nullable: true },
            phone: { type: 'string', nullable: true },
            addressLine1: { type: 'string', nullable: true },
            addressLine2: { type: 'string', nullable: true },
            postalCode: { type: 'string', nullable: true },
            locality: { type: 'string', nullable: true },
            city: { type: 'string', nullable: true },
            district: { type: 'string', nullable: true },
            country: { type: 'string', nullable: true },
            socialNetworks: { type: 'string', nullable: true },
            teamId: { type: 'string', nullable: true },
          },
        },
        ProjectInput: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string' },
            clientId: { type: 'string', nullable: true },
            description: { type: 'string', nullable: true },
            color: { type: 'string', example: '#6366f1' },
            estimatedSeconds: { type: 'integer', nullable: true },
            teamId: { type: 'string', nullable: true },
          },
        },
        ProjectFromTemplateInput: {
          type: 'object',
          properties: {
            templateId: { type: 'string' },
            templateName: { type: 'string' },
            projectName: { type: 'string' },
            clientId: { type: 'string', nullable: true },
            clientName: { type: 'string', nullable: true },
          },
          description: 'Indica templateId ou templateName; o cliente é opcional.',
        },
        TaskInput: {
          type: 'object',
          required: ['projectId', 'name'],
          properties: {
            projectId: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string', nullable: true },
            estimatedSeconds: { type: 'integer', nullable: true },
            dueAt: { type: 'string', format: 'date-time', nullable: true },
          },
        },
      },
    },
    paths: {
      '/me': {
        get: {
          summary: 'Conta, plano, utilização e limites',
          responses: {
            '200': { description: 'Dados da conta autenticada' },
            '401': { description: 'Chave ausente/inválida', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          },
        },
      },
      '/clients': {
        get: {
          summary: 'Listar clientes',
          responses: { '200': { description: 'Lista de clientes com indicação de bloqueio' } },
        },
        post: {
          summary: 'Criar cliente',
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ClientInput' } } } },
          responses: {
            '201': { description: 'Cliente criado' },
            '400': { description: 'Validação falhou' },
            '402': { description: 'Limite do plano' },
          },
        },
      },
      '/projects': {
        get: {
          summary: 'Listar projetos',
          responses: { '200': { description: 'Lista de projetos' } },
        },
        post: {
          summary: 'Criar projeto',
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ProjectInput' } } } },
          responses: { '201': { description: 'Projeto criado' }, '400': { description: 'Validação falhou' } },
        },
      },
      '/projects/from-template': {
        post: {
          summary: 'Criar projeto a partir de um modelo',
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ProjectFromTemplateInput' } } } },
          responses: {
            '201': { description: 'Projeto criado com as tarefas do modelo' },
            '404': { description: 'Modelo ou cliente não encontrado' },
            '402': { description: 'Plano sem modelos ou cliente bloqueado' },
          },
        },
      },
      '/templates': {
        get: {
          summary: 'Listar modelos de projetos',
          responses: { '200': { description: 'Lista de modelos' } },
        },
      },
      '/tasks': {
        get: {
          summary: 'Listar tarefas',
          parameters: [{ name: 'projectId', in: 'query', schema: { type: 'string' } }],
          responses: { '200': { description: 'Lista de tarefas' } },
        },
        post: {
          summary: 'Criar tarefa num projeto',
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/TaskInput' } } } },
          responses: { '201': { description: 'Tarefa criada' } },
        },
      },
      '/timer-sessions': {
        get: {
          summary: 'Listar registos de tempo',
          parameters: [
            { name: 'projectId', in: 'query', schema: { type: 'string' } },
            { name: 'taskId', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Últimos 200 registos' } },
        },
      },
    },
  };
}
