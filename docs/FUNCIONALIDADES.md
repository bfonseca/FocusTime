# focustime — funcionalidades, regras e roadmap

Documento único de referência do produto: **o que está construído**, **as regras que decidimos** e
**o que falta, por prioridade**. Se o comportamento mudar, muda-se aqui primeiro.

Produção: `https://focustime.ileve.com.pt` (Umbrel `192.168.1.106`, Docker).
Repositório: `github.com/bfonseca/FocusTime`. Sandbox de experiências: `bfonseca/FocusTimeLAB`
(as features chegam aqui por port manual, ver `docs/aistudio-ports.md`).

Última revisão: 2026-12-16.

---

## 0. Estado num relance

| Área | Estado | Nota |
|---|---|---|
| Cronómetro + pomodoro | ✅ | uma contagem por utilizador (a nova pára a anterior) |
| Notas nas contagens | ✅ | `TimerSession.note`; sugestões pesquisáveis por tarefa/equipa; editável em registos manuais |
| Continuidade offline/PWA | ✅ | contagens persistidas (localStorage + sessão no servidor), retomada noutro dispositivo, fila de registos offline |
| Dropdowns/teclado mobile | ✅ | menus em portal/fixed com flip e VisualViewport; modais `dvh`; inputs 16px (sem zoom iOS) |
| Progresso por estimativa | ✅ | barras em tarefas/projetos (gradiente → verde sólido aos 100%; vermelho proporcional acima da estimativa); estimativa do projeto com fallback para a soma das tarefas |
| Som e volume | ✅ | ambiente generativo completo (acordes, baixo, melodia pentatónica, reverb, eco, ruído) só enquanto o cronómetro/pomodoro/timer de tarefa está a contar e com som ligado; para ao pausar/parar; ícone abre barra vertical de volume (0–100%, `ft_sound_volume`); master gain/compressor/lowpass, curva `vol²` e `setTargetAtTime`; em fullscreen som + sair ficam no canto superior direito; recuperação de AudioContext no iOS (`suspended`/`interrupted`/`closed`) em cada gesto, `visibilitychange`, `pageshow` e `focus` |
| SEO, pesquisa e IA | ✅ | `robots.txt`, `sitemap.xml`, `llms.txt`, JSON-LD (Organization/WebSite/SoftwareApplication/BlogPosting/WebPage), OG/Twitter, canonical e blog renderizado no servidor |
| Agenda mobile | ✅ | arrasto de tarefas por toque (manter premido + auto-scroll), filtro por projeto na lista, modais em portal com rodapé de ações sempre visível e campos início/fim lado a lado |
| Mostradores (4) | ✅ | Digital, Flip, Analógico, Orbital; por defeito Digital/cronómetro |
| Tarefas + plano do dia | ✅ | linhas compactas, play/stop, filtros por projeto/cliente; prazo (`dueAt`) |
| Planificação & Agenda | ✅ | timeline + “Para hoje”, blocos, recorrência, equipa, conselheiro, notificações; `dueAt` (ver §3A) |
| Sessões de tempo | ✅ | `TimerSession` na BD para contas; local (localStorage) no anonimato |
| Autenticação | ✅ | email/password + JWT em cookie |
| Anúncios + gating por tier | 🟡 | lógica pronta; faltam IDs reais do AdSense |
| Stripe / planos pagos | 🟡 | 5 planos definidos e editáveis; falta o checkout |
| Relatórios | ❌ | página inexistente |
| Clientes / equipas | 🟡 | clientes na BD com NIF, morada de faturação e contactos opcionais; equipas sem UI |
| Templates / Conta | ❌ | entradas de menu desactivadas |
| PWA / iOS | ✅ | safe areas, install prompt, ícones |
| Design system (3 estudos × 2 temas) | ✅ | tokens + menu de layout unificado |
| i18n (pt/en) | ✅ | dicionários + sobreposições na BD |
| Área de administração | ✅ | blocos, anúncios, preços, campanhas, traduções, blog, suporte |
| Páginas públicas | ✅ | funcionalidades, blog, preços, suporte |
| Migrations + backup da BD | ✅ | baseline versionada e dump diário no Umbrel |
| Importação de dados locais | ✅ | modal ao entrar: adicionar aos existentes ou criar novos |
| Limites de plano | ✅ | totais por conta na BD; criação/importação livres; itens acima do limite (IDs mais altos) bloqueados com paywall |

Legenda: ✅ feito · 🟡 parcial · ❌ não iniciado.

---

## 1. Modelo de negócio

| Nível | Registo | Publicidade | Notas |
|---|---|---|---|
| Anónimo | não | sim | Experimenta tudo; os registos vivem no dispositivo (localStorage) e só entram na conta se o utilizador aceitar |
| Grátis | sim | sim | 3 tarefas, 1 projeto, 1 cliente (totais da conta) |
| Pessoal | sim | **não** | 5 tarefas, 5 projetos, 5 clientes, relatórios |
| Pessoal+ | sim | **não** | + exportação e faturação por cliente |
| Equipas | sim | **não** | + até 5 membros e relatórios de equipa |
| Equipas+ | sim | **não** | + membros ilimitados e permissões |

Limites (fonte única na BD: **Admin → Preços**, `ContentItem` type `pricing`, campos `limits.*`;
`src/lib/tiers.ts` é apenas fallback de emergência):

- O servidor lê os limites por `resolveTierLimits()` (`src/lib/tier-limits.ts`, cache 10 s,
  invalidado em cada escrita de conteúdos no admin).
