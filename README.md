# tempo / studio — FocusTime

Gestão de tempo focada. Pomodoro, cronómetro, tarefas e relatórios.

## Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4 (CSS-first)
- **Database**: PostgreSQL + Prisma ORM
- **Auth**: JWT (jose) + HttpOnly cookies
- **Payments**: Stripe
- **Charts**: Recharts
- **Editor**: Tiptap (ProseMirror) — *em migração do RichTextEditor custom*
- **UI**: Radix UI + Lucide React
- **Fonts**: Afacad Flux, Instrument Sans, Spline Sans Mono

## Design System

Baseado no design do Stitch com 3 estudos visuais:
- **Essencial** — Sólido, minimalista
- **Frost** — Glassmorphism com blur
- **Liquid** — Glassmorphism avançado com specular highlights

2 temas: Light / Dark
Persistência via localStorage + CSS variables

## Estrutura

```
src/
├── app/                    # App Router pages
│   ├── api/               # API routes
│   │   ├── auth/          # Login, register, logout, me
│   │   └── health/        # Health check
│   ├── globals.css        # Design tokens + base styles
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Landing / Dashboard
├── components/
│   ├── providers/         # Context providers (Theme)
│   └── ui/                # Reusable UI components
├── lib/
│   ├── auth.ts            # JWT + session management
│   ├── prisma.ts          # Prisma client singleton
│   └── utils.ts           # Helpers (cn, formatting, tier limits)
└── middleware.ts          # Auth middleware
prisma/
└── schema.prisma          # Database schema
```

## Planos e limites

Fonte única: `src/lib/tiers.ts` (usado pelo servidor e pela UI).

| Limite | Grátis | Pessoal | Pessoal+ | Equipas | Equipas+ |
|--------|--------|---------|----------|---------|----------|
| Tarefas | 3 | ∞ | ∞ | ∞ | ∞ |
| Projetos | 1 | ∞ | ∞ | ∞ | ∞ |
| Clientes | 1 | ∞ | ∞ | ∞ | ∞ |
| Membros de equipa | — | — | — | 5 | ∞ |
| Relatórios | ❌ | ✅ | ✅ | ✅ | ✅ |
| Templates | ❌ | ✅ | ✅ | ✅ | ✅ |
| Exportação (roadmap) | ❌ | ❌ | ✅ | ❌ | ✅ |
| Faturação (roadmap) | ❌ | ❌ | ✅ | ❌ | ✅ |
| Anúncios | ✅ | ❌ | ❌ | ❌ | ❌ |

Só existe **uma contagem de tempo por utilizador**: arrancar a tarefa B fecha e grava a tarefa A.

Se uma conta ficar acima do limite (por exemplo ao importar dados do dispositivo), os dados são
importados na mesma mas o cronómetro fica bloqueado até o utilizador apagar os excedentes ou mudar
de plano.

## Dados

- **Com sessão**: `Task`, `Project`, `Client` e `TimerSession` no Postgres, por `userId`.
- **Sem sessão**: tudo no `localStorage` (`tempo_anonymous_data_v2`); ao entrar na conta aparece a
  modal “Guardar os teus registos?” com as opções *adicionar aos existentes* ou *criar novos*.

## API principal

| Rota | O quê |
|---|---|
| `GET /api/workspace` | tarefas, projetos, últimas sessões, contagens e `overLimit` |
| `POST /api/workspace/tasks` | cria tarefa (projeto/cliente por nome, com limites do plano) |
| `POST /api/timer-sessions/record` | grava um troço concluído e acumula na tarefa |
| `GET /api/account/usage` | contagens + limites (usado pela modal de importação) |
| `POST /api/anonymous/migrate` | importa dados locais (`mode: merge \| new`) |

## Documentação

- [`docs/FUNCIONALIDADES.md`](docs/FUNCIONALIDADES.md) — o que existe, como funciona e decisões.
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — prioridades, estado e o que falta.
- [`docs/tiptap-editor.md`](docs/tiptap-editor.md) — detalhes da migração Tiptap.

## Development

```bash
# Install dependencies
npm install

# Setup database
cp .env.example .env
# Edit .env with your values
docker compose up -d db
npm run db:migrate   # aplica prisma/migrations

# Run dev server
npm run dev
```

## Docker

```bash
# Build and run
docker compose up -d --build

# Logs
docker compose logs -f app
```

## Deploy no Umbrel

1. `sudo usermod -aG docker umbrel && newgrp docker`
2. `cd /home/umbrel/focustime`
3. `npx prisma migrate deploy` (o contentor não corre migrações sozinho)
4. `docker compose up -d --build`
5. Configure Nginx Proxy Manager: `focustime.ileve.com.pt` → `http://192.168.1.106:3000`
6. Configure Cloudflare Tunnel ingress

## Scripts

- `npm run dev` — Development server
- `npm run build` — Production build
- `npm run start` — Production server
- `npm run lint` — ESLint
- `npm run db:generate` — Generate Prisma client
- `npm run db:migrate` — aplica as migrações à base de dados
- `npm run db:studio` — Open Prisma Studio