# focustime — funcionalidades e decisões

Documento vivo. Regista o que está construído, as regras de produto acordadas e o que falta.
Última revisão: 2026-12-11.

Produção: `https://focustime.ileve.com.pt` (Umbrel `192.168.1.106`, Docker).
Repositório: `github.com/bfonseca/FocusTime`. Sandbox de experiências: `bfonseca/FocusTimeLAB`
(as features chegam aqui por port manual, ver `docs/aistudio-ports.md`).

---

## 1. Modelo de negócio

| Nível | Registo | Publicidade | Notas |
|---|---|---|---|
| Anónimo | não | sim | Experimenta tudo, mas os registos vivem só na sessão (refresh apaga) |
| Free | sim | sim | Dados guardados na conta |
| Pessoal (pago) | sim | **não** | Stripe |
| Equipas (pago) | sim | **não** | Vários utilizadores, clientes, relatórios |

Regra de anúncios: **as zonas publicitárias só desaparecem para contas registadas com tier pago**
(`PERSONAL` ou `TEAM`). Tudo o resto — anónimo e `FREE` — vê anúncios.
Excepção atual: em modo fullscreen o anúncio do cartão é escondido (modo de foco imersivo).

Tiers no schema (`UserTier`): `FREE`, `PERSONAL`, `TEAM`.
Stripe está previsto nas envs mas a integração de checkout ainda não foi feita.

---

## 2. Cronómetro, pomodoro e mostradores

- Dois modos: **cronómetro** (contagem crescente) e **pomodoro** (contagem decrescente, 25 min).
- É possível arrancar sem tarefa. Ao parar sem tarefa, abre o modal **“Associar tempo a uma tarefa”**;
  o tempo nunca se perde.
- O modal pede o nome da tarefa com **autocomplete das tarefas existentes** (filtra à medida que se
  escreve, mostra nome + cliente/projeto) e o projeto com a mesma sugestão. Escolher uma tarefa da
  lista associa o tempo a essa tarefa; escrever um nome novo cria-a. Se o nome escrito corresponder
  a uma tarefa existente, reutiliza-a em vez de duplicar.
- **Várias contagens em simultâneo:** cada tarefa pode ter a sua contagem a correr ao mesmo tempo
  (`src/lib/task-timers.ts`). O mostrador principal espelha a contagem da **tarefa selecionada**.
  A seleção da tarefa é que liga o mostrador a ela.
- Mostradores: **Digital** (7 segmentos, por defeito em cronómetro), **Flip Clock**, **Analógico**,
  **Orbital**. Todas as cores vêm dos tokens do tema — nunca cores fixas.
- Fullscreen: esconde o menu do topo, esconde anúncio e dock, escala o mostrador para ocupar a área
  disponível (cálculo em JS, até 4×) e tem botão explícito **Sair**.
- O fundo ambiente anima enquanto há contagem a correr (própria ou de alguma tarefa).

---

## 3. Tarefas e plano do dia

Campos de tarefa: `name`, `projectName`, `clientName` (opcional), `estimatedSeconds` (opcional),
`hourlyRate` (opcional, cêntimos; se vazio usa o valor do projeto), `accumulatedSeconds`, `position`,
`completed`.

Painel lateral “O teu plano de hoje”:

- Linha compacta (≈50px): botão **play/stop**, total de tempo, **duas linhas** (nome; cliente · projeto),
  concluir e apagar.
- Play/stop na linha arranca/termina a contagem dessa tarefa, independente das outras; a tarefa passa
  a ser a selecionada e o mostrador principal assume-a.
- **Filtros** no topo do painel: por **projeto** e por **cliente** (o de cliente só aparece quando há
  clientes, ou seja, em contas de equipa/empresa).
- Zona publicitária entre o cabeçalho do plano e a lista (escondida em contas pagas).
- O cartão do mostrador **não acompanha a altura do plano** (alinhamento `items-start`).

---

## 4. Registos de tempo (modelo de dados)

Decisão: **tabela própria de sessões**, não somar diretamente no campo da tarefa.
Cada sessão guarda `startedAt`, `completedAt`, `durationSeconds`, `taskId`, `userId`, `type`
(`stopwatch`/`pomodoro`), `status` (`running`/`paused`/`completed`/`discarded`) e `pomodoroCycle`.
O `accumulatedSeconds` da tarefa é um atalho de leitura para a UI, mas a fonte de verdade são as
sessões (necessário para relatórios por período e por cliente).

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

- Cabeçalho **sticky** em desktop/tablet/mobile; o conteúdo passa por baixo e o cabeçalho ganha
  superfície (blur + borda) quando a página está rolada.
- À direita: menu de layout (ícone), **Login** e **Register**. Com sessão iniciada passam a um avatar
  com menu: Relatório, Equipa, Projetos, Tarefas, Templates, Conta, Logout.
  Templates e Conta estão desactivados (“em breve”) até existirem as páginas.
- Autenticação por email/password contra `/api/auth/{login,register,logout,me}` (JWT em cookie).
  O registo/login faz migração de dados anónimos por fingerprint quando aplicável.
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

- Duas zonas por omissão: faixa no cartão do mostrador e retângulo no plano lateral.
- Componente `AdSenseBanner` com variantes `horizontal` e `sidebar`; sem IDs configurados mostra
  placeholder (estado atual — as envs `ADSENSE_*` estão vazias).
- O gating por tier é central (`useIsPaidUser`), com sessão partilhada entre menu e anúncios.

---

## 10. Stack e operação

- Next.js 15 App Router, TypeScript, Tailwind v4, zustand, Prisma + PostgreSQL.
- Deploy: rsync para o Umbrel + `docker compose up -d --build app`; BD publicada em `5433` para
  operações de manutenção a partir da máquina local.
- Schema aplicado com `prisma db push` (não há histórico de migrations — a usar `migrate` quando o
  modelo estabilizar).
- Regra de ouro: **port manual** das features do LAB, nunca `cherry-pick`.

---

## 11. Em falta / próximos passos

- Páginas de **Relatórios**, **Equipa**, **Projetos**, **Templates** e **Conta** (os links do menu
  apontam para âncoras ou estão desactivados).
- **Stripe**: checkout, webhooks e atualização de tier.
- Persistência das contagens em curso para utilizadores autenticados (hoje vivem em memória, como os
  registos anónimos).
- Sincronização multi-dispositivo e modo offline real (o service worker só faz cache básica).
- Valores/hora a entrar nos relatórios e exportação (CSV/PDF).