- `/api/tiers/limits?tier=X` e `/api/pricing` também leem a BD.
- O cliente usa `fetchTierLimits(tier)` com cache 10 s; `invalidateTierLimitsCache()` após importação.
- **Tarefas e projetos são totais por conta** (não por projeto nem por cliente); clientes também são
  total por conta.

| Limite | Grátis | Pessoal | Pessoal+ | Equipas | Equipas+ |
|---|---|---|---|---|---|
| Tarefas (total da conta) | 3 | 5 | ∞ | ∞ | ∞ |
| Projetos (total da conta) | 1 | 5 | ∞ | ∞ | ∞ |
| Clientes (total da conta) | 1 | 5 | ∞ | ∞ | ∞ |
| Membros | — | — | — | 5 | ∞ |
| Relatórios | ❌ | ✅ | ✅ | ✅ | ✅ |
| Templates | ❌ | ✅ | ✅ | ✅ | ✅ |
| Exportação | ❌ | ❌ | ✅ | ❌ | ✅ |
| Faturação | ❌ | ❌ | ✅ | ❌ | ✅ |

*(Valores por omissão em `tiers.ts`; podem ser alterados no Admin → Preços e entram em vigor automático.)

Regra de anúncios: **as zonas publicitárias só desaparecem para contas com tier pago**
(qualquer tier diferente de `FREE`). Anónimo e `FREE` vêem anúncios; em fullscreen o anúncio
do cartão é escondido (modo de foco imersivo).

Tiers no schema (`UserTier`): `FREE`, `PERSONAL`, `PERSONAL_PLUS`, `TEAM`, `TEAM_PLUS`
(migração `5_tiers_plus`). Stripe está previsto nas envs mas o checkout ainda não foi feito.

**Acima do limite:** é sempre permitido criar clientes, projetos e tarefas e importar dados, mesmo
que o total ultrapasse o plano. Quando o total de um tipo excede o limite, ficam **bloqueados os IDs
mais altos** (os itens mais recentes), mantendo-se acessíveis os IDs mais baixos até perfazer o
limite. Um item bloqueado não pode ser acedido, alterado, eliminado, usado em contagens de tempo
nem colocado em blocos da agenda: qualquer tentativa devolve `402 OVER_LIMIT_PAYWALL` e abre o modal
de paywall. Apagar itens dentro do limite (ou mudar de plano) desbloqueia imediatamente os restantes.
O cronómetro livre continua utilizável; o aviso de excesso aparece numa **modal fechável** (com
ligação a `/pricing`), no máximo **uma vez a cada 2 horas** por dispositivo
(`ft_overlimit_modal_v1` em `localStorage`, com `lastShownAt`).

**Modelos:** o campo `limits.templates` é sim/não. Criar modelos é sempre permitido. Se o plano
efetivo não incluir modelos, todos os modelos existentes ficam bloqueados (paywall ao tentar abrir,
usar, editar ou eliminar) e os novos nascem bloqueados; ao mudar para um plano com modelos ficam
automaticamente acessíveis.

---

## 2. Cronómetro, pomodoro e mostradores

- Dois modos: **cronómetro** (contagem crescente) e **pomodoro** (contagem decrescente configurável).
- **Pomodoro configurável:** botão de definições junto aos controlos permite alterar **tempo de foco**
  (1–180 min) e **descanso** (1–60 min), guardados no cookie `ft_pomodoro_settings` (sem BD). Ao fim
  do foco, o tempo é gravado e arranca automaticamente o **descanso** (mostrador indica “Descanso”);
  ao fim do descanso volta ao foco. Pausar/retomar, reiniciar, descartar e terminar descanso estão
  disponíveis; a fase (`focus`/`break`) é preservada no snapshot local.
- É possível arrancar sem tarefa. Ao parar sem tarefa, abre o modal **“Associar tempo a uma tarefa”**;
  o tempo nunca se perde. O modal pode ser **fechado sem descartar** (X ou Escape), ficando a
  contagem em pausa para retomar, reiniciar ou descartar.
- O modal pede o nome da tarefa com **autocomplete das tarefas existentes** (filtra à medida que se
  escreve, mostra nome + cliente/projeto) e o projeto com a mesma sugestão. Escolher uma tarefa da
  lista associa o tempo a essa tarefa; escrever um nome novo cria-a. Se o nome escrito corresponder
  a uma tarefa existente, reutiliza-a em vez de duplicar.
- **Uma contagem por utilizador:** iniciar a contagem da tarefa B **pára imediatamente** a da
  tarefa A (o tempo de A é gravado antes de parar). O mostrador principal espelha a contagem da
  **tarefa selecionada**; o botão ⏹ do mostrador pára e grava essa contagem.
- **Controlos sempre disponíveis** (ecrã normal e fullscreen, contagem principal ou de tarefa):
  pausar/retomar/iniciar, parar e guardar, **reiniciar contagem** e **descartar**; a nota da contagem
  é um campo compacto ao lado do nome da tarefa.
- Mostradores: **Digital** (7 segmentos, por defeito em cronómetro), **Flip Clock**, **Analógico**,
  **Orbital**. Todas as cores vêm dos tokens do tema — nunca cores fixas.
- Fullscreen: esconde o menu do topo, esconde anúncio e dock, escala o mostrador para ocupar a área
  disponível (cálculo em JS, até 4×); controlos de som e **Sair** ficam juntos no canto superior direito.
- O fundo ambiente anima enquanto há contagem a correr (própria ou de alguma tarefa).

---

## 3. Tarefas e plano do dia

Campos de tarefa: `name`, `projectName`, `clientName` (opcional), `estimatedSeconds` (opcional),
`hourlyRate` (opcional, cêntimos; se vazio usa o valor do projeto), `accumulatedSeconds`, `position`,
`completed`.

