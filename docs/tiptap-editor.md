# Tiptap Editor Migration — Detalhes Técnicos

## Contexto

Substituição do `RichTextEditor.tsx` atual (baseado em `contentEditable` + `document.execCommand`, **deprecated**) por editor baseado em **Tiptap/ProseMirror**.

### Porquê migrar?
- `document.execCommand` **deprecated** — browsers vão remover
- Editor atual: frágil, difícil de manter, bugs de seleção/caret
- Tiptap/ProseMirror: modelo de documento estruturado, extensível, testável
- Extensibilidade nativa para nodes customizados (Grid, Split, Ad)
- Serialização JSON/HTML fiável, round-trip garantido

---

## Arquitetura

```
src/
├── components/admin/
│   ├── TiptapEditor.tsx          # Novo editor (entry point)
│   ├── RichTextEditor.tsx        # Legacy (manter para referência)
│   └── AdminDashboard.tsx        # Integração
├── lib/tiptap/
│   ├── index.ts                  # Exports principais
│   ├── provider.tsx              # TiptapProvider wrapper
│   ├── extensions/
│   │   ├── index.ts              # Config StarterKit + extensions
│   │   ├── ImageBlock.ts         # Node customizado (align, width, wrap)
│   │   ├── GridBlock.ts          # :::grid
│   │   ├── SplitBlock.ts         # :::split
│   │   ├── AdBlock.ts            # {{ad}}
│   │   ├── UploadImage.ts        # Extension upload → /api/admin/upload
│   │   ├── Placeholder.ts        # "Escreve aqui..."
│   │   └── CharacterCount.ts     # Limite opcional
│   ├── nodes/
│   │   ├── GridBlockNodeView.tsx
│   │   ├── SplitBlockNodeView.tsx
│   │   ├── AdBlockNodeView.tsx
│   │   └── ImageBlockNodeView.tsx
│   ├── toolbar/
│   │   ├── BubbleMenu.tsx        # Seleção de texto
│   │   ├── FloatingMenu.tsx      # Bloco vazio
│   │   └── MenuButton.tsx        # Botão base (Design System)
│   ├── ai/
│   │   └── ContinueWithAI.ts     # Opcional: NIM Nemotron
│   ├── parser/
│   │   ├── markupToProseMirror.ts    # Markup → ProseMirror JSON
│   │   └── proseMirrorToMarkup.ts    # ProseMirror JSON → Markup
│   └── utils/
│       └── designTokens.ts       # Tokens CSS para toolbar
```

---

## Markup Suportado (Round-trip)

| Markup | Tiptap Node | Notas |
|--------|-------------|-------|
| `## Título` | `Heading` level 2 | |
| `### Subtítulo` | `Heading` level 3 | |
| `- item` | `BulletList` + `ListItem` | |
| `1. item` | `OrderedList` + `ListItem` | |
| `![alt](url)` | `ImageBlock` | attrs: align, width, wrap |
| `![alt](url){align=left width=50 wrap=1}` | `ImageBlock` | attrs completos |
| `**negrito**` | `Bold` mark | |
| `*itálico*` | `Italic` mark | |
| `~~riscado~~` | `Strikethrough` mark | |
| `` `código` `` | `Code` mark | |
| `==destaque==` | `Highlight` mark | |
| `~~underline~~` | `Underline` mark | |
| `{{ad}}` | `AdBlock` | NodeView simples |
| `:::grid 3\n![](url1)\n![](url2)\n:::` | `GridBlock` | NodeView com grid |
| `:::split\ntexto\n---\n![](url)\n:::` | `SplitBlock` | NodeView 2 colunas |

---

## Nodes Customizados

### ImageBlock
```typescript
// Atributos
align: 'left' | 'center' | 'right' | 'full'  // default: 'center'
width: number  // 20-100, default: 100
wrap: boolean  // default: false
alt: string
src: string
```
**NodeView**: `<img>` com controles flutuantes (largura slider, alinhamento, wrap toggle, remover)

### GridBlock
```typescript
columns: 2 | 3 | 4
images: { src: string; alt: string }[]
```
**NodeView**: Grid visual editável (add/remove imagens, mudar colunas, drag-drop reorder)

