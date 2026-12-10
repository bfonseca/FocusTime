# Registo de ports — AI Studio → FocusTime

Cada feature experimentada no sandbox [`bfonseca/FocusTimeLAB`](https://github.com/bfonseca/FocusTimeLAB) e portada para a produção [`bfonseca/FocusTime`](https://github.com/bfonseca/FocusTime) fica registada aqui.

**Regra:** o port nunca é um `cherry-pick`. O LAB corre em React/Vite + runtime do AI Studio; a produção é Next.js 15 App Router + Prisma/Postgres + Tailwind v4 + Docker. Portar = reimplementar a feature no stack de produção, contra as APIs e tabelas existentes, e validar com build + browser + healthcheck.

## Como portar

1. `git -C ~/projects/FocusTimeLAB pull` e comparar com o último port registado abaixo.
2. Plano: feature, ecrãs, dados necessários, uso de Gemini, dependências novas.
3. Implementar em `src/components/**` + tokens do design system; dados via `/api/**` com Zod e `requireAuth`/`requireTier`; Prisma se houver modelo novo.
4. Validar: `npm run build`, `grep -c 'col-span-8' .next/static/css/*.css`, browser a 1280/820/390 px (sem scroll horizontal).
5. Branch `feature/<nome>` → PR para `main` → deploy Umbrel (rsync sem `.env`, `docker compose up -d --build app`, `curl /api/health`).
6. Registar aqui.

## Portes

| Data | Feature | Origem (LAB) | Destino (produção) | PR | Estado |
|---|---|---|---|---|---|
| 2026-12-10 | (nenhum ainda — LAB criado, sem alterações no AI Studio) | — | — | — | LAB pronto |

## Não portar

Ficheiros do LAB que **nunca** vão para a produção: `.env`, `metadata.json`, `GEMINI.md`, `vite.config.ts`, `index.html`, `services/geminiService.ts`, config Firebase, `package.json`/`package-lock.json` do LAB.