Painel lateral “O teu plano de hoje”:

- Linha compacta (≈50px): botão **play/stop**, total de tempo, **duas linhas** (nome; cliente · projeto),
  concluir e apagar.
- Play/stop na linha arranca/termina a contagem dessa tarefa; arrancar outra **fecha a anterior**;
  a tarefa passa a ser a selecionada e o mostrador principal assume-a.
- **Filtros** no topo do painel: por **projeto** e por **cliente** (o de cliente só aparece quando há
  clientes, ou seja, em contas de equipa/empresa).
- Zona publicitária entre o cabeçalho do plano e a lista (escondida em contas pagas).
- O cartão do mostrador **não acompanha a altura do plano** (alinhamento `items-start`).

---

## 3A. Planificação & Agenda (2026-12-16)

Módulo novo “Planificação & Agenda” (especificação em
[`PLANIFICACAO-AGENDA.md`](./PLANIFICACAO-AGENDA.md)).

- Plano diário híbrido: fila “Para hoje” + timeline de blocos com início/fim; vista
  Dia e Semana; arrastar tarefas para a timeline ou agendar por modal.
- Uma tarefa pode ter vários blocos; recorrência (diária, dias úteis, semanal,
  personalizada) materializada com série; scope “este bloco”/“esta e próximas”.
- Disponibilidade semanal, capacidade e aviso de sobrecarga; planeado vs real por bloco
  a partir dos registos com `planBlockId`; revisão do dia (concluir/continuar amanhã/adiar).
- Equipas: agenda por membro, privacidade configurável pelo administrador/gestor (por
  omissão “Ocupado”), conselheiro de planeamento que sugere atribuições e horários e o
  gestor aceita, altera e aplica; permissões `schedule.view` e `schedule.manage`.
- Notificações in-app e email com preferências por utilizador e valores por omissão da
  equipa; cron de lembretes antes do início dos blocos.
- Tarefas passam a ter prazo (`dueAt`).
- Fora do âmbito: integrações Google/Apple/Outlook e faturação (em pausa).

## 4. Registos de tempo (modelo de dados)

Decisão: **tabela própria de sessões**, não somar diretamente no campo da tarefa.
Cada sessão guarda `startedAt`, `completedAt`, `durationSeconds`, `taskId`, `userId`, `type`
(`stopwatch`/`pomodoro`), `status` (`running`/`paused`/`completed`/`discarded`) e `pomodoroCycle`.
O `accumulatedSeconds` da tarefa é um atalho de leitura para a UI, mas a fonte de verdade são as
sessões (necessário para relatórios por período e por cliente).

**Clientes (dados de faturação):** além do nome, a tabela `Client` tem campos opcionais `taxId`
(NIF/NIPC/VAT), morada estruturada (`addressLine1`, `addressLine2`, `postalCode`, `locality`,
`city`, `district`, `country`), `email`, `phone` e `socialNetworks`; só o nome é obrigatório.
País em dropdown (lista ISO completa, Portugal por omissão), distrito em dropdown quando o país é
Portugal, validação de código postal PT (`0000-000`) e genérica nos restantes. A morada legacy
`billingAddress` foi migrada para as duas linhas (`14_client_user_billing_fields`).

**Utilizador:** o perfil (`/account`) tem os mesmos campos opcionais de identificação fiscal
(`taxId`), contactos (`phone`, `socialNetworks`; o email é o da conta) e morada fiscal estruturada
(os mesmos sete campos de morada), com o mesmo componente de morada e validação.

**Nota da contagem:** o campo opcional de nota fica ao lado do seletor de tarefas (dropdown
“Tarefa”), em ecrã normal e em fullscreen, com dimensão compacta.

---

## 5. Design system

- Três estudos visuais: **Essencial**, **Frost**, **Liquid**; cada um com tema **Claro** e **Escuro**.
- Tudo por tokens (`--bg-canvas`, `--bg-card`, `--bg-card-subtle`, `--border-subtle`, `--accent`,
  `--flip-surface`, `--safe-area-*`, …) aplicados via `data-study` + `data-theme`. Sem cores hardcoded.
- Tipografia carregada por `@import` no CSS — **nunca** `next/font/google` (parte o build Docker).
- Um único **menu de layout** no cabeçalho, só com ícone, que junta estudo, tema e fundo
  (dinâmico/estático). O antigo botão flutuante do canto inferior direito foi removido.
- Fundos ambientes com movimento (blobs no Frost/Liquid, gradiente no Essencial), com amplitude
  generosa para aproveitar o ecrã e a mesma cadência (~8–12 s).

---

## 6. Navegação e conta

Menu principal (desktop): **Início · Funcionalidades · Blog · Preços · Suporte**, cada um com página
própria. O que é do utilizador (relatórios, equipa, projetos, tarefas, templates, conta) vive só no
dropdown da conta — não ocupa espaço na barra.

Mobile: dock com quatro posições — **Início**, **Mais** (dropup com Funcionalidades, Blog, Preços),
**Suporte** e **Conta** (dropup com as mesmas opções da conta do desktop, ou Login/Registar).

Páginas públicas: `/features`, `/blog` (lista + `/blog/[slug]`), `/pricing` (lê os planos da
administração) e `/support` (formulário que cria um pedido no separador Suporte do admin).

Além destas, a administração cria **páginas próprias** (`/<slug>`), que aparecem — ou não — no menu
conforme a configuração de cada uma.

A própria página **Funcionalidades** (`/features`) já é conteúdo gerido na administração
(`type=page`, `key=features`): o layout fixo com os seis cartões fica apenas como fallback, para o caso
de a página ser apagada da base de dados.

