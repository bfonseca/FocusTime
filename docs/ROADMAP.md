# Roadmap — FocusTime

Atualizado a **2026-12-14** após fecho das respostas ao relatório de congruências.
Estado detalhado das funcionalidades existentes: [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md).

**P0** = bloqueia receita/uso real ou integridade de dados · **P1** = produto/retenção · **P2** = polimento.
Esforço: **S** (≤1 dia) · **M** (2–4 dias) · **L** (semana+).

## Decisões fechadas (2026-12-14)

- **Limites:** tarefas, projetos e clientes são totais por conta (não por projeto/cliente). Matriz canónica: Grátis 3/1/1, Pessoal 5/5/5, Pessoal+ ilimitado, Equipas ilimitado + 5 membros (admin incluído), Equipas+ membros ilimitados. Criação/importação livres; acima do limite bloqueiam os IDs mais altos (paywall 402). Modelos: `limits.templates` é sim/não; criar livre, planos sem modelos têm todos os modelos bloqueados.
- **Relatórios:** cabeçalho com 3 cartões (Tarefas | Projetos | Clientes), cada um com horas e valor (A). É o único relatório das contas grátis; contas pagas veem detalhe por tarefa/projeto/cliente (cliente só com totais, sem listagem de registos); personalizáveis (Pessoal+) permitem período, filtros, profundidade e agrupamento. Grátis vê as opções com paywall.
- **Exportação:** CSV/PDF em todos os relatórios; botões visíveis para todos, paywall para quem não tem `exportData`.
- **Valor/hora:** precedência Cliente → Projeto → Tarefa → Equipa → Utilizador (utilizador ganha a tudo). O valor apresentado é o cobrado (IVA incluído); o resto é despesa.
- **Faturação:** estado derivado dos registos de tempo (cada sessão pode ser faturada com nº/data); tarefa/projeto podem ficar parcialmente faturados e continuam a aceitar novos registos. Registos faturados não podem ser editados nem eliminados; tarefa/projeto faturados só podem ser escondidos. Administrador pode dar permissão ao gestor; ações ficam em log de auditoria. A emissão/relatório de faturação fica como “em breve”.
- **Equipas:** 3 papéis — Administrador (dono, controlo total e permanente), Gestor, Utilizador. Permissões granulares atribuídas pelo administrador; o gestor pode delegar nos utilizadores apenas se o administrador permitir. Todos podem ter qualquer permissão concedida.
- **Templates:** partilhados pela equipa; criados apenas por administrador e gestor (se o administrador der permissão).
- **Stripe:** conta em modo teste ligada; criar produtos/preços, checkout, webhooks, portal e gestão na conta e administração.
- **Apagar conta:** base de dados espelho separada; recuperação durante 12 meses, sem acesso aos dados por terceiros; email livre para nova conta; ao criar nova conta com o mesmo email, perguntar se quer eliminar a antiga agora ou aguardar os 12 meses.
- **Dados anónimos:** ficam apenas no dispositivo e são limpos a cada refresh; a importação ocorre apenas no registo/login. Textos legais ficam alinhados com este comportamento.
- **Fallback de preços:** alinhado com a BD (a BD é a fonte de verdade).

## Fases

### F0 — Fundações de dados e regras (P0)

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F0-1 | P0 | Schema: `hourlyRate` em Client/Project/Task/Team/User; faturação em TimerSession; `hidden` em Client/Project/Task/TimerSession; `permissions` em TeamMember; AuditLog | Migração aplicada; build e tipos limpos | M | ✅ 2026-12-14 |
| F0-2 | P0 | Lib de permissões e precedência de valor/hora | Funções puras testadas; Administrador sempre passa | S | ✅ 2026-12-14 |
| F0-3 | P0 | Auditoria de ações sensíveis (faturação, esconder, eliminações, permissões) | Registo com ator, entidade, antes/depois, data | S | ✅ 2026-12-14 |
| F0-4 | P0 | Proteção de registos faturados | API bloqueia edição/eliminação; `hidden` disponível; testes | M | ✅ 2026-12-14 |
| F0-5 | P0 | Produtos/preços Stripe e IDs na BD | 4 produtos + 8 preços em teste; IDs guardados e visíveis no Admin | S | ✅ 2026-12-14 |
| F0-6 | P0 | Stripe: checkout, portal, webhook, sincronização de tier | Teste end-to-end em modo teste | L | 🟡 Código + webhook + portal configurados; checkout/portal devolvem URL; falta concluir um pagamento real no browser |
| F0-7 | P0 | Corrigir fallback de preços, dados anónimos no refresh e textos de sincronização | Código/textos alinhados com as decisões | S | ✅ 2026-12-14 |

