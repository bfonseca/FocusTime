# Planificação & Agenda — especificação e plano de implementação

Estado: em implementação (2026-12-16). Nome do produto: **Planificação & Agenda**.
Módulo de agenda/plano diário híbrido (timeline + fila “Para hoje”), multi-blocos por
tarefa, recorrência, equipas, conselheiro de planeamento e notificações.

## 1. Decisões fechadas

1. **Plano diário híbrido**: timeline com blocos horários + coluna “Para hoje” com tarefas
   candidatas; arrastar da lista para a timeline (ou usar “Agendar”).
2. **Blocos com hora completa** (início e fim) desde o MVP; snap de 15 minutos na UI.
3. **Uma tarefa pode ter vários blocos** (`PlanBlock` 1:N com `Task`).
4. **Equipas**: o sistema aconselha o gestor; o gestor aceita, altera (membro/horário) e
   implementa. Não há atribuição automática sem confirmação humana.
5. **Sem integração Google/Apple/Outlook por agora**. Exportação/ICS e sincronização ficam
   para avaliação posterior.
6. **Privacidade de equipa**: administrador/gestor define o nível; por omissão **BUSY**
   (os colegas veem apenas “Ocupado”, sem título/tarefa/projeto).
7. **Recorrência**: sim (diária, dias úteis, semanal e dias personalizados) com data-limite.
8. **Faturação**: fora do âmbito deste módulo; não alterar o módulo de faturação.
9. **Notificações**: duas opções — **in-app** e **email**; o utilizador decide nas suas
   preferências; o gestor/administrador pode definir os valores por omissão da equipa.
   Lembretes antes do início dos blocos.
10. **Revisão diária**: planeado vs real por bloco; concluir tarefa; continuar amanhã;
    adiar (sem alterar o estatuto da tarefa); decisões pedidas no fim do dia.

Fora do âmbito: pagamentos/faturação, integrações de calendário externas, app nativa,
convidados externos, marcação pública de reuniões.

## 2. Modelo de dados (Prisma)

Novos enums:

- `PlanBlockType`: `TASK`, `MEETING`, `FOCUS`, `BREAK`, `PERSONAL`, `ROUTINE`, `UNAVAILABLE`
- `PlanBlockVisibility`: `BUSY`, `DETAILS` (default `BUSY`)
- `SchedulePrivacy`: `BUSY`, `DETAILS` (default `BUSY`)

Novos modelos:

- **`PlanBlock`**
  - `id`, `title` (obrigatório), `notes?`, `type`, `startAt`, `endAt`, `allDay=false`
  - `taskId?` (N:1 Task, `onDelete: SetNull`), `projectId?` (N:1 Project, `SetNull`)
  - `userId?` (pessoa a quem o bloco está atribuído), `createdById?` (quem criou)
  - `teamId?` (equipa, quando aplicável)
  - `visibility` (BUSY/DETAILS; só visível em equipa se a política da equipa permitir)
  - `recurrenceRule?` (texto normalizado: `DAILY`, `WEEKDAYS`, `WEEKLY`,
    `CUSTOM:1,3,5` onde 0=domingo…6=sábado), `recurrenceUntil?`, `seriesId?`
  - índices: `[userId, startAt, endAt]`, `[teamId, startAt, endAt]`, `[taskId]`, `[seriesId]`
- **`ScheduleSettings`** (por utilizador, `userId` único)
  - `timezone` default `Europe/Lisbon`
  - `workWeek` JSON: `{ mon: [{ start: "09:00", end: "18:00" }], ... }` com chaves
    `mon,tue,wed,thu,fri,sat,sun`; dias sem janelas estão desativados.
  - `bufferMinutes` default `5`, `defaultBlockMinutes` default `60`
- **`Notification`**
  - `id`, `userId`, `type`, `title`, `body?`, `link?`, `dedupeKey?` (único), `readAt?`,
    `createdAt`

Alterações a modelos existentes:

- **`Task`**: `dueAt DateTime?` (prazo); relação `planBlocks PlanBlock[]`.
- **`Team`**: `schedulePrivacy SchedulePrivacy @default(BUSY)`,
  `scheduleNotifications Json?` (`{ inApp: true, email: false, reminderMinutes: 10 }`).
- **`TimerSession`**: `planBlockId String?` (N:1 `PlanBlock`, `onDelete: SetNull`) para
  medir o real de cada bloco.