- Cabeçalho **sticky** em desktop/tablet/mobile; o conteúdo passa por baixo e o cabeçalho ganha
  superfície (blur + borda) quando a página está rolada.
- À direita: menu de layout (ícone), **Login** e **Register**. Com sessão iniciada passam a um avatar
  com menu: Relatório, Equipa, Projetos, Tarefas, Templates, Conta, Logout.
  Templates e Conta estão desactivados (“em breve”) até existirem as páginas.
- Autenticação por email/password contra `/api/auth/{login,register,logout,me}` (JWT em cookie).
  O registo/login já não migra nada sozinho: se existirem registos no dispositivo, o utilizador
  decide na modal (§16).
- Dock inferior em mobile (<1024px) com Foco, Tarefas, Projetos, Equipa, Relatórios.

---

## 7. PWA / iOS

- `viewport-fit=cover` + variáveis `--safe-area-*`; o cabeçalho desce abaixo da Dynamic Island em
  modo standalone, com fallback por `body.pwa-standalone` (para WebKit antigo).
- Dock inferior respeita `safe-area-inset-bottom`.
- Manifest com `id`, `scope`, `display: standalone`, ícones 192/512 maskable, apple-touch-icon e
  `apple-mobile-web-app-capable` (Safari antigo).
- Convite a instalar: só em mobile/tablet, nunca em standalone, dispensa guardada em
  `localStorage.hideInstallPrompt`; instruções de Partilhar no iOS e `beforeinstallprompt` no Android.
- Service worker: network-first nas navegações. **Atenção:** em `next dev` também regista — limpar
  registo e caches antes de validar UI em desenvolvimento.

---

## 8. Scroll e movimento

- Scroll **elástico** estilo iOS (rubber band) na página e em blocos `[data-elastic]`, com resistência
  progressiva, tecto de ~110px e retorno animado. Desligado em `prefers-reduced-motion` e no toque em
  iOS (lá o bounce é nativo).
- `overscroll-behavior` para não competir com pull-to-refresh do browser.

---

## 9. Publicidade

- Componente `AdUnit` (AdSense responsivo) usado em `main`, `sidebar` e `feed`, e em `ContentBody`
  (topo/fundo/meio e blocos de publicidade do editor). O antigo `AdSenseBanner` foi removido.
- Uma única unidade responsiva por zona (sem unidades duplicadas escondidas por CSS): o anúncio adapta-se
  à largura do contentor; em mobile as colunas empilham e o anúncio ocupa a largura toda.
- Reserva de espaço com `min-height` medido pela largura/proporção do slot (`ratio` configurável na
  administração) e `overflow: visible`; nunca há altura fixa que corte anúncios mais altos. O carregamento
  é lazy (IntersectionObserver, 200 px de margem) e a etiqueta «Publicidade» está sempre visível.
- Gating central por tier (`useIsPaidUser`), bloco `ads` e estado ativo dos slots: utilizadores pagos ou
  com publicidade desligada não veem anúncios em nenhuma zona (incluindo blocos inline do editor).
- Slots configuráveis em Administração → Publicidade (`clientId`, `slotId`, formato, posição, proporção).
  Se todos os itens de publicidade da BD estiverem desativados, não são ressuscitados defaults de env.

---

## 9A. SEO, motores de pesquisa e IA

- `robots.txt` (rota Next): permite o site público, bloqueia `/admin`, `/api/`, conta e áreas privadas
  (tarefas, projetos, agenda, relatórios, etc.); lista explicitamente os principais crawlers de IA
  (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended, CCBot, …) com as mesmas regras e
  aponta o sitemap.
- `sitemap.xml` dinâmico: páginas estáticas públicas, páginas CMS ativas e artigos de blog publicados
  (com `lastModified` quando disponível).
- `llms.txt`: resumo legível por LLMs com páginas principais, blog e notas para agentes de IA.
- URLs por idioma: português sem prefixo (`/`, `/features`, `/pricing`, `/support`, `/blog`, `/blog/[slug]`, `/[slug]`)
  e inglês com prefixo `/en` (`/en`, `/en/features`, …). O middleware reescreve `/en/...` para a mesma rota interna
  sem mudar o URL visível, e o locale do servidor vem do URL (não do cookie) nas páginas públicas.
- `hreflang` (`pt-PT`, `en`, `x-default`) e `canonical` próprios em cada página/artigo, nos dois idiomas;
  `og:url`/`og:locale` também variam com o idioma. O `sitemap.xml` inclui os dois URLs por página com
  `xhtml:link` alternates; o `robots.txt` bloqueia também as áreas privadas com prefixo `/en`.
- Seletor de idioma (menu de aspeto): nas páginas públicas navega para o URL equivalente no outro idioma
  (`/features` ↔ `/en/features`), preservando query/hash; nas páginas da app continua a trocar só o texto
  (cookie `ft_locale`). Links internos do cabeçalho, dock, blog, páginas CMS e conteúdo rico são prefixados
  automaticamente com `/en` quando aplicável.
- Chaves de conteúdo importadas com sufixo `-pt`/`-en` são normalizadas para o slug base (ex.: `features-pt`/`features-en`
  servem `/features` e `/en/features`), pelo que os novos conteúdos EN ficam disponíveis no URL inglês quando ativados.
- Metadados: `metadataBase`, `canonical`, Open Graph/Twitter com imagem por omissão
  (`/uploads/og-focustime.png`), e campos `metaTitle`/`metaDescription`/`keywords` do CMS quando
  preenchidos; `/pricing`, `/support`, `/features`, `/[slug]`, `/blog` e `/blog/[slug]` têm metadata
  própria.