### F1 — Relatórios e exportação (P0/P1)

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F1-1 | P0 | Página `/reports` com 3 cartões de totais (horas/valor por Tarefas, Projetos, Clientes) | Grátis e pagos veem cabeçalho; `—` sem valor/hora | M | ✅ 2026-12-14 |
| F1-2 | P0 | Relatórios pagos: por tarefa; por projeto (agrupado por tarefa); por cliente (agrupado por projeto/tarefa, só totais) | Paywall para grátis; Pessoal vê detalhe; dados corretos | L | ✅ 2026-12-14 |
| F1-3 | P0 | Relatórios personalizáveis (Pessoal+): período, filtros, agrupamento, profundidade | UI + API; gating por `customReports` | L | ✅ 2026-12-14 |
| F1-4 | P0 | Exportação CSV/PDF em todos os relatórios | Botões para todos; paywall sem `exportData`; ficheiros válidos | M | ✅ 2026-12-14 |
| F1-5 | P1 | Opção “Faturação” nos relatórios com modal “ainda não disponível” | Consistente com estado do produto | S | ✅ 2026-12-14 |

### F2 — Gestão, valor/hora e faturação (P0/P1)

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F2-1 | P0 | Páginas de Clientes, Projetos e Tarefas (CRUD completo) | Listagem, criação, edição, esconder; filtros e estados | L | ✅ 2026-12-14 |
| F2-2 | P0 | Valor/hora em Cliente/Projeto/Tarefa/Equipa/Utilizador com precedência | UI e API; relatórios usam precedência; testes | M | ✅ 2026-12-14 (inclui valor/hora no perfil) |
| F2-3 | P0 | Faturação: marcar sessões, nº/data, estado derivado, bloquear edição/eliminação, esconder | API protegida; auditoria; UI nas páginas de gestão | L | ✅ 2026-12-14 |
| F2-4 | P1 | Página de Modelos: guardar como modelo, listar, editar, usar | Partilhados na equipa; permissões admin/gestor | M | ✅ 2026-12-14 |
| F2-5 | P1 | Página de Equipas/Utilizadores: convites, papéis, matriz de permissões e delegação | Admin total; gestor delega se permitido; limite de lugares | L | ✅ 2026-12-15 (inclui seletor de equipa em clientes/projetos/tarefas) |
| F2-6 | P1 | Página Conta: perfil, password, plano, assinaturas, apagar conta | Integrada com Stripe e arquivo 12 meses | M | ✅ 2026-12-14 |

### F3 — Eliminação de conta e arquivo (P0)

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F3-1 | P0 | Base de dados espelho separada (`focustime_archive`) | Serviço/BD criada e migrável; isolada da principal | M | ✅ 2026-12-14 (BD + tabela `archived_accounts`) |
| F3-2 | P0 | Pedido de apagamento: mover tudo para arquivo, libertar email, recuperação 12 meses | Teste de recuperação e de nova conta com o mesmo email | L | ✅ 2026-12-14 (testado com dados pessoais e de equipa) |
| F3-3 | P1 | Expiração automática aos 12 meses (job/cron) | Dados eliminados após prazo; registo de execução | S | ✅ 2026-12-15 (systemd user timer diário 03:30 UTC; linger ativo; execução testada) |
| F3-4 | P1 | UI de recuperação de conta antiga e escolha ao registar | Fluxo claro para eliminar agora ou aguardar | M | 🟡 Login recupera com password antiga; escolha no registo implementada; falta teste E2E com Turnstile |