- **`User`**: relações para `ScheduleSettings`, `PlanBlock` (assignee e criador), `Notification`.

Migração: `prisma/migrations/12_planning_agenda/migration.sql` (em produção aplicar DDL
idempotente via script, pois o contentor standalone não tem CLI Prisma).

## 3. Permissões

Novas chaves em `PERMISSION_KEYS` / `PERMISSION_LABELS`:

- `schedule.view` — “Ver agenda da equipa”
- `schedule.manage` — “Gerir agenda da equipa” (atribuir/reagendar blocos de outros,
  alterar privacidade e notificações da equipa, pedir/aplicar sugestões do conselheiro)

O `OWNER` (Administrador) tem sempre todas. Um membro pode sempre gerir os seus próprios
blocos e a sua disponibilidade. Ver agenda de equipa exige `schedule.view` (ou
`schedule.manage`/OWNER). Alterar blocos de outros membros, privacidade da equipa e
aplicar sugestões exige `schedule.manage`.

## 4. Regras de tempo, recorrência e capacidade

- Todos os instantes são guardados em UTC (`DateTime`); a UI envia/recebe ISO UTC.
  O cálculo de horas de trabalho usa o fuso de `ScheduleSettings.timezone` (helper com
  `Intl`; ver `src/lib/schedule-core.ts`).
- Janela semanal por omissão: seg–sex 09:00–18:00 (fuso `Europe/Lisbon`).
- Capacidade disponível = soma das janelas de trabalho no intervalo menos os blocos
  existentes do utilizador que ocupem tempo (incluindo reuniões, pausas, indisponível;
  os blocos privados/BUSY continuam a ocupar tempo).
- Recorrência: ao criar com `recurrenceRule` + `recurrenceUntil`, o servidor **materializa**
  as ocorrências até à data-limite (máx. 120 ocorrências; se não houver limite, 90 dias),
  todas com o mesmo `seriesId`. Editar/eliminar aceita `scope: "single" | "series"`
  (default single); `series` aplica a alteração/remoção às ocorrências futuras do mesmo
  `seriesId` a partir do bloco atual.
- Blocos sobrepostos no mesmo utilizador são permitidos (a UI resolve sobreposições em
  colunas); o conselheiro evita sobreposição.

## 5. Privacidade de equipa

- `Team.schedulePrivacy` define o nível predefinido: `BUSY` (por omissão) ou `DETAILS`.
- Ao listar a agenda da equipa para um membro que não é o dono do bloco:
  - se `team.schedulePrivacy === 'BUSY'` **ou** `block.visibility === 'BUSY'` →
    devolver `{ masked: true, title: "Ocupado", task: null, project: null, notes: null }`,
    mantendo `startAt`, `endAt`, `type` (ou tipo genérico) e `userId`.
  - só com equipa em `DETAILS` e bloco em `DETAILS` se mostram detalhes.
- O dono vê sempre os seus detalhes; o gestor/administrador altera o nível da equipa e
  vê a agenda completa para gestão de capacidade (blocos mascarados continuam a contar
  para a capacidade; o gestor vê a ocupação e, quando necessário, metadados mínimos).
- Cada bloco de equipa tem `visibility` default `BUSY`; a UI do formulário permite
  “Ocupado” ou “Detalhes visíveis para a equipa”.

## 6. APIs

Todas protegidas por sessão (`requireAuth`); erros em JSON `{ error, code? }`.

### 6.1 `/api/schedule` (GET, POST)

**GET** `?from=ISO&to=ISO` (obrigatórios; máx. 62 dias; default UI: semana atual):
devolve para o utilizador autenticado:

```json
{
  "range": { "from": "...", "to": "..." },
  "blocks": [{
    "id": "...", "title": "...", "notes": null, "type": "TASK", "startAt": "...", "endAt": "...",
    "allDay": false, "taskId": "...", "projectId": "...",
    "projectName": "...", "clientName": "...", "taskName": "...", "taskCompleted": false,
    "userId": "...", "assigneeName": "...", "createdById": "...", "teamId": null,
    "visibility": "BUSY", "recurrenceRule": null, "recurrenceUntil": null, "seriesId": null,
    "actualSeconds": 0, "plannedSeconds": 3600
  }],
  "tasks": [{
    "id": "...", "name": "...", "projectId": "...", "projectName": "...", "clientName": "...",
    "estimatedSeconds": 7200, "accumulatedSeconds": 0, "dueAt": null, "completed": false,
    "teamId": null, "plannedSecondsInRange": 3600
  }],
  "settings": { "timezone": "Europe/Lisbon", "workWeek": {...}, "bufferMinutes": 5,
                "defaultBlockMinutes": 60, "notifications": {"inApp":true,"email":false,"reminderMinutes":10} },
  "stats": { "plannedSeconds": 0, "actualSeconds": 0, "availableSeconds": 0, "overCapacity": false }
}
```

