# Relatório de congruência — conteúdo novo vs. planos e funcionalidades

Data: 2026-12-14
Âmbito: 30 páginas + 18 artigos + 2 FAQs importados em rascunho; planos na BD (Admin → Preços); código em `main`.

## 1. Resolvido imediatamente

### 1.1 Matriz de planos normalizada

A BD tinha duas camadas de limites contraditórias: o objeto `limits` (lido pelo site) e os campos `limits.*` (editados no Admin). Corrigi a leitura para o Admin prevalecer e normalizei a BD para a matriz abaixo.

| Plano | Tarefas / projeto | Projetos / cliente | Clientes | Membros | Relatórios | Personalizáveis | Templates | Exportação | Faturação | Anúncios |
|---|---:|---:|---:|---:|---|---|---|---|---|---|
| Grátis | 3 | 1 | 1 | 0 | Não | Não | Não | Não | Não | Sim |
| Pessoal | 5 | 5 | 5 | 0 | Sim | Não | Não | Não | Não | Não |
| Pessoal+ | ∞ | ∞ | ∞ | 0 | Sim | Sim | Sim | Sim | Sim | Não |
| Equipas | ∞ | ∞ | ∞ | 5 | Sim | Sim | Sim | Sim | Sim | Não |
| Equipas+ | ∞ | ∞ | ∞ | ∞ | Sim | Sim | Sim | Sim | Sim | Não |

Alterações concretas:
- `Pessoal`: tinha `limits` -1/-1/-1 e `templates: true`, mas o Admin dizia 5/5/5 e os textos não incluíam templates. Ficou 5/5/5 e `templates: false`.
- `Pessoal+`, `Equipas`: `invoicing`/`exportData` estavam `false` nos campos do Admin e `true` no objeto antigo; os textos dos planos diziam “Tudo do Pessoal+”/“Exportação e faturação”. Ficou `true` (coerente com os textos e com a escada de planos).
- `tiers.ts`, fallback da página de preços e API `/api/pricing` passaram a usar a mesma matriz.

### 1.2 Limites aplicados por projeto/cliente

- Tarefas: contagem por `projectId` (não total da conta).
- Projetos: contagem por `clientId` (não total da conta).
- Clientes: total da conta.
- Rotas atualizadas: `workspace/tasks`, `projects`, `projects/[projectId]/tasks`, `projects/from-template`.
- `checkOverLimit` e contadores de `workspace`, `account/usage` e migração anónima passaram a devolver o máximo por projeto/cliente.
- Modelos (`from-template`) passaram a exigir `limits.templates` (Pessoal+, Equipas, Equipas+), em vez de uma lista fixa que excluía os planos “+”.

Testado com utilizadores temporários:
- Grátis: 4.ª tarefa no mesmo projeto → 403; 2.º projeto no mesmo cliente → 403; 2.º cliente → 403.
- Pessoal: 5.ª tarefa no mesmo projeto → 201; 6.ª → 403; 2.º projeto no mesmo cliente → 201.

### 1.3 Página de preços e textos de plano

- Nota “Preços sem IVA” removida (PT/EN).
- Limites mostrados como “tarefas / projeto”, “projetos / cliente”, “clientes”.
- Preço Pessoal na landing de freelancers: 4,99 € → **2,90 €** (valor da BD); remover “exportação” do Pessoal.
- FAQ, Termos, Política de Publicidade, Reembolsos e Sobre passaram a mencionar os cinco planos (ou “planos pagos”).
- FAQ: resposta sobre IVA passou a “Sim, os preços incluem IVA”; resposta sobre anúncios passou a “qualquer plano pago”.
- Textos de features dos planos Grátis/Pessoal atualizados para “por projeto / por cliente”.

### 1.4 Administração

- Coluna da esquerda e coluna da direita alargadas de 320 px para **400 px** (FAQ, Blog e Páginas); a coluna central mantém-se como editor.

---

## 2. Incongruências em aberto (para decidir caso a caso)

