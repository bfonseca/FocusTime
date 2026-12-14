# Roadmap — FocusTime

Atualizado a **2026-12-14** após fecho das respostas ao relatório de congruências.
Estado detalhado das funcionalidades existentes: [`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md).

**P0** = bloqueia receita/uso real ou integridade de dados · **P1** = produto/retenção · **P2** = polimento.
Esforço: **S** (≤1 dia) · **M** (2–4 dias) · **L** (semana+).

## Decisões fechadas (2026-12-14)

- **Limites:** tarefas por projeto; projetos por cliente; clientes por conta. Matriz canónica: Grátis 3/1/1, Pessoal 5/5/5, Pessoal+ ilimitado, Equipas ilimitado + 5 membros (admin incluído), Equipas+ membros ilimitados.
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
| F0-6 | P0 | Stripe: checkout, portal, webhook, sincronização de tier | Teste end-to-end em modo teste | L | 🟡 Código + webhook criados; falta E2E do portal/checkout |
| F0-7 | P0 | Corrigir fallback de preços, dados anónimos no refresh e textos de sincronização | Código/textos alinhados com as decisões | S | ✅ 2026-12-14 |

### F1 — Relatórios e exportação (P0/P1)

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F1-1 | P0 | Página `/reports` com 3 cartões de totais (horas/valor por Tarefas, Projetos, Clientes) | Grátis e pagos veem cabeçalho; `—` sem valor/hora | M | ✅ 2026-12-14 |
| F1-2 | P0 | Relatórios pagos: por tarefa; por projeto (agrupado por tarefa); por cliente (agrupado por projeto/tarefa, só totais) | Paywall para grátis; Pessoal vê detalhe; dados corretos | L | ✅ 2026-12-14 |
| F1-3 | P0 | Relatórios personalizáveis (Pessoal+): período, filtros, agrupamento, profundidade | UI + API; gating por `customReports` | L | ✅ 2026-12-14 |
| F1-4 | P0 | Exportação CSV/PDF em todos os relatórios | Botões para todos; paywall sem `exportData`; ficheiros válidos | M | ✅ 2026-12-14 |
| F1-5 | P1 | Opção “Faturação” nos relatórios com modal “ainda não disponível” | Consistente com estado do produto | S | ⏳ |

### F2 — Gestão, valor/hora e faturação (P0/P1)

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F2-1 | P0 | Páginas de Clientes, Projetos e Tarefas (CRUD completo) | Listagem, criação, edição, esconder; filtros e estados | L | ✅ 2026-12-14 |
| F2-2 | P0 | Valor/hora em Cliente/Projeto/Tarefa/Equipa/Utilizador com precedência | UI e API; relatórios usam precedência; testes | M | 🟡 APIs/páginas para cliente/projeto/tarefa/equipa; falta UI do valor no utilizador |
| F2-3 | P0 | Faturação: marcar sessões, nº/data, estado derivado, bloquear edição/eliminação, esconder | API protegida; auditoria; UI nas páginas de gestão | L | 🟡 API de faturação e proteções; falta UI para marcar sessões |
| F2-4 | P1 | Página de Modelos: guardar como modelo, listar, editar, usar | Partilhados na equipa; permissões admin/gestor | M | ⏳ |
| F2-5 | P1 | Página de Equipas/Utilizadores: convites, papéis, matriz de permissões e delegação | Admin total; gestor delega se permitido; limite de lugares | L | 🟡 Página/APIs de equipa; falta aplicar permissões nas APIs de clientes/projetos/tarefas |
| F2-6 | P1 | Página Conta: perfil, password, plano, assinaturas, apagar conta | Integrada com Stripe e arquivo 12 meses | M | 🟡 Página de subscrição; falta perfil/password/apagar conta |

### F3 — Eliminação de conta e arquivo (P0)

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F3-1 | P0 | Base de dados espelho separada (`focustime_archive`) | Serviço/BD criada e migrável; isolada da principal | M | ⏳ |
| F3-2 | P0 | Pedido de apagamento: mover tudo para arquivo, libertar email, recuperação 12 meses | Teste de recuperação e de nova conta com o mesmo email | L | ⏳ |
| F3-3 | P1 | Expiração automática aos 12 meses (job/cron) | Dados eliminados após prazo; registo de execução | S | ⏳ |
| F3-4 | P1 | UI de recuperação de conta antiga e escolha ao registar | Fluxo claro para eliminar agora ou aguardar | M | ⏳ |

### F4 — Conteúdo, legal e qualidade (P1/P2)

| ID | P | Item | Critério de aceitação | Esf. | Estado |
|---|---|---|---|---|---|
| F4-1 | P1 | Substituir placeholders legais (`[NOME]`, `[NIF]`, etc.) | Páginas legais prontas a publicar | S | ⏳ |
| F4-2 | P2 | Decidir/atualizar artigo “Plano do dia em 3 tarefas” | Discussão registada; artigo alinhado | S | ⏳ |
| F4-3 | P2 | Roadmap público (Funcionalidades/Novidades) atualizado | Sem promessas desatualizadas | S | ⏳ |
| F4-4 | P2 | Offline real, multi-dispositivo em tempo real, acessibilidade, e2e | Continuação do roadmap anterior | L | ⏳ |

## Estado anterior (mantido)

Já concluídos: P0-3 migrações, P0-5 backup, P1-2 limites por tier, P1-3 planos +, P2-4 i18n.
Editor Tiptap: P0-6 em progresso; P1-9/P1-10/P2-9/P2-10 pendentes.

## Sequência ativa

1. ~~F0 (schema, permissões, proteções, Stripe base, correções).~~ ✅
2. ~~F1 (relatórios + exportação) em paralelo com F2-1/F2-2.~~ ✅
3. **Agora:** E2E Stripe (checkout/portal/webhook + configurar Customer Portal), UI de faturação nas páginas, aplicar permissões nas APIs de clientes/projetos/tarefas, Templates, Conta (perfil/password/apagar) e arquivo 12 meses.
4. F3 (eliminação de conta + base espelho) e F4 (legal/qualidade).
5. Nota: `git push` do commit `8cbc314` ficou pendente de aprovação do utilizador; deploy já foi feito por rsync/rebuild.