### F4 — Conteúdo, legal e qualidade (P1/P2)

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F4-1 | P1 | Substituir placeholders legais (`[NOME]`, `[NIF]`, etc.) | Páginas legais prontas a publicar | S | ⏳ |
| F4-2 | P2 | Decidir/atualizar artigo “Plano do dia em 3 tarefas” | Discussão registada; artigo alinhado | S | 🟡 Texto atualizado (PT/EN) a clarificar que é sugestão de método; artigo continua inativo até publicação |
| F4-3 | P2 | Roadmap público (Funcionalidades/Novidades) atualizado | Sem promessas desatualizadas | S | 🟡 Novidades PT/EN atualizadas em rascunho; revisão/publicação manual pendente |
| F4-4 | P2 | Offline real, multi-dispositivo em tempo real, acessibilidade, e2e | Continuação do roadmap anterior | L | ⏳ |

### F5 — Administração (P0/P1/P2)

Estado atual: existe apenas o gestor de conteúdo (`/admin`: blocos, publicidade, preços, campanhas, traduções, blog, FAQ, páginas, suporte e newsletters) e uma página isolada de subscrições (`/admin/subscriptions`), sem navegação, sem gestão de utilizadores, sem pagamentos e sem visão global.

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F5-1 | P0 | Navegação de administração + visão geral | Barra comum em todas as páginas; KPIs (utilizadores por plano, MRR/ARR, subscrições ativas, equipas, horas/registos, tickets abertos) e atalhos | M | ✅ 2026-12-14 |
| F5-2 | P0 | Gestão de utilizadores | Listar/pesquisar/filtrar por plano, estado e subscrição; detalhe (uso, equipas, datas); editar nome/plano/valor-hora/email verificado; suspender/reativar login; enviar reset de password; auditoria | L | ✅ 2026-12-14 |
| F5-3 | P0 | Pagamentos e faturação (Stripe) | Lista de pagamentos/faturas em direto (valor, estado, data, cliente); resumo de receita/MRR; link para Stripe; filtro por estado/período | L | ✅ 2026-12-14 |
| F5-4 | P0 | Subscrições centralizadas na administração | Link na navegação; cancelar/reativar existentes; ver estado Stripe, período e plano; auditoria | S | ✅ 2026-12-14 |
| F5-5 | P1 | Inbox de suporte dedicada | Tickets com filtro por estado/data/email; responder e fechar; histórico; marcar como lido | M | ✅ 2026-12-14 |
| F5-6 | P1 | Newsletter: subscritores e campanhas | Lista/contagem de subscritores por preferência, exportação CSV, estado de envios | M | ✅ 2026-12-14 |
| F5-7 | P1 | Equipas (visão administração) | Listar todas as equipas, dono, membros, plano e uso; ver/remover membros com cuidado e auditoria | M | ✅ 2026-12-15 (remoção de membros com auditoria) |
| F5-8 | P1 | Auditoria (UI) | Consultar logs com filtros por ator/ação/entidade/data; paginação; exportação CSV | M | ✅ 2026-12-14 |
| F5-9 | P1 | Arquivo de contas eliminadas | Ver contas arquivadas, data de expiração, restaurar ou purgar antes do prazo; ligado a F3 | M | ✅ 2026-12-14 |
| F5-10 | P2 | Diagnóstico e definições | Estado de SMTP, Stripe, Turnstile, ADMIN_EMAILS; teste de email; links para portal Stripe e backups | S | ✅ 2026-12-15 (`/admin/settings`; segredos nunca expostos) |
| F5-11 | P2 | Dados pessoais / GDPR | Exportar dados de um utilizador e registo de pedidos de eliminação | M | ✅ 2026-12-15 (exportação JSON em `/api/admin/users/[userId]/export`; pedidos em `/admin/users`) |
| F5-12 | P2 | Publicação de conteúdo e menus | Ativar/desativar em lote, revisão de rascunhos, páginas legais no menu e agendamento | M | ✅ 2026-12-15 (lote/rascunhos/agendamento + `/api/cron/content-publish`; páginas legais já no menu) |

### Plano de execução paralela (2026-12-14)

Prioridade de implementação antes dos testes intensivos: **F5-1/F5-2/F5-3/F5-4 → F2-2/F2-3/F2-4/F2-5 → F2-6/F3 → F1-5/F5-5..F5-9 → F4 (depende de dados legais do utilizador)**.