| # | Onde | O que o conteúdo promete | Realidade no código | Gravidade | Decisão sugerida |
|---:|---|---|---|---|---|
| 1 | Preços/Funcionalidades/FAQ/Landing | Relatórios básicos/personalizáveis (Pessoal, Pessoal+, Equipas, Equipas+) | Não existe página, rota nem cálculo de relatórios | Alta | Implementar antes de vender, ou marcar “em breve” e retirar do entitlements |
| 2 | Preços/Pessoal+/Landing | Exportação CSV/PDF | Não existe exportação | Alta | Idem |
| 3 | Preços/Pessoal+/Landing | Faturação por cliente / valor à hora nos totais | Não existe faturação nem totais com valor | Alta | Idem |
| 4 | Funcionalidades/Guia/FAQ/Landing/Blog 08 | “Valor à hora por tarefa/projeto” já disponível | `Project.hourlyRate`/`Task.hourlyRate` existem na BD, mas não há campo no UI nem são devolvidos no workspace normalizado | Alta | Expor no formulário de tarefa/projeto e nos totais, ou retirar a promessa |
| 5 | Preços/Pessoal+ | “Modelos de projetos” | APIs `templates` e `projects/from-template` existem; não há UI nem chamadas no frontend | Média | Criar UI de templates ou retirar do plano |
| 6 | Preços/Equipas/Equipas+ | Membros, projetos/clientes partilhados, relatórios de equipa | APIs/Prisma de equipas existem; não há UI de convites/gestão; landing diz “em desenvolvimento” | Alta | Não vender Equipas até haver UI, ou assumir “em breve” |
| 7 | FAQ/Termos/Reembolsos/Preços | Pagamento, mudança/cancelamento de plano via Stripe | Sem checkout/webhook/portal; CTA de preços aponta para `/#foco`; FAQ tem marcadores `[ATIVAR QUANDO O STRIPE ESTIVER LIGADO]` | Alta | Ativar Stripe ou retirar promessas de compra/cancelamento |
| 8 | Termos vs FAQ | “Podes apagar a conta a qualquer momento” vs pedido por email | Não existe endpoint/UI de eliminação de conta | Média | Criar eliminação na Conta ou alinhar Termos/FAQ |
| 9 | FAQ/Termos/Privacidade | Dados sem conta “perdem-se quando atualizas a página” | `tempo_anonymous_data` é persistido em `localStorage`; sobrevive a refresh | Média | Corrigir para “ficam no dispositivo até limpares os dados do browser” |
| 10 | FAQ/Landing/Blog 09 | Sincronização entre dispositivos “em desenvolvimento” | Contas autenticadas carregam tarefas do servidor (`/api/workspace`); só os dados anónimos ficam locais | Baixa/Média | Atualizar: contas sincronizam; anónimo fica no dispositivo |
| 11 | Landing empresários | “Clientes como entidade própria” em desenvolvimento | `Client` + `/api/clients` existem; não há página de gestão nem UI dedicada (tarefas criam cliente por nome) | Baixa | Criar UI de clientes ou manter como “parcial” |
| 12 | Novidades | “Páginas de Projetos e Tarefas, Conta e Templates” como próximas | Conta existe; não há páginas dedicadas de Projetos/Tarefas/Templates | Baixa | Atualizar roadmap |
| 13 | Blog 07 | “Plano do dia em 3 tarefas” (conselho) | Limite grátis é 3 tarefas **por projeto**, não 3 por dia | Baixa | Clarificar que é sugestão de método, não limite da app |
| 14 | Páginas legais | Muitos `[NOME]`, `[NIF]`, `[MORADA]`, `[EMAIL]`, `[CONFIRMAR]`, `[DECIDIR]` | Placeholders por preencher | Alta (legal) | Preencher antes de publicar as legais |
| 15 | Fallback da página de preços | Pessoal sem “Relatórios básicos” | Só usado se a API falhar; BD tem o texto | Baixa | Alinhar fallback |
| 16 | Funcionalidades/Novidades | “Relatórios, exportação, equipas, templates, sincronização” na lista de “a construir” | Alguns já existem em backend (templates/equipas) e sync de conta funciona; outros não existem | Baixa | Revisar roadmap público |

## 3. Estado dos conteúdos

- Os 48 itens + 2 FAQs continuam em **rascunho** (`active=false`).
- As correções de planos/limites foram aplicadas na BD e no pacote de origem.
- O conteúdo antigo continua ativo; nada foi apagado.