- Dados estruturados JSON-LD: `Organization`, `WebSite`, `SoftwareApplication` (raiz), `WebPage`
  (páginas CMS), `BlogPosting` + `BreadcrumbList` (artigos) e `Blog` (lista).
- `/blog` e `/blog/[slug]` passaram a ser renderizados no servidor (conteúdo no HTML inicial, não só
  via fetch no cliente), com imagem de topo/capa e galeria do CMS.
- As imagens do conteúdo vêm dos campos `heroImage`/`coverImage`/`gallery` e dos `<img>` no corpo;
  esses campos e os de SEO estão editáveis na Administração (Páginas/Blog).

---

## 10. Stack e operação

- Next.js 15 App Router, TypeScript, Tailwind v4, zustand, Prisma + PostgreSQL.
- Deploy: rsync para o Umbrel + `docker compose up -d --build app`; BD publicada em `5433` para
  operações de manutenção a partir da máquina local.
- Schema aplicado com `prisma db push` (não há histórico de migrations — a usar `migrate` quando o
  modelo estabilizar).
- Regra de ouro: **port manual** das features do LAB, nunca `cherry-pick`.

---

## 11. Internacionalização

- Idiomas: **pt** (por omissão) e **en**. Dicionários em `src/i18n/dictionaries.ts`.
- O idioma escolhe-se no **menu de layout** e fica em cookie (`ft_locale`); na primeira visita
  sugere-se inglês a quem tem o browser em inglês.
- `useI18n()` devolve `t('chave', { vars })`; o provider (`I18nProvider`) carrega **sobreposições**
  de `/api/i18n/[locale]` — ou seja, textos editáveis na administração **sem novo deploy**.
- Datas e números seguem o idioma (`pt-PT` / `en-GB`).
- Preferências de visualização (estudo, tema, movimento e **mostrador**) ficam em `localStorage`,
  com ou sem conta: `tempo_studio_study`, `tempo_studio_theme`, `tempo_studio_motion`,
  `tempo_studio_watchface`.
- Nova string: acrescentar a chave em `dictionaries.ts` (pt + en) e usar `t('...')`. Se for editável
  por marketing, o admin já a apanha na lista de chaves.

---

## 12. Contas, email e notificações

- **Registo com confirmação**: ao criar conta é enviado um **código de 6 dígitos** (15 min de validade,
  5 tentativas). Sem confirmar não há sessão; o login num email por confirmar devolve o passo de
  verificação. O código é enviado por SMTP (`SMTP_HOST/PORT/USER/PASS`, `MAIL_FROM` no `.env`). Sem SMTP
  configurado em produção o registo responde 503 em vez de criar contas inacessíveis.
- **Preferências de contacto** em `/account`: newsletter, novas funcionalidades, campanhas e respostas a
  tickets. Cada email de campanha/newsletter leva um link assinado de cancelamento
  (`/api/notifications/unsubscribe?token=…`), que desliga aquela preferência num clique.
- **Suporte**: com sessão iniciada o email vem preenchido e bloqueado e o ticket fica associado à conta.
  A administração responde dentro do ticket e a resposta segue por email (respeitando a preferência
  “respostas a pedidos de suporte”).
- **Newsletters** (administração): assunto + texto, botão “Enviar aos subscritores” envia só a quem tem a
  preferência ativa e fica registado o último envio.

---

## 13. Área de administração

- URL: **`/admin`**. Acesso restrito aos emails de `ADMIN_EMAILS` (env, separados por vírgula);
  a API `/api/admin/*` devolve 403 sem sessão válida de administrador. O gating de sessão é feito
  uma única vez em `src/app/admin/layout.tsx`; as páginas assumem que o utilizador já é admin.
- **Layout do backoffice**: barra lateral agrupada em desktop (≥1024 px) e dock inferior em
  mobile (<1024 px, com folha do grupo escolhido); o tema claro/escuro e o estudo seguem as
  preferências do utilizador (sem tema fixo no backoffice). Componentes partilhados em
  `src/components/admin/ui/` (`AdminShell`, `AdminPageHeader`, `AdminToolbar`, `AdminTable` com
  modo cartões em mobile, `StatusBadge`, `AdminFormSection`, `SaveBar`, `ConfirmDialog`, `Notice`,
  `EmptyState`, `AdminField`) e primitivas `.admin-*` scoped a `.admin-root`.
- **Grupos do menu** (`src/components/admin/adminNav.ts`): Conteúdo (Páginas, Blog, FAQ, Blocos
  da UI, Publicidade, Campanhas, Preços, Traduções), Pessoas e receita (Utilizadores,
  Subscrições, Pagamentos, Equipas), Comunicação (Suporte, Newsletter) e Sistema (Visão geral,
  Auditoria, Arquivo, Definições). Os tipos de conteúdo abrem diretamente em
  `/admin?type=page`, `/admin?type=blog`, etc.
- Um único gestor de conteúdo genérico (`ContentItem`) com separadores:
  | Separador | Para quê |
  |---|---|
  | Blocos da UI | ligar/desligar header, hero, mostradores, plano, anúncios, convite, dock |
  | Publicidade | `clientId`/`slotId` por zona (banner, sidebar) e ligar/desligar |
  | Preços | planos com preço, periodicidade e tier (limites automáticos; sem lista manual de vantagens) |
  | Campanhas | faixa promocional com datas de início/fim |
  | Páginas | mini CMS de páginas próprias |
  | Blog | artigos (slug, título, resumo, corpo) |
  | FAQ | perguntas frequentes da página de suporte |
  | Traduções | sobreposição de qualquer chave por idioma |