- **Nemotron 550B (nvidia/nemotron-3-ultra-550b-a55b):** F5-1 (shell/overview), F5-2 (users), F5-3 (payments), F2-3 (UI de faturação), F2-4 (templates).
- **Nemotron 30B (nvidia/nemotron-3.5-lightning-30b-a3b / nano-omni-30b):** F5-5/F5-6 (suporte/newsletter), F5-7/F5-8 (equipas/auditoria), F2-6 parcial (perfil/valor-hora).
- **Nemotron 120B VL (nvidia/nemotron-3.5-super-vl-120b-a12b):** QA visual das páginas novas com screenshots e revisão de layout/cópia. O endpoint NVIDIA não expõe um 120B apenas texto; o VL é usado para esse papel e para revisão assistida.
- **DeepSeek Flash:** F2-5 (aplicar permissões e plano efetivo da equipa nas APIs), F3 (arquivo/eliminação/recuperação), integração, revisão de segurança, testes E2E (Stripe/portal) e validação final.

## Estado anterior (mantido)

Já concluídos: P0-3 migrações, P0-5 backup, P1-2 limites por tier, P1-3 planos +, P2-4 i18n.
Editor Tiptap: P0-6 em progresso; P1-9/P1-10/P2-9/P2-10 pendentes.

## F6 — Mobile e UX (2026-12-15)

- Menu superior escondido em mobile (`< lg`), mantendo o desktop.
- Dock inferior com o estilo `surface-nav` flutuante/arredondado e 5 itens: Início, Estilos, Mais, Suporte, Conta.
- Dropdown de opções de layout (Estudo/Tema/Fundo/Idioma) no dock, a abrir para cima.
- Link “Administração” no menu de conta apenas para emails em `ADMIN_EMAILS` (`isAdmin` devolvido por `/api/auth/me`).
- Inputs híbridos nos formulários de tarefas, projetos, modelos, tarefa rápida e modal do cronómetro; lista numa linha `Projeto | Tarefa`.
- SEO/JSON-LD, páginas legais e estados vazios mantidos.

## F7 — Tempo, mobile e traduções (2026-12-15)

- Tarefas concluídas não aceitam novos registos; iniciar contagem ou adicionar tempo pede reabertura (permissão `tasks.edit`). Conclusão bloqueada enquanto houver contagens em curso.
- Sessões em curso registadas no servidor com heartbeat (20s); em equipas, qualquer membro vê a conclusão bloqueada.
- Página **Tarefas**: botão “Registos” por tarefa para criar registos manuais (data + hora início/fim), editar e eliminar registos (cronómetro, pomodoro e manuais). Registos faturados ficam bloqueados; permissão `time.record`; ações auditadas.
- Traduções: modelo `Translation` (locale+chave), overrides editáveis em **Administração → Traduções** (PT/EN) sem deploy, com pesquisa e “Repor original”.
- Haptic leve nos controlos em mobile + som de clique opcional em Opções de layout (desligado por omissão); iOS não suporta Vibration API.
- Wake Lock em fullscreen enquanto a contagem corre (re-adquire ao voltar ao ecrã).

### F8 — Planificação & Agenda (2026-12-16)