- `tasks`: tarefas acessíveis ao utilizador (próprias e de equipas de que é membro com
  `tasks.view`), não concluídas e não escondidas, até 200; `plannedSecondsInRange` é a
  soma dos blocos do utilizador com esse `taskId` no intervalo.
- `actualSeconds` por bloco: soma de `TimerSession.durationSeconds` com
  `planBlockId = bloco` e `status = COMPLETED`.
- `stats.availableSeconds`: capacidade calculada no intervalo; `overCapacity` =
  `plannedSeconds > availableSeconds`.
- **POST** corpo:
```json
{
  "title": "Preparar relatório", "notes": null, "type": "TASK",
  "startAt": "ISO", "endAt": "ISO", "allDay": false,
  "taskId": null, "projectId": null, "teamId": null,
  "userId": null, "visibility": "BUSY",
  "recurrenceRule": null, "recurrenceUntil": null
}
```
  - `userId` por omissão = utilizador autenticado. Se `userId` indicar outro membro:
    exige `schedule.manage` na equipa indicada (`teamId` obrigatório) e que o alvo seja
    membro dessa equipa.
  - Com `taskId`, verifica `tasks.edit`/`tasks.view` na tarefa? Pelo menos acesso à
    tarefa (`canActOnResource` com `tasks.view`); deriva `projectId` se ausente; se
    `teamId` ausente usa o da tarefa/projeto.
  - Valida `endAt > startAt`, duração até 24h por bloco (além de recorrência).
  - Cria bloco(s) (com materialização de recorrência) e devolve `201 { blocks: [...] }`.
  - Auditoria: `schedule.block.create`.

### 6.2 `/api/schedule/[blockId]` (GET, PUT, PATCH, DELETE)

- Carrega bloco; verifica permissão: dono/`userId === sessão` ou `schedule.manage` na
  equipa do bloco; visão de equipa mascarada para outros.
- **PUT/PATCH** aceita os campos do POST (todos opcionais) + `scope?: "single"|"series"`.
  - `series`: atualiza este e os blocos futuros do mesmo `seriesId` (campos de horário
    deslocam por diferença? regra simples: aplica novos `title/type/visibility/teamId`
    e, se `startAt/endAt` fornecidos, recalcula cada ocorrência mantendo a duração e
    a hora local; documentar na implementação). Mínimo aceitável: atualizar campos
    não-horários em todos os futuros e o horário apenas neste bloco, indicando na resposta.
  - impede mover bloco para utilizador sem permissão; valida datas; auditoria
    `schedule.block.update`.
- **DELETE** `?scope=single|series` (default single): remove bloco (ou futuros do
  `seriesId`); auditoria `schedule.block.delete`. Devolve `{ success: true, deleted: n }`.

### 6.3 `/api/schedule/settings` (GET, PUT)

- **GET**: devolve `{ settings: { timezone, workWeek, bufferMinutes, defaultBlockMinutes,
  notifications: { inApp, email, reminderMinutes } }, teams: [{ id, name, role,
  canManage, schedulePrivacy, scheduleNotifications }] }` (equipas do utilizador).
- **PUT**: aceita `timezone?`, `workWeek?`, `bufferMinutes?`, `defaultBlockMinutes?`;
  valida horas `HH:MM`, janelas fim > início, até 6 janelas/dia; valida timezone IANA
  (via `Intl.DateTimeFormat`).
- Preferências de notificação usam também `User.notifications` estendido; ver §7.
  `PUT /api/schedule/settings` pode aceitar `notifications: { inApp, email,
  reminderMinutes }` e gravar em `User.notifications` (chaves `scheduleInApp`,
  `scheduleEmail`, `scheduleReminderMinutes`) mantendo as restantes preferências.

### 6.4 Agenda de equipa

**GET `/api/schedule/team?teamId=...&from=ISO&to=ISO`**