- **Conteúdo expansível (FAQ):** em qualquer página, artigo ou FAQ, `H4` é uma pergunta
  clicável e `H5` é o marcador invisível do início da resposta; o conteúdo entre o `H5` e o
  próximo `H2`/`H3`/`H4` fica escondido até abrir. Na FAQ, o conteúdo legado com `H2` de grupo e
  `H3` de pergunta continua a ser convertido automaticamente em acordeão.
- **Suporte** e **Newsletter** deixaram o gestor de conteúdo e têm páginas próprias em
  `/admin/support` e `/admin/newsletter`: o Suporte responde/fecha tickets no diálogo de detalhe;
  a Newsletter gere subscritores, campanhas (criar/editar/apagar) e envia campanhas com
  confirmação no diálogo.
- Botão **“Criar predefinições”** cria os blocos e zonas de anúncio por omissão (idempotente).

### Páginas e blog (mini CMS)

O separador **Páginas** cria páginas em `/<slug>`; o **Blog** alimenta `/blog`. Ambos partilham o
mesmo editor, com língua (pt/en), título, entrada, conteúdo, imagem de topo, estilo, posição no menu
e política de publicidade. A imagem pode ser carregada do computador (até 4 MB, png/jpg/webp/avif/gif,
guardada em `/uploads` num volume Docker) ou indicada por URL.

- **Estilos**: normal, largo, centrado e herói (imagem grande com título sobreposto). No painel do
  admin, em desktop, o editor tem coluna principal (conteúdo) e coluna lateral de cartões
  (Publicação, Identificação, Aparência, Imagem, SEO, Zona de perigo); na lista de registos
  escolhe-se um item e a seleção limpa-se ao mudar de tipo. Em mobile tudo fica numa coluna com
  secções em acordeão (Conteúdo e Publicação abertas, as restantes fechadas) e `SaveBar` em baixo,
  no lugar do dock.
- **Formulário**: todos os tipos de conteúdo usam o mesmo `ContentField`/`AdminField` e o mesmo
  padrão de campos (colunas estáticas `SPAN_CLASS`, sem classes Tailwind dinâmicas).
- **Imagens no texto**: ao clicar numa imagem aparece um inspetor com largura (20–100 %), alinhamento
  (esquerda/centro/direita/cheio) e “texto ao lado” (a imagem flutua e o texto contorna).
  Guarda-se no markup como `![alt](url){align=left width=35 wrap=1}`.
- **Blocos compostos**: `▦ grelha` (2–4 imagens) e `▥ texto+imagem` (duas colunas). Aparecem no editor
  como pré-visualização real e abrem um painel de edição ao clicar (colunas, imagens, texto, lado da
  imagem). No site são renderizados com os cartões do design system (`surface-card`).
- **Menu**: `Menu principal` acrescenta o link ao cabeçalho (desktop) e ao dropup “Mais” (mobile),
  pela ordem definida; `Sem link` deixa a página acessível apenas pelo endereço.
- **Publicidade**: sem anúncios · só nas marcas `{{ad}}` · topo e fundo · topo, meio e fundo.
  As zonas só aparecem a anónimos e contas gratuitas.
- **Editor visual (WYSIWYG)**: barra com título, subtítulo, parágrafo, lista, inserir imagem e inserir
  bloco de publicidade; a caixa tem 320 px de altura mínima e é redimensionável. O conteúdo continua
  guardado em markup simples (`## Título`, `### Subtítulo`, `- item`, `![descrição](/uploads/foto.png)`,
  `**negrito**`, `{{ad}}`), por isso é portátil e não arrasta HTML externo (colar é sempre texto simples).