Especificação completa: [`PLANIFICACAO-AGENDA.md`](./PLANIFICACAO-AGENDA.md).
Decisões: plano híbrido timeline + “Para hoje”; blocos com hora completa; vários blocos
por tarefa; conselheiro sugere e o gestor aceita/altera/aplica; sem integrações de
calendário por agora; privacidade da equipa BUSY por omissão; recorrência; faturação
fora do âmbito; notificações in-app + email; nome **Planificação & Agenda**.

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| PA-0 | P0 | Schema/migração (`PlanBlock`, `ScheduleSettings`, `Notification`, `Task.dueAt`, `TimerSession.planBlockId`, privacidade/notificações da equipa) + permissões `schedule.view`/`schedule.manage` | Migração aplicada; tipos limpos | M | ✅ 2026-12-16 |
| PA-1 | P0 | Núcleo de tempo (`schedule-core`): horas de trabalho, capacidade, recorrência materializada, privacidade | Funções puras testadas | M | ✅ 2026-12-16 |
| PA-2 | P0 | APIs de blocos e definições (`/api/schedule`, `[blockId]`, `settings`) | CRUD, validações, permissões, auditoria | L | ✅ 2026-12-16 |
| PA-3 | P0 | API de agenda de equipa e privacidade (BUSY/DETAILS) e notificações da equipa | Mascaramento correto; gestor altera definições | M | ✅ 2026-12-16 |
| PA-4 | P0 | Conselheiro de planeamento (`/api/schedule/advisor`, `/apply`) | Sugestões sem gravar; aplicar valida e cria blocos | L | ✅ 2026-12-16 |
| PA-5 | P1 | Notificações: preferências in-app/email por utilizador e equipa, API e cron de lembretes | Dedupe; email/in-app; preferências efetivas | M | ✅ 2026-12-16 |
| PA-6 | P1 | Integração com tarefas (`dueAt` API + UI) e timer/bloco (`planBlockId`) | Prazo editável; iniciar no bloco grava real | M | ✅ 2026-12-16 |
| PA-7 | P0 | UI `/agenda` (Dia/Semana, Para hoje, timeline, modal de bloco, disponibilidade, revisão do dia) | Funcional desktop/mobile; PT/EN | L | ✅ 2026-12-16 |
| PA-8 | P1 | UI equipa: agenda por membro, conselheiro editável, privacidade e notificações | Permissões respeitadas; aplicar sugestões | L | ✅ 2026-12-16 |
| PA-9 | P1 | Validação final: tsc/build, 40 testes API locais, browser 1280×800/390×844, revisão visual | Sem erros; screenshots revistos | M | ✅ 2026-12-16 (40/40 testes API; UI desktop/mobile + produção; 120B VL revisão estática aplicada — Escape/backdrop, touch targets, overflow semana mobile, copy, aria-label) |
| PA-10 | P1 | Deploy Umbrel + migração de produção + timer de lembretes | Health 200; features testadas em produção | M | ✅ 2026-12-16 (`30029f6`; migração aplicada; smoke API/UI produção OK; timer systemd `focustime-schedule-reminders` ativo) |

**Agentes Nemotron (pausa 4–10 s entre pedidos via gateway local):**
- 120B VL (`nvidia/nemotron-3.5-super-vl-120b-a12b`): APIs de blocos/definições (papel A, substituiu o 550B que não respondeu no NIM; também fez revisão estática de UX/acessibilidade).
- 30B Lightning (`nvidia/nemotron-3.5-lightning-30b-a3b`): notificações, preferências, cron e NotificationBell.
- 30B Omni reasoning (`nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`): conselheiro de planeamento.
- `nvidia/nemotron-3-ultra-550b-a55b` consta em `/v1/models` mas não respondeu (timeout >90 s); o 120B apenas texto não existe no catálogo vivo.