- Membro da equipa com `schedule.view` ou `schedule.manage` (OWNER passa).
- Devolve:
```json
{
  "team": { "id", "name", "schedulePrivacy", "scheduleNotifications", "canManage": true },
  "range": {"from","to"},
  "members": [{
    "id", "name", "email", "avatarUrl", "role",
    "settings": { "timezone", "workWeek", "bufferMinutes", "defaultBlockMinutes" },
    "capacitySeconds": 0, "plannedSeconds": 0, "actualSeconds": 0,
    "blocks": [/* blocos do membro no intervalo, mascarados conforme §5; inclui
                  actualSeconds, taskId? etc. O dono/gestor conforme política */],
    "tasks": [/* tarefas incompletas do membro/equipa relevantes para planeamento */]
  }],
  "tasks": [/* tarefas da equipa não concluídas (até 200) para o conselheiro/atribuição */],
  "notifications": { "inApp": true, "email": false, "reminderMinutes": 10 }
}
```
- Incluir todos os blocos dos membros no intervalo (pessoais e de equipa); mascarar
  quando o observador não é o dono e a política/bloco exigir BUSY. O gestor/OWNER vê
  detalhes? Regra: para gestão, campos de título/tarefa continuam mascarados segundo
  §5 **excepto** blocos de equipa que ele próprio criou; a UI de gestão usa capacidade
  e tarefas sugeridas. (O dono do bloco vê os seus detalhes.)
- **PUT `/api/teams/[teamId]/schedule`** (ou PUT `/api/schedule/team/settings`):
  gere `schedulePrivacy` (`BUSY|DETAILS`) e `scheduleNotifications`
  (`{inApp,email,reminderMinutes}`); requer `schedule.manage` ou OWNER; valida; auditoria
  `team.schedule.settings`. (Implementar no caminho `/api/schedule/team` PUT com
  `teamId` no corpo, para manter um único contrato com a UI; ver plano de agentes.)

### 6.5 Conselheiro (gestor) — `/api/schedule/advisor` e `/api/schedule/advisor/apply`

**POST `/api/schedule/advisor`** corpo `{ teamId, from, to, memberIds? }`; exige
`schedule.manage`/OWNER. Regras:
- calcula janelas livres de cada membro (horário de trabalho − blocos existentes,
  respeitando buffer), dentro de `[from,to]` e só a partir de agora;
- ordena tarefas da equipa não concluídas por `dueAt` (mais cedo primeiro; sem prazo no
  fim), depois `estimatedSeconds` maior; tarefas já planeadas descontam blocos existentes
  (`remaining = max(30min, estimativa − planeado no intervalo)`; sem estimativa = 60min);
- distribui por membros equilibrando carga (maior tempo livre primeiro), criando blocos
  de até 120 min, snap de 15 min, sem sobrepor;
- devolve `{ range, generatedAt, proposals: [{ id, taskId, taskName, projectName,
  memberId, memberName, startAt, endAt, durationSeconds, reason }], warnings: string[] }`.
  `warnings`: sobrecarga de membros, tarefas sem espaço, tarefas com prazo em risco.
- Não grava nada.

**POST `/api/schedule/advisor/apply`** corpo `{ teamId, proposals: [{ taskId?, title?,
memberId, startAt, endAt, type?, notes?, visibility? }] }`; exige `schedule.manage`.
Valida cada proposta (membro da equipa, datas, tarefa da equipa ou título), cria
`PlanBlock` com `teamId`, `createdById=sessão`, `userId=memberId`,
`visibility` default da política; devolve `{ blocks, applied: n }`; auditoria
`schedule.advisor.apply`.

### 6.6 Notificações

- `GET /api/notifications?unread=1&limit=30` — notificações do utilizador (mais recentes);
  `PATCH /api/notifications/[id]` `{ read: true }`; `PATCH /api/notifications` `{ all: true }`.
- `POST /api/cron/schedule-reminders` (GET/POST; protegido por `CRON_SECRET` como
  `/api/cron/content-publish`): procura blocos cujo início está entre agora e
  agora + `reminderMinutes` máx. (60); para cada bloco, calcula preferências efetivas
  (`User.notifications` → fallback `Team.scheduleNotifications` → defaults in-app true,
  email false, 10 min); cria `Notification` in-app com `dedupeKey = "block-reminder:{id}:{min}"`
  e envia email via `sendMail`/`mailLayout` se `email`; devolve contagens. Evitar duplicar
  lembretes; janela de tolerância ±1 minuto; não criar para blocos do passado.