**Migração para Tiptap (em curso — P0-6):**
- Substituir `RichTextEditor.tsx` (contentEditable + execCommand deprecated) por editor baseado em **Tiptap/ProseMirror**.
- Nodes customizados: `ImageBlock` (align, width, wrap), `GridBlock` (:::grid), `SplitBlock` (:::split), `AdBlock` ({{ad}}).
- Parser/serializer round-trip compatível com markup atual (##, ###, -, ![](url){attrs}, {{ad}}, :::grid, :::split).
- Toolbar: `BubbleMenu` (seleção de texto) + `FloatingMenu` (bloco vazio), design tokens Essencial/Frost/Liquid.
- Upload via `/api/admin/upload` existente.
- Opcional (P2-9): botão "Continuar com IA" via NIM Nemotron 3 Ultra.

- **Galeria**: além da imagem de topo, cada página/artigo pode ter várias imagens (carregamento múltiplo
  ou URL), mostradas em grelha no fim da página.
- Campos lado a lado no formulário (título/entrada, estilo/menu, imagem/publicidade) para uma edição compacta.
- O link **Ver página**/**Ver artigo** abre o resultado num separador novo.
- O que já está ligado à UI: blocos, campanha e zonas de anúncio. Preços, blog e suporte ficam
  guardados e prontos para as páginas públicas (roadmap P1).

---

## 14. Preços

Cada plano tem **preço mensal** e, opcionalmente, **preço anual** (valor total cobrado uma vez por ano).
A página `/pricing` mostra um comutador **Mensal / Anual**; no modo anual apresenta o equivalente mensal,
o total anual e a percentagem poupada. Tudo definido em Admin → Preços.

Cinco cartões (`sm:2 · lg:3 · xl:5`), valores atuais:

| Plano | Mensal | Anual | Destaque |
|---|---|---|---|
| Grátis | 0 € | — | — |
| Pessoal | 2,90 € | 30 € | — |
| Pessoal+ | 5,90 € | 59 € | recomendado |
| Equipas | 9,90 € | 100 € | — |
| Equipas+ | 14,90 € | 149 € | — |

Os cartões mostram apenas a lista automática de limites definida em Admin → Preços
(`limits.*`); a lista manual de vantagens (`features`) foi removida da página e do formulário.
Os rótulos refletem os totais por conta (tarefas, projetos, clientes, membros).

---

## 15. Roadmap

O roadmap por prioridade (P0/P1/P2), com estado, esforço e dependências, vive em
[`ROADMAP.md`](./ROADMAP.md). Resumo: registos na BD, limites por tier, migrações e backup
estão feitos; faltam relatórios, Stripe, páginas de gestão e equipas.

---

## 16. Dados e sincronização

**Com sessão iniciada** tudo vive na base de dados:
- `Task` (nome, estimativa, acumulado, concluída, posição) e `Project`/`Client` criados a pedido;
- cada troço de tempo fechado gera uma `TimerSession` `COMPLETED` e incrementa
  `Task.accumulatedSeconds` na mesma transação (`POST /api/timer-sessions/record`).

Consequência: as tarefas e o tempo criados no telemóvel aparecem no computador (e vice-versa),
porque ambos leem `GET /api/workspace`.

**Sem sessão** os dados ficam no dispositivo (`localStorage`, chave `tempo_anonymous_data_v2`)
e **nunca** vão para o servidor.

Ao entrar na conta, e **só se houver registos de tempo** (tarefas sem tempo não contam), aparece a
modal **“Guardar os teus registos?”**:

1. A app consulta `GET /api/account/usage` para saber o que já existe na conta.
2. Se a conta **já tem** tarefas ou registos, a modal avisa e pergunta como resolver:
   - **Adicionar aos existentes** (`mode: 'merge'`) — reutiliza projeto e cliente por nome; se já
     existir uma tarefa com o mesmo nome no mesmo projeto, **soma** o tempo e associa os registos;
   - **Criar novos** (`mode: 'new'`) — cria tarefas novas mesmo com nome igual (projetos e clientes
     continuam a ser reaproveitados para não fragmentar a organização).
3. Se a conta estava vazia, o botão é simplesmente **Guardar na conta**.
4. Em qualquer dos casos há **Agora não**: os dados ficam no dispositivo e a app mostra os da conta.

A importação **não aplica os limites do plano**. Se o resultado ficar acima do limite
(ex.: 4 tarefas num plano de 3), os dados entram todos; os itens com IDs mais altos ficam bloqueados
num estado `overLimit` (não acedidos, não editáveis, sem contagens de tempo e fora da agenda) e a
interface mostra o paywall ao tentar usá-los. Apagar itens dentro do limite ou mudar de plano
desbloqueia automaticamente (contagens atualizadas em `GET /api/account/usage`).

---

## 17. Decisões em aberto (preciso de ti)

- ~~**Preços**~~: definidos — 5 planos (ver §14), editáveis em Admin → Preços.
- **AdSense**: `ca-pub-…` e slots (banner + sidebar) — as envs estão vazias.
- **Stripe**: chaves e que produtos/preços criar.
- **Email transacional**: que provedor para recuperação de password e convites de equipa.
- ~~**Contagens simultâneas**~~: decidido — não existem; uma contagem por utilizador.

---

## 19. API pública v1

Integrações e agentes externos usam `/api/v1`, autenticados com chaves pessoais criadas em
**Conta → Chaves de API** (`Authorization: Bearer ft_live_...` ou `X-API-Key`). As chaves são
guardadas apenas como hash SHA-256, têm âmbitos `read` e `write`, podem ser revogadas e estão
limitadas à conta e ao plano efetivo (respostas `402` com `paywall: true` nos limites).

Endpoints: `GET /me`, `GET/POST /clients`, `GET/POST /projects`, `POST /projects/from-template`,
`GET /templates`, `GET/POST /tasks`, `GET /timer-sessions`.
Documentação: página pública [`/docs/api`](./API-ASSISTENTE.md) e especificação OpenAPI em `/api/v1/openapi`.

## 20. Assistente IA local

Disponível em `/assistant` (menu **Conta**). O modelo corre num contentor de inferência próprio
do stack (`assistant`, Ollama interno sem porta pública; o `assistant-init` descarrega
`qwen3.5:0.8b` para o volume `assistant_data`). Variáveis: `ASSISTANT_BASE_URL` (por omissão
`http://assistant:11434`) e `ASSISTANT_MODEL` (`qwen3.5:0.8b`).

O assistente responde a dúvidas sobre a app **com pesquisa na FAQ, páginas de ajuda e blog
guardados na base de dados** (RAG local, cache de 30 s), indicando a fonte (`/support`, `/…`).
Perguntas que coincidem com títulos da FAQ ou de artigos respondem diretamente com o conteúdo
real da app — sem o modelo contradizer a FAQ.

Também prepara ações que só são executadas depois de confirmação:
- **Projeto a partir de modelo**: pergunta cliente, nome do projeto e modelo em falta (mesmo que
  só exista uma opção), usa exatamente os nomes existentes e devolve uma proposta assinada.
- **Projeto novo + N tarefas**: pergunta primeiro o cliente (com opções selecionáveis dos clientes
  reais), depois o nome do projeto e as tarefas; cria tudo numa transação após confirmação.
- **N tarefas num projeto existente**: pede o projeto e os nomes das tarefas e cria-as em conjunto.
- **Cliente + projeto(s)**: cria um cliente novo (ou usa um existente) e 1–10 projetos, com ou sem
  modelo e com tarefas opcionais.
- **Navegação guiada**: o painel flutuante mantém a conversa ativa em todas as páginas; botões de
  ação levam o utilizador à página certa e destacam o ícone/botão correto (por exemplo “Nova
  tarefa”), sem clicar automaticamente.
- **Ajuda guiada multilingue**: «mostra-me como», «ajuda-me a», «show me how», «help me» e
  variações em espanhol/francês/alemão/italiano abrem a página certa e destacam onde clicar; se
  houver mais do que uma ação possível (ex.: tarefa e projeto) pergunta qual antes de assumir.
- **Relatórios em cascata**: pedir um relatório pergunta cliente → projeto (filtrado) → tarefa
  (filtrada), e abre `/reports` já com os filtros aplicados no relatório personalizado.
- **Pomodoro associado a tarefa**: pergunta cliente → projeto → tarefa com opções selecionáveis;
  grava a sessão `POMODORO` na tarefa e sobrevive a recarregar.
- **Pausa do Pomodoro**: sem música ambiente durante o descanso; pequeno sinal sonoro aos
  30, 20, 10, 5, 4, 3, 2 e 1 segundos do fim (respeita o volume/silenciar).
- **Ecrã inteiro**: o assistente fica oculto enquanto o cronómetro está em ecrã inteiro.
- **Registos de tempo**: todas as contagens gravadas exigem tarefa; apagar tarefa/projeto com
  registos devolve 409 para não deixar sessões órfãs.

Validação de limites, paywall, duplicados e permissões é feita no servidor no momento da
confirmação. A fila local serializa chamadas ao modelo 0.8B; respostas diretas (FAQ, artigos,
navegação e ações) não passam pela fila. As variações de perguntas podem ser editadas no
backoffice no campo “Perguntas/frases alternativas” (FAQ: `pergunta | variação 1 | variação 2`).
Detalhe técnico: [`API-ASSISTENTE.md`](./API-ASSISTENTE.md).

---

## 18. Registo de alterações

- **2026-12-17** — bloqueio paywall aplicado aos modelos (planos sem `limits.templates`: criar
  livre, todos os modelos bloqueados; planos com modelos ficam ilimitados); modal informativa de
  excesso de plano fechável, no máximo 8×/dia por dispositivo; morada de cliente estruturada com
  dropdown de país/distrito e validação de código postal (migração `14_client_user_billing_fields`);
  perfil de utilizador com NIF, telefone, redes sociais e morada fiscal opcionais; recuperação
  robusta do áudio no iOS (contexto `interrupted`/`closed`, unlock global em cada gesto,
  visibilitychange/pageshow/focus e reconstrução do ambiente sonoro se o contexto for recriado).

- **2026-12-16** — limites passam a ser totais por conta (tarefas/projetos/clientes); criação e
  importação deixam de ser bloqueadas; em overlimit ficam bloqueados os IDs mais altos (acesso,
  alteração, eliminação, contagens de tempo e agenda devolvem paywall 402); novo modal global de
  paywall; clientes com NIF, morada completa de faturação e contactos opcionais (migração
  `13_client_billing_fields`); nota da contagem compacta ao lado do dropdown de tarefas no ecrã
  principal e fullscreen; rotas do servidor liam limites do código em vez da BD — corrigido.

- **2026-12-12 (2)** — planos Pessoal+ e Equipas+ (enum, migração `5_tiers_plus`, preços e cartões);
  limites de plano numa fonte única (`src/lib/tiers.ts`); modal de importação só com registos,
  com escolha *adicionar aos existentes* / *criar novos*; importação acima do limite entra mas
  bloqueia o cronómetro até regularizar.

- **2026-12-11** — blocos de grelha/texto+imagem editáveis com pré-visualização, painel de admin em duas
  colunas com seleção explícita, correção do clique no editor e preços mensais/anuais.
- **2026-12-12** — registos passam a viver na base de dados (tarefas, projetos e sessões);
  modal de importação ao entrar na conta; contagem única por utilizador; botão Stop do mostrador
  corrigido
- **2026-12-11** — cronómetro/stopwatch: correção do intervalo (que travava) e botão Parar a abrir o modal de associação de tarefa. *(Substituído a 2026-12-12: a migração deixou de ser automática por fingerprint.)*
- **2026-12-11** — confirmação de conta por código de 6 dígitos, preferências de contacto em `/account`,
  respostas a tickets por email e gestão de newsletters.
- **2026-12-11** — imagens com largura/alinhamento/texto ao lado e blocos de grelha e texto+imagem.
- **2026-12-11** — editor visual de conteúdo, galeria de várias imagens, blocos de publicidade dentro do
  texto e página Funcionalidades movida para a administração.
- **2026-12-11** — mini CMS de páginas e blog na administração (estilos, imagens, menu, anúncios),
  carregamento de imagens, mostrador guardado no dispositivo.
- **2026-12-11** — menu principal com páginas públicas (funcionalidades, blog, preços, suporte);
  dock mobile com dropups de "Mais" e "Conta".
- **2026-12-11** — i18n pt/en com sobreposições na BD; área de administração (blocos, anúncios,
  preços, campanhas, traduções, blog, suporte); migrations versionadas; backup diário da base de dados.
- **2026-12-11** — contagens simultâneas por tarefa; autocomplete no modal de associação; filtros
  por projeto/cliente no plano; anúncios condicionados ao tier; linhas de tarefa compactas;
  cabeçalho sticky; scroll elástico; fullscreen sem menu e com mostrador escalado; safe areas iOS e
  convite a instalar; login/registo com menu de conta; schema da base de dados aplicado em produção.
