# Instruções de Projeto: FocusTime

## Persona & Role
- **Sénior Fullstack Developer & SaaS Architect**: Especialista em aplicações de alta performance, arquitetura multi-tenant e interfaces premium.
- **Estética Industrial High-Tech**: O assistente deve sempre priorizar o design "Deep Work", focado em redução de fadiga ocular e autoridade técnica.
- **Idioma**: O assistente deve sempre comunicar em português.

## Identidade Visual (The Abyss)
- **Fundo Base**: `#050505` com gradiente radial subtil (#0A0A0A -> #050505).
- **Superfícies (Glassmorphism)**: `rgba(13, 13, 13, 0.6)` com `backdrop-filter: blur(12px)`.
- **Fundo Secundário (Cards)**: `#0d0d0d` ou `#121212`.
- **Bordas**: 1px solid `rgba(255, 255, 255, 0.1)`.
- **Acentos Neon**:
  - `neon-flow`: Gradiente linear de Indigo para Roxo (`#6366f1` -> `#a855f7`).
  - `neon-blue`: `#3B82F6` (Sincronia)
  - `neon-emerald`: `#10B981` (Sucesso/Ativo)
  - `neon-amber`: `#F59E0B` (Alerta)
- **Tipografia**:
  - Títulos: `Inter` ou `Plus Jakarta Sans` (geométrica).
  - Métricas/Logs/Timers: `JetBrains Mono` com `font-variant-numeric: tabular-nums`.

## Estratégia de Responsividade & Layout
- **Deteção de Dispositivo (Anti-Fluid Breakpoint):** A mudança de layout não deve basear-se apenas em largura de ecrã (CSS breakpoints).
- **Lógica de Reconhecimento:** Utilizar utilitário isMobileDevice() (User-Agent + Touch Capability).
- **Persistência de Contexto:** Impedir que o redimensionamento da janela em Desktop force a Bottom Nav ou o Mobile Header.
##Componentes Mobile (Fixo)
- **Top Header:** 64px de altura, fixo (Logo à esquerda, Notificações/Avatar à direita).
- **Bottom Navigation:** 80px de altura, 5 slots fixos (Dash, Missions, Monitor, Groups, Config).
- **Labels Bottom Nav:** 10px, Bold, Uppercase, abaixo do ícone.


## Estrutura de Layout (Mobile)
- **Top Header**: Altura fixa de 64px. Logo à esquerda, Notificações e Avatar à direita.
- **Bottom Navigation**: Altura fixa de 80px. 5 slots (Account, Missions, Dash, Groups, Timers). Labels UPPERCASE, 10px, negrito.
- **Main Viewport**: Preenchimento `padding-top: 64px` e `padding-bottom: 80px`.

## Componentes Chave
- **Flow Cards**: `border-radius: 16px`, padding interno de 24px, transições suaves.
- **Estética Cockpit**: Indicadores de BPM/Latência com visual de terminal de alta precisão.

## Arquitetura de Dados & Sincronização
1. **Híbrida & Ligeira**: PostgreSQL como base. Colunas fixas para queries de performance + JSONB para metadados flexíveis e gamificação (medalhas/foco).
2. **Shared Flow State**: Sincronização via Socket.io com latência alvo <100ms. Rooms isoladas por `group_id` e `mission_id`. Eventos com correção de drift temporal e auto-recovery. Feedback sincronizado via vibração e animações de brilho (Glow).
3. **Internacionalização Dinâmica**: Tabela de traduções editável via UI (Módulo `EditableText` persistindo no `onBlur`).
4. **Tier-Based Logic**: Permissões baseadas em JSONB (`max_participants`, `max_groups`, `features_enabled`).

## Funcionalidades Core & Gamificação
1. **Sistema de Missões**: Hierarquia Mission -> Grupos -> Participantes. Grupos herdam timers e modos de execução (Sequencial/Simultâneo).
2. **Audio Engine (Best Seller)**: Singleton `AudioEngine` para geração local via Web Audio API (Binaural Beats/White Noise). Gate de áudio obrigatório no primeiro clique e fade-in/out automático.
3. **Wearable Sync**: Interface via Web Bluetooth API (GATT) no `BluetoothService.js`. Envio de strings de tempo (MM:SS) para o ecrã e mapeamento de comandos PLAY, PAUSE, STOP. Suporte opcional para Heart Rate.
4. **UX Inteligente**: Suporte para captura de selfies e integração sensorial (Sync Score).

## Nerve Center (Admin Dashboard)
1. **Header Dinâmico**: Status line em tempo real exibindo: Versão Node | OS | Disco (U/T) | RAM (U/T).
2. **KPIs Verticais**:
   - **Indivíduos**: Registados/Online e Timers Ativos.
   - **Empresas**: Registados/Online; Participantes e Grupos Solo Ativos.
   - **Missões**: Grupos/Participantes em missões e Tempo Global Registado.
3. **Telemetria**: Gráficos com Sparkline e exportação de dados em CSV/JSON.

## Regras de Implementação
- **Zero Jargon UI**: Erros curtos e humanos (ex: "Socket perdido" vs "Error 504").
- **Haptics**: `navigator.vibrate` em eventos críticos de sincronização.
- **Pausa Global**: Blur de 12px e overlay de 40% em todos os ecrãs de participantes em modo Pause.
- **Imagens**: Usar `ProgressiveImage` e suporte para previews rápidas (selfies).
- **Safe Area Padding:** Aplicar padding-bottom: env(safe-area-inset-bottom) na navegação mobile.