## F9 — API pública v1 + assistente IA local (2026-12-18)

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F9-1 | P0 | Migração `15_api_keys` + chaves pessoais (hash, âmbitos, revogação) e UI em Conta | Criar/listar/revogar; chave só mostrada uma vez | M | ✅ 2026-12-18 |
| F9-2 | P0 | API pública `/api/v1` (`me`, clientes, projetos, modelos, from-template, tarefas, registos) + OpenAPI 3.1 + `/docs/api` | Bearer/X-API-Key; limites/paywall; 401 sem chave; docs públicos | L | ✅ 2026-12-18 |
| F9-3 | P0 | Assistente local `/assistant` + `/api/assistant/chat` + `/api/assistant/confirm` | Pergunta dados em falta; proposta; confirmação antes de criar; projeto + tarefas | L | ✅ 2026-12-18 |
| F9-4 | P0 | Contentor de inferência interno no `docker-compose.override.yml` (`assistant` + `assistant-init`, volume persistente) | Sem porta pública; modelo `qwen3.5:0.8b`; app comunica por DNS interno | M | ✅ 2026-12-18 |
| F9-5 | P0 | QA local + build + deploy Umbrel + migração de produção | tsc/build limpos; QA browser/API; health 200; produção validada | M | ✅ 2026-12-18 (`9feac28`; migração `15_api_keys` aplicada; contentor `assistant` + modelo `qwen3.5:0.8b`; API v1/keys/docs e fluxo do assistente com confirmação validados em produção) |
| F9-6 | P0 | Pesquisa na FAQ/páginas/blog + respostas fiéis + listagem real de projetos + criação de tarefas no assistente | Perguntas da FAQ respondem com texto da FAQ e fonte; artigos coincidentes com conteúdo real; listar projetos não mostra menu; criar tarefa pede tarefa/projeto e confirma | L | ✅ 2026-12-18 (`796e81f`; testado em produção com `qwen3.5:0.8b`: FAQ/filtros/iPhone 0,3 s, projeto de artigo, fluxo de tarefa com confirmação; API v1 e projeto por modelo sem regressão) |
| F9-7 | P0 | Painel flutuante global persistente + navegação guiada + ações cliente/projetos e N tarefas + aliases + fila 0.8B | Conversa sobrevive à navegação; opções selecionáveis de cliente; projeto novo+2 tarefas, 2 tarefas em projeto existente, cliente+2 projetos com/sem modelo; botão de ação destaca alvo; aliases respondem com FAQ; fila configurável | L | ✅ 2026-12-18 (`372f789`; QA local + produção com conta temporária removida; painel/persistência/destaque verificados em browser 1280×800 e 390×844; `tsc`/build limpos) |
| F9-8 | P1 | 4 variações por pergunta da FAQ em PT e EN no campo de aliases (35+35 perguntas) | 140 aliases PT + 140 EN; consultas por variação devolvem a FAQ correta + fonte em ~0,3 s | M | ✅ 2026-12-18 (`86cd2bb`; limite de aliases por item corrigido de 20 para 500; testado em produção com 6 variações PT/EN) |
| F9-9 | P0 | Assistente inicia Pomodoro com tempos pedidos + respostas determinísticas para foco/ajuda | «Inicia/Podes iniciar um pomodoro com 15 minutos + 2 de pausa» define 15/2, arranca Pomodoro (mesmo noutra página) e confirma; contagem ativa não é interrompida; «Como inicio tempo de foco?» e «Como inicio uma sessão de estudo?» respondem sem exigir conta/projeto/modelo; «consegues ajudar?» é estável | M | ✅ 2026-12-18 (`40000a2`; QA local + produção; browser 1280×900 e 390×844 sem overflow; `tsc`/build limpos) |
| F9-10 | P0 | Associar Pomodoro a uma tarefa com seleção filtrada cliente → projeto → tarefa | Pedido de Pomodoro pergunta cliente (opções), depois só projetos desse cliente, depois só tarefas por concluir desse projeto, e arranca com a tarefa associada; Pomodoro grava sessão `POMODORO` na tarefa ao parar; tarefa sobrevive a reload; `sem tarefa` inicia livre; validação de cliente/projeto/tarefa/bloqueios no servidor | L | ✅ 2026-12-18 (`16ae49d`; QA local + produção com cliente/projetos/tarefas temporários; browser 1280×950; sessão `POMODORO|COMPLETED` registada na tarefa; QA removida; `tsc`/build limpos) |
| F9-11 | P0 | Ajuda guiada multilingue, relatórios em cascata, pausa sem música com avisos, fullscreen sem assistente e proteção de registos sem tarefa | «mostra-me como/ajuda-me a/show me how/ayúdame…» abrem e destacam o alvo certo; em dúvida perguntam com opções; relatórios com cliente→projeto→tarefa e URL filtrado; pausa silenciosa com sinais aos 30/20/10/5/4/3/2/1 s; assistente escondido em ecrã inteiro; tarefa/projeto com registos devolvem 409 em vez de deixar sessões sem tarefa | L | ✅ 2026-12-18 (`1e4139b`; QA local + produção; browser 1280×900; osciladores do ambiente estáveis na pausa e +1 aos 30 s e +1 aos 20 s; relatório filtrado por URL mostrou Design/Website/ACME; QA removida; `tsc`/build limpos) |

## Sequência ativa

1. ~~F0 (schema, permissões, proteções, Stripe base, correções).~~ ✅
2. ~~F1 (relatórios + exportação) em paralelo com F2-1/F2-2.~~ ✅
3. ~~Administração F5-1..F5-9, templates, faturação, permissões de recursos, conta/arquivo e Stripe base.~~ ✅ (com pendências P2 e E2E Stripe)
4. **Agora:** testes intensivos (browser/UI, E2E Stripe com pagamento em modo teste, fluxo de registo/arquivo com Turnstile, equipas com 5 membros e permissões, revisão visual com Nemotron 120B VL).
5. **Em falta:** testes E2E Stripe/Turnstile, F4-1 legal (dados do utilizador), revisão/publicação dos rascunhos de conteúdo e F4-4 (offline/tempo real/acessibilidade/E2E).