### SplitBlock
```typescript
side: 'left' | 'right'
text: string  // markup simples (p, h2, h3, ul)
imageUrl: string
```
**NodeView**: 2 colunas CSS Grid; texto à esquerda/direita, imagem no outro lado; controles para trocar lado, editar texto, trocar imagem

### AdBlock
```typescript
// Sem atributos — bloco fixo
```
**NodeView**: Card `<div data-ad>` não editável, com label "📢 Anúncio"

---

## Toolbar

### BubbleMenu (seleção de texto)
Aparece ao selecionar texto. Grupos:
1. **Formatação**: Bold, Italic, Underline, Strikethrough, Code, Highlight
2. **Heading**: H2, H3, Paragraph
3. **Lista**: Bullet, Ordered
4. **Link**: Add/Edit/Remove
5. **Imagem**: Upload via `/api/admin/upload`
6. **Alinhamento**: Left, Center, Right, Justify
6. **Cores** (opcional): Texto, Fundo

### FloatingMenu (linha vazia / nova linha)
Aparece ao clicar numa linha vazia (novo bloco). Grupos:
1. **Heading**: H2, H3
2. **Parágrafo**
3. **Lista**: Bullet, Ordered
4. **Blocos**: Grid, Split, Ad, Código, Tabela
5. **Separador**: HR
5. **Quote**

### Design System
- Cores: tokens CSS (`--accent`, `--bg-card`, `--border-subtle`, `--bg-card-subtle`, `--accent-hover`)
- Ícones: Lucide React (consistente com resto da app)
- Variantes: `btn-accent` (primário), `pill-track` (secundário), `surface-card` (cards)
- Dark/Light automático via `data-theme` no `<html>`
- Responsivo: `< 640px` → menu compacto, icons only

---

## Upload de Imagens

**Extension `UploadImage`** reutiliza `/api/admin/upload` existente:

```typescript
// Fluxo
1. User clica botão imagem → input[type=file] (accept: image/*)
2. Upload → POST /api/admin/upload (FormData)
3. Resposta: { url: string }
4. Insere ImageBlock no editor com attrs default
5. Progress indicator + error handling
```

---

## Parser / Serializer (Round-trip)

### `markupToProseMirror(markup: string): JSONContent`
- Parse do markup customizado → ProseMirror JSON
- Usa parser atual (`parseContent` em `ContentBody`) como base
- Mapeia cada bloco → node Tiptap correspondente

### `proseMirrorToMarkup(json: JSONContent): string`
- Serializa ProseMirror JSON → markup customizado
- Garante round-trip: `proseMirrorToMarkup(markupToProseMirror(m)) === m`

---

## AI: "Continuar com IA" (Opcional — P2-9)

### NIM Nemotron 3 Ultra
- Endpoint: `https://integrate.api.nvidia.com/v1/chat/completions`
- Modelo: `nvidia/nemotron-3-ultra` (ou específico disponível)
- Auth: Bearer token (env `NIM_API_KEY`)

### UI
- Botão "✨ Continuar com IA" na FloatingMenu
- Contexto: últimos 500 chars do editor
- Prompt sistema: *"Continua este texto mantendo o tom, estilo e estrutura. Respeita o markup (##, ###, listas, etc)."*
- Streaming response → `editor.chain().focus().insertContent(chunk).run()`
- Cancelar durante streaming → abort controller
- Undo automático se utilizador rejeitar (histórico ProseMirror)

---

## Integração no AdminDashboard

```tsx
// AdminDashboard.tsx
import { TiptapEditor } from '@/components/admin/TiptapEditor';

// Substituir RichTextEditor por TiptapEditor
<TiptapEditor
  value={form.data.body ?? ''}
  onChange={(markup) => setForm(prev => ({ ...prev, data: { ...prev.data, body: markup }))}
  placeholder="Escreve o conteúdo..."
/>
```

**Props compatíveis** com `RichTextEditorProps`:
```typescript
interface TiptapEditorProps {
  value: string;
  onChange: (markup: string) => void;
  placeholder?: string;
  readOnly?: boolean;
}
```

---

## Dependências

