# F9 — API pública v1 + assistente IA local (2026-12-18)

- **Schema/migração `15_api_keys`**: modelo `ApiKey` (nome, prefixo, hash SHA-256, âmbitos `read`/`write`, expiração, último uso, revogação) ligado a `User`.
- **API pública v1** em `/api/v1` com autenticação `Authorization: Bearer ft_live_...` ou `X-API-Key`; chaves criadas/revogadas em **Conta → Chaves de API**.
  Endpoints: `GET /me`, `GET/POST /clients`, `GET/POST /projects`, `POST /projects/from-template`, `GET /templates`, `GET/POST /tasks`, `GET /timer-sessions`.
  Limites do plano, bloqueios por excesso de conta e permissões de equipa continuam a ser aplicados no servidor; respostas de erro com `code` e `paywall: true` quando aplicável.
- **Documentação**: `GET /api/v1/openapi` (OpenAPI 3.1) e página pública `/docs/api` (ligada na Conta).
- **Assistente**: página `/assistant` e menu Conta; rota `/api/assistant/chat` (Ollama nativo `POST /api/chat`, `think: false`, ferramenta `propose_project_from_template`) e `/api/assistant/confirm`.
  Fluxo: o modelo pergunta os dados em falta (cliente, nome do projeto, modelo), prepara uma proposta assinada (JWT, 15 min) e só cria o projeto após confirmação explícita; valida cliente/modelo e limites/paywall no momento da confirmação. Com o modelo 0.8B há um fallback determinístico para pedidos explícitos (cliente + modelo + “nome …”) quando o modelo não chama a ferramenta, sem dispensar a validação e a confirmação.
- **Inferência autónoma**: `docker-compose.override.yml` adiciona os serviços `assistant` (`ollama/ollama:latest`, sem porta pública, volume `assistant_data`) e `assistant-init` (descarrega `qwen3.5:0.8b` uma vez); o `app` usa `ASSISTANT_BASE_URL=http://assistant:11434` e `ASSISTANT_MODEL=qwen3.5:0.8b`. Não depende do Ollama do host nem de APIs externas.
- **Verificação local**: `tsc --noEmit` e `npm run build` limpos; QA com Postgres descartável — chaves API (criar/listar/revogar), `/api/v1` (401 sem chave, `/me`, clientes, modelos, projeto a partir de modelo com tarefas, projetos, docs/openapi), assistente (pergunta dados em falta; proposta; confirmação; projeto com 2 tarefas criado), browser 1280×800 e 390×844 sem overflow.