- Preferências em `src/lib/notifications.ts`: `DEFAULT_PREFS` ganha
  `scheduleInApp: true`, `scheduleEmail: false`, `scheduleReminderMinutes: 10`; `readPrefs`
  normaliza; `readSchedulePrefs(user, team?)` helper para o cron/API; o endpoint existente
  `/api/account/preferences` continua a funcionar e aceita as novas chaves.

## 7. Timer e bloco

- `TimerSession.planBlockId`; `/api/timer-sessions/start` aceita `planBlockId?`, valida
  bloco do utilizador com `taskId` igual e grava; `/api/timer-sessions/record` preserva
  `planBlockId` da sessão existente (ou aceita do body) e grava na sessão concluída.
- Agenda: botão “Iniciar” em blocos com tarefa chama `POST /api/timer-sessions/start`
  com `taskId` + `planBlockId`, guarda `serverSessionId` em `useTaskTimers.start(taskId,
  sessionId)` e navega para `/` (o mostrador continua a contagem; parar grava a sessão
  com `planBlockId`). O bloco mostra `actualSeconds`/progresso.

## 8. UI `/agenda` — Planificação & Agenda

- Entrada na conta (desktop e dropup mobile): `NAV_ITEMS` → “Planificação & Agenda”
  (`/agenda`, ícone `CalendarDays`), chave i18n `account.agenda` / `agenda.*`.
- Cabeçalho: título, navegação de datas (◀ Hoje ▶), alternador **Dia / Semana**,
  botão **Novo bloco**.
- Layout desktop (≥1024px): 3 zonas — esquerda “Para hoje” (tarefas incompletas,
  agendar/arrastar, prazo, estimativa vs planeado), centro timeline (dia: horas
  07–22 ou ajustado aos blocos; semana: 7 colunas), direita resumo (capacidade,
  planeado, real, barra de ocupação, aviso de sobrecarga, notificações e ações de
  revisão do dia).
- Timeline: linha “agora”; blocos posicionados por hora, cores por projeto/cliente;
  clique abre edição; clique em espaço vazio cria bloco na hora; drag & drop de tarefa
  para a timeline cria bloco (snap 15 min); botões rápidos editar/eliminar/iniciar.
- Modal de bloco: título, tipo, tarefa (opcional), projeto (auto), início/fim
  (`datetime-local`), visibilidade (Ocupado/Detalhes), recorrência (Nenhuma, Diária,
  Dias úteis, Semanal, Personalizada + até), notas, membro (se gestor em contexto de
  equipa); edição de série pergunta “Este bloco / Esta e próximas”.
- Modal/área de disponibilidade: 7 dias, ativar/desativar, janelas início/fim, fuso,
  duração por omissão, buffer; grava `/api/schedule/settings`.
- Revisão do dia: botão “Rever o dia” (ou automático após fim do dia) lista blocos com
  planeado vs real, ações: concluir tarefa, continuar amanhã (cria bloco no dia útil
  seguinte com a duração restante), adiar (sem concluir). Mostra estado vazio simpático.
- Aba **Equipa** (se o utilizador pertence a equipas com `schedule.view`/`manage`):
  seletor de equipa, agenda por membro/dia com ocupação e blocos mascarados, resumo de
  capacidade; para `schedule.manage`: botão “Pedir sugestões ao conselheiro”, lista de
  propostas editáveis (membro, início/fim, checkbox), “Aplicar selecionadas”; botão
  “Definições da equipa” (privacidade BUSY/DETAILS; notificações predefinidas);
  indicador de permissões.
- Mobile (<1024px): timeline do dia compacta com swipe entre dias, “Agora/Seguinte”,
  lista “Para hoje” em baixo; botões grandes; sem overflow horizontal; segue tokens do
  design system (`surface-card`, `pill-track`, `btn-accent`, `var(--accent)`, etc.).
- i18n: todas as novas strings em `dictionaries.ts` PT/EN; pt é fallback; overrides da
  administração continuam a funcionar.

## 9. Tarefas: prazo (`dueAt`)

- `Task.dueAt DateTime?`; APIs de tarefas (POST/PUT) aceitam `dueAt` ISO ou null;
  `/api/workspace/tasks` aceita opcional; `TaskRecord`/`WorkspaceTask` incluem `dueAt`.