```bash
# Core
pnpm add @tiptap/react @tiptap/starter-kit @tiptap/extension-image @tiptap/extension-link @tiptap/extension-placeholder @tiptap/extension-code-block-lowlight @tiptap/extension-task-list @tiptap/extension-task-item @tiptap/extension-table @tiptap/extension-table-row @tiptap/extension-table-cell @tiptap/extension-table-header @tiptap/extension-highlight @tiptap/extension-underline @tiptap/extension-text-style @tiptap/extension-color @tiptap/extension-text-align @tiptap/pm @tiptap/extension-character-count lowlight

# Dev types
pnpm add -D @types/prosemirror-model @types/prosemirror-state @types/prosemirror-view
```

---

## Fases de Implementação

| Fase | Descrição | Esforço | Estado |
|------|-----------|---------|--------|
| 1 | Setup deps + TiptapProvider | 0.5 dia | ✅ |
| 2 | Extensions base + ImageBlock | 1 dia | 🟡 |
| 3 | GridBlock + SplitBlock + AdBlock | 1.5 dias | 🟡 |
| 4 | Parser/Serializer round-trip | 1 dia | 🟡 |
| 5 | BubbleMenu + FloatingMenu + Design System | 1.5 dias | ❌ |
| 6 | UploadImage extension | 0.5 dia | ❌ |
| 6 | Integração AdminDashboard | 0.5 dia | ❌ |
| 7 | AI "Continuar com IA" (opcional) | 1.5 dias | ❌ |
| 8 | Testes round-trip + E2E | 1 dia | ❌ |

**Total estimado: ~8-9 dias**

---

## Checklist de Qualidade

- [ ] Round-trip 100%: `proseMirrorToMarkup(markupToProseMirror(m)) === m` para todos os blocos
- [ ] Seleção/caret estável em todos os nodes
- [ ] Drag-drop imagens no GridBlock
- [ ] Upload progress + error handling
- [ ] Toolbar responsiva (mobile/desktop)
- [ ] Dark/Light mode via tokens
- [ ] Accessibility: ARIA labels, keyboard nav, focus management
- [ ] Performance: lazy-load Tiptap (dynamic import), bundle size < 50kb gzipped
- [ ] Testes: unit (parser/serializer), E2E (Playwright: criar página, editar grid/split, upload, AI)

---

## Rollback Plan

Se houver bloqueios:
1. Manter `RichTextEditor.tsx` funcional
2. Feature flag: `NEXT_PUBLIC_TIPTAP_EDITOR=true` para ativar novo editor
3. Deploy gradual: admin → blog → páginas públicas

---

## Estabilidade (correções aplicadas)

- **Pipeline de conteúdo**: o editor trabalha com **JSON nativo do Tiptap** — `markupToJson.ts` (markup → JSON) e `jsonToMarkup.ts` (JSON → markup). Não se constrói um documento com schema paralelo: era isso que provocava `RangeError: Invalid content for node doc` (parágrafos convertidos em text nodes soltos no `doc`).
- **Provider**: `content` aceita markup, HTML legado ou JSON; `resetToken` substitui o conteúdo quando se troca de registo (sem emitir `onChange`); toolbars montadas sempre.
- **NodeViews**: ImageBlock, GridBlock, SplitBlock e AdBlock usam obrigatoriamente `NodeViewWrapper` do Tiptap (caso contrário: "Please use the NodeViewWrapper component for your node view"). As toolbars internas só aparecem com o nó selecionado.
- **Conteúdo legado em HTML** (gravado por versões anteriores) é detetado (`looksLikeHtml`) e convertido para markup na primeira gravação.
- Round-trip validado com o conteúdo real que falhava (headings, listas, imagem com attrs, `{{ad}}`, `:::grid`, `:::split`).

## Referências

- [Tiptap Docs](https://tiptap.dev/docs)
- [ProseMirror Guide](https://prosemirror.net/docs/guide/)
- [Novel (referência UI)](https://github.com/steven-tey/novel)
- [ProseMirror Schema](https://prosemirror.net/docs/guide/#schema)
- [NodeViews](https://prosemirror.net/docs/guide/#nodeviews)