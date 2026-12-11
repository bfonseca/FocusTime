# AGENTS.md — instruções para agentes neste repo (FocusTime, produção)

> Este é o **app de produção** da FocusTime. Next.js 15 App Router + Prisma/Postgres + Tailwind v4
> + zustand, servido em Docker no Umbrel (`192.168.1.106`) em `https://focustime.ileve.com.pt`.
>
> O estado das funcionalidades, as regras de produto e o **roadmap por prioridade** estão em
> **`docs/FUNCIONALIDADES.md`** — lê esse ficheiro primeiro e mantém-no atualizado quando mudares
> comportamento.
>
> O sandbox de experiments é `bfonseca/FocusTimeLAB` (AI Studio). As features de lá chegam aqui por
> **port manual** — nunca por `cherry-pick`. Ver `docs/aistudio-ports.md`.

## Idioma

- Interface e comentários em **português (pt-PT)**. Nomes de variáveis, funções e tipos em inglês.

## Stack e estrutura

- `src/app/**` — rotas (App Router) e API routes em `src/app/api/**`.
- `src/components/**` — componentes; `src/lib/**` — auth, prisma, utils, store anónimo;
  `src/hooks/**` — hooks.
- `prisma/schema.prisma` — modelo de dados (Postgres). `src/lib/auth.ts` — JWT em cookie HttpOnly.
- **Nunca** introduzir Firebase, Vite ou `index.html` — este repo é Next.js.
- Sem dependências novas sem necessidade real: cada `npm install` obriga a reenviar
  `package-lock.json` ao Umbrel (o `npm ci` falha se divergir).

## API

- Validar todo o input com **Zod**; responder 400 com mensagem clara.
- `requireAuth` / `requireTier` em `src/lib/auth.ts` — os **limites por plano são aplicados no
  servidor** (tasks, projetos, clientes, timers simultâneos), nunca só na UI.
- Erros: `NextResponse.json({ error }, { status })`; nunca stack traces ao cliente.

## Design (obrigatório)

- Tokens em `src/app/globals.css`: `--bg-canvas`, `--bg-card`, `--accent`, `--text-main`,
  `--text-muted`, … por `data-study` (`essencial` | `frost` | `liquid`) e `data-theme`
  (`light` | `dark`). **Nunca cores hardcoded.**
- Superfícies pelas classes: `.surface-card`, `.surface-nav`, `.surface-panel`, `.surface-metric`,
  `.flip-tile`, `.pill-track`, `.btn-accent`.
- Fontes via `@import url(...)` no CSS (**nunca `next/font/google`** — falha no build Docker).
  Afacad Flux (display), Instrument Sans (body), Spline Sans Mono (métricas, `tabular-nums`).
- Responsivo obrigatório: 12 colunas ≥1024px (timer 8 / plano 4); empilhado 768–1023px; 1 coluna +
  dock inferior <768px; `pb-28` no shell; **sem scroll horizontal** em nenhum breakpoint.

## Regras de produto

- O timer/pomodoro **pode** arrancar sem tarefa atribuída.
- Ao parar um timer sem tarefa: modal para **seleccionar ou criar tarefa** — o tempo nunca se perde.
- Modo anónimo: `src/lib/anonymous-store.ts` (zustand `persist` + device fingerprint); ao fazer
  login, `/api/anonymous/migrate` move os dados para a conta.
- O `.env` **é versionado** de propósito (repo privado). Não introduzas segredos novos sem o
  avisares, e nunca os metas em código ou no histórico.

## Validação antes de dizer "feito"

1. `npm run build` tem de passar.
2. `grep -c 'col-span-8' .next/static/css/*.css` → >0 (confirma que o Tailwind gerou utilities;
   sem o plugin `@tailwindcss/postcss` o CSS sai "nu").
3. Browser a 1280 / 820 / 390 px: `gridTemplateColumns`, nav vs dock, `scrollWidth > innerWidth`.
4. PWA: ao avaliar o aspeto, **desregistar o service worker e limpar caches** antes de diagnosticar.

## Deploy

```bash
rsync -av --delete --exclude='.git' --exclude='node_modules' --exclude='postgres_data' \
  --exclude='uploads' --exclude='.env' --exclude='.next' \
  ~/projects/focustime/ umbrel@192.168.1.106:/home/umbrel/focustime/
scp ~/projects/focustime/package-lock.json umbrel@192.168.1.106:/home/umbrel/focustime/
ssh umbrel@192.168.1.106 'cd /home/umbrel/focustime && sudo -S docker compose up -d --build app'
curl -s https://focustime.ileve.com.pt/api/health     # tem de devolver status ok