- Página Tarefas: campo “Prazo” (`datetime-local`) no formulário; lista mostra prazo
  (e destaca atraso); usado na fila “Para hoje” da agenda e pelo conselheiro.

## 10. Fases e estado

| Fase | Âmbito | Estado |
|---|---|---|
| PA-0 | Docs, decisões, schema/migração, permissões | ✅ |
| PA-1 | `schedule-core` (tempo, capacidade, recorrência, privacidade) + APIs bloco/settings/equipa | ✅ |
| PA-2 | Integração tarefas (`dueAt`) + timer/bloco | ✅ |
| PA-3 | Conselheiro (geração + aplicar) | ✅ |
| PA-4 | Notificações in-app/email + cron de lembretes + UI | ✅ |
| PA-5 | UI `/agenda` (pessoal + equipa) e ligação na conta | ✅ |
| PA-6 | Validação: tsc/build, 40 testes API locais, UI 1280×900/390×844, revisão visual | ✅ (revisão estática 120B VL aplicada) |
| PA-7 | Deploy Umbrel + timer de lembretes + migração produção | ✅ (`30029f6`; timer `focustime-schedule-reminders` ativo; smoke produção OK) |

## 11. Agentes Nemotron e política de pausa

Os agentes correm via `hermes chat` com `--provider custom --base-url` apontando a um
gateway local (`setup/nemotron-gateway.mjs`) que **serializa e atrasa cada pedido ao
endpoint NVIDIA NIM entre 4 e 10 segundos** (aleatório), evitando bloqueios de taxa.

| Agente | Modelo | Âmbito | Ficheiros (escopo) |
|---|---|---|---|
| A | `nvidia/nemotron-3.5-super-vl-120b-a12b` | APIs de blocos, definições e agenda de equipa + privacidade (substituiu o 550B, que não respondeu no NIM) | `src/app/api/schedule/route.ts`, `[blockId]/route.ts`, `settings/route.ts` |
| B | `nvidia/nemotron-3.5-lightning-30b-a3b` | Notificações in-app/email, preferências, cron de lembretes | `src/lib/notifications.ts`, `src/app/api/account/preferences/route.ts`, `src/app/api/notifications/**`, `src/app/api/cron/schedule-reminders/route.ts` |
| C | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | Conselheiro de planeamento (cálculo e aplicar) | `src/lib/schedule-advisor.ts`, `src/app/api/schedule/advisor/**` |
| D | `nvidia/nemotron-3.5-super-vl-120b-a12b` | Revisão visual/acessibilidade/cópia da UI `/agenda` (screenshots) | relatório de QA (sem escritas) |

*Nota de execução: `nvidia/nemotron-3-ultra-550b-a55b` aparece em `/v1/models` mas não respondeu
(timeout >90 s, inclusive em pedidos mínimos) durante a execução; o papel A foi assumido pelo
120B VL. O 120B apenas texto não existe no `/v1/models`; o 120B VL é usado no papel A e na
revisão visual D.*

O agente principal (DeepSeek Flash) implementa schema, `schedule-core`, UI `/agenda`,
integrações, i18n, docs e validação final. Entre pedidos aos Nemotron, o gateway garante
pausa de 4–10 s; os workers correm em segundo plano com âmbitos de ficheiros disjuntos.
Validação final: `npx tsc --noEmit`, `npm run build`, revisão de logs/diffs, testes API
(local + produção) e screenshots 1280×800 / 390×844.

## 12. Critérios de aceitação

- Criar/editar/eliminar blocos (pessoal e equipa), multi-blocos por tarefa, recorrência
  materializada e scope single/series; validações de datas/horas; auditoria.
- Capacidade e sobrecarga corretas nos resumos; privacidade BUSY/DETAILS aplicada em
  todas as respostas de equipa; gestor altera privacidade e notificações da equipa.
- Conselheiro gera propostas sem gravar; aplicar cria blocos atribuídos; permissões
  verificadas; warnings úteis.
- Notificações in-app e email com preferências por utilizador e fallback de equipa;
  cron idempotente (dedupeKey).
- Tarefas com prazo; timer a partir do bloco grava `planBlockId` e aparece no real.
- `/agenda` funcional em desktop e mobile, PT/EN, sem erros de tipos/build; revisão
  visual 120B VL aplicada ou justificada.
- Documentação (`FUNCIONALIDADES.md`, `ROADMAP.md`, este ficheiro) atualizada.
