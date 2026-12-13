# Roadmap — FocusTime

Atualizado a **2026-12-12**. O estado detalhado de cada funcionalidade está em
[`FUNCIONALIDADES.md`](./FUNCIONALIDADES.md).

**P0** = impede uso real ou arrisca perda de dados · **P1** = receita e produto · **P2** = polimento.
Esforço: **S** (≤1 dia) · **M** (2–4 dias) · **L** (semana+).

## Estado

| ID | P | Item | Porquê | Esf. | Estado |
|---|---|---|---|---|---|
| P0-1 | P0 | Registos de tempo na base de dados (tarefas, projetos, sessões) | Sem isto um refresh perdia tempo já contado | M | ✅ 2026-12-12 |
| P0-2 | P0 | Página de Relatórios (dia/semana, por projeto e tarefa) | É o que justifica pagar | M | ❌ |
| P0-3 | P0 | Migrações versionadas (`prisma migrate`) | Baseline `0_init` + 5 migrações | S | ✅ |
| P0-4 | P0 | IDs reais de AdSense + consentimento (RGPD) | Sem IDs não há receita | S | ❌ |
| P0-5 | P0 | Backup automático da BD | Cron 03:30, 14 dias | S | ✅ |
| P1-1 | P1 | Stripe: checkout, webhooks, portal e troca de tier | Sem isto não há planos pagos | L | ❌ |
| P1-2 | P1 | Limites por tier (tarefas/projetos/clientes) | Dá razão concreta para o upgrade | S | ✅ 2026-12-12 |
| P1-3 | P1 | Planos Pessoal+ e Equipas+ | Escada de preços entre Pessoal e Equipas | S | ✅ 2026-12-12 |
| P1-4 | P1 | Páginas Projetos e Tarefas (CRUD completo) | Hoje só se mexe em tarefas no dashboard | M | ❌ |
| P1-5 | P1 | Página Conta (perfil, password, apagar conta) | Autonomia e direito ao apagamento (RGPD) | S | ❌ |
| P1-6 | P1 | Templates de tarefas/projetos | Acelera equipas que repetem trabalho | M | ❌ |
| P1-7 | P1 | Equipas: convites, papéis e partilha | Pilar do plano Equipas | L | ❌ |
| P1-8 | P1 | Valores/hora nos relatórios e totais | `hourlyRate` já existe no schema | S | ❌ |
| P2-1 | P2 | Exportação CSV/PDF e faturas | Fecha o ciclo para freelancers (Pessoal+) | M | ❌ |
| P2-2 | P2 | Offline real (cache de dados + fila de sincronização) | A PWA hoje só cacheia o shell | L | ❌ |
| P2-3 | P2 | Multi-dispositivo em tempo real | “Comecei no telemóvel, acabo no portátil” | L | ❌ |
| P2-4 | P2 | i18n pt/en | Expansão além de Portugal | M | ✅ (dicionários + sobreposições na BD) |
| P2-5 | P2 | Lembretes e integração com calendário | Retenção | M | ❌ |
| P2-6 | P2 | Auditoria de acessibilidade (teclado, leitores de ecrã) | Qualidade e alcance; nunca auditado | S | ❌ |
| P2-7 | P2 | Testes e2e (Playwright) dos fluxos críticos | Evitar regressões apanhadas a olho | M | ❌ |
| P2-8 | P2 | Permissões por função (Equipas+) | Diferenciar o topo da escada | M | ❌ |

## Sequência sugerida

1. **Receita** — P0-4 (AdSense real) → P1-1 (Stripe) → P2-1 (exportação) → P2-8 (permissões).
2. **Produto** — P0-2 (relatórios) → P1-8 (valores/hora) → P1-4/P1-5 (páginas de gestão).
3. **Equipas** — P1-7 (convites e partilha) → P2-3 (tempo real).
4. **Qualidade** — P2-7 (e2e) → P2-2 (offline) → P2-6 (acessibilidade).

## Funcionalidades prometidas nos planos mas ainda não implementadas

Estão escritas nos preços com a marca *(em breve)* — não vender sem as entregar:

- **Pessoal+ / Equipas+** — exportação CSV/PDF, faturação por cliente, histórico sem limite.
- **Equipas** — convites, membros e relatórios de equipa.
- **Equipas+** — permissões por função e membros ilimitados.

---

## Tiptap Editor (substitui RichTextEditor)

| ID | P | Item | Porquê | Esf. | Estado |
|---|---|---|---|---|---|
| P0-6 | P0 | Editor Tiptap: core + nodes customizados (Image, Grid, Split, Ad) | `execCommand` deprecated; editor atual frágil | M | 🟡 Em progresso |
| P1-9 | P1 | Toolbar Design System (BubbleMenu + FloatingMenu) | UX consistente com Essencial/Frost/Liquid | M | ❌ |
| P1-10 | P1 | Upload via /api/admin/upload integrado no Tiptap | Reutilizar endpoint existente | S | ❌ |
| P2-9 | P2 | AI \"Continuar com IA\" (NIM Nemotron 3 Ultra) | Diferenciação; produtividade | M | ❌ |
| P2-10 | P2 | Testes E2E + migração round-trip markup | Qualidade; evitar regressões | M | ❌ |
