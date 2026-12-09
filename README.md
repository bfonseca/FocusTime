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

## Tier Limits

| Feature | Free | Personal | Team |
|---------|------|----------|------|
| Tasks | 3 | ∞ | ∞ |
| Projects | 1 | ∞ | ∞ |
| Clients | 1 | ∞ | ∞ |
| Concurrent Timers | 1 | 5 | 5 |
| Reports | ❌ | ✅ | ✅ |
| Templates | ❌ | ✅ | ✅ |
| Team Management | ❌ | ❌ | ✅ |

## Development

```bash
# Install dependencies
npm install

# Setup database
cp .env.example .env
# Edit .env with your values
docker compose up -d db
npm run db:push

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
3. `docker compose up -d --build`
4. Configure Nginx Proxy Manager: `focustime.ileve.com.pt` → `http://192.168.1.106:3000`
5. Configure Cloudflare Tunnel ingress

## Scripts

- `npm run dev` — Development server
- `npm run build` — Production build
- `npm run start` — Production server
- `npm run lint` — ESLint
- `npm run db:generate` — Generate Prisma client
- `npm run db:push` — Push schema to database
- `npm run db:studio` — Open Prisma Studio