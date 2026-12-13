import type { JSONContent } from '@tiptap/core'

/**
 * Converte o mini-markup do site (o mesmo que `parseContent` em ContentBody lê)
 * para JSON nativo do Tiptap/ProseMirror.
 *
 * Formato suportado:
 *   ## Título / ### Subtítulo
 *   - item de lista
 *   ![alt](src){align=left width=50 wrap=1}
 *   {{ad}}
 *   :::grid N \n imagens \n :::
 *   :::split \n esquerda \n --- \n direita \n :::
 *
 * Os blocos são separados por linhas em branco (tal como parseContent faz).
 * NUNCA construir nós com um schema à parte: o Tiptap cria o doc com o schema
 * real do editor, evitando "Invalid content for node doc".
 */

const IMAGE_RE = /^!\[(.*?)\]\((.*?)\)(?:\{(.*?)\})?$/
const AD_RE = /^\{\{\s*ad\s*\}\}$/
const GRID_OPEN_RE = /^:::\s*grid\s*(\d)?\s*$/
const SPLIT_OPEN_RE = /^:::\s*split\s*$/
const HEADING_RE = /^(#{2,3})\s+(.*)$/

interface ImageAttrs {
  align?: 'left' | 'center' | 'right' | 'full'
  width?: number
  wrap?: boolean
}

function parseImageAttrs(raw?: string): ImageAttrs {
  const attrs: ImageAttrs = {}
  if (!raw) return attrs
  raw.split(/[\s,]+/).forEach((pair) => {
    const [key, value] = pair.split('=')
    if (key === 'align' && ['left', 'center', 'right', 'full'].includes(value)) {
      attrs.align = value as ImageAttrs['align']
    }
    if (key === 'width') {
      const n = Number(value)
      if (Number.isFinite(n) && n > 0) attrs.width = Math.min(100, Math.round(n))
    }
    if (key === 'wrap') attrs.wrap = value !== '0' && value !== 'false'
  })
  return attrs
}

/** Divide texto com **negrito**, *itálico* e `código` em nós de texto com marcas. */
export function inlineToTextNodes(text: string): JSONContent[] {
  const nodes: JSONContent[] = []
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  const pushPlain = (value: string) => {
    if (!value) return
    nodes.push({ type: 'text', text: value })
  }

  while ((match = regex.exec(text))) {
    pushPlain(text.slice(lastIndex, match.index))
    const token = match[0]
    if (token.startsWith('**')) {
      nodes.push({ type: 'text', text: token.slice(2, -2), marks: [{ type: 'bold' }] })
    } else if (token.startsWith('`')) {
      nodes.push({ type: 'text', text: token.slice(1, -1), marks: [{ type: 'code' }] })
    } else {
      nodes.push({ type: 'text', text: token.slice(1, -1), marks: [{ type: 'italic' }] })
    }
    lastIndex = match.index + token.length
  }
  pushPlain(text.slice(lastIndex))
  if (nodes.length > 0) return nodes
  return text ? [{ type: 'text', text }] : []
}

function paragraph(text: string): JSONContent {
  return { type: 'paragraph', content: inlineToTextNodes(text) }
}

function parseLines(lines: string[]): JSONContent[] {
  const out: JSONContent[] = []
  let listBuffer: string[] = []

  const flushList = () => {
    if (listBuffer.length > 0) {
      out.push({
        type: 'bulletList',
        content: listBuffer.map((item) => ({
          type: 'listItem',
          content: [paragraph(item)],
        })),
      })
      listBuffer = []
    }
  }

  for (const line of lines) {
    if (AD_RE.test(line)) {
      flushList()
      out.push({ type: 'adBlock', attrs: {} })
      continue
    }
    const image = line.match(IMAGE_RE)
    if (image) {
      flushList()
      const attrs: Record<string, unknown> = { src: image[2], alt: image[1] || '' }
      const extra = parseImageAttrs(image[3])
      if (extra.align) attrs.align = extra.align
      if (extra.width) attrs.width = extra.width
      if (extra.wrap) attrs.wrap = extra.wrap
      out.push({ type: 'imageBlock', attrs })
      continue
    }
    const heading = line.match(HEADING_RE)
    if (heading) {
      flushList()
      out.push({
        type: 'heading',
        attrs: { level: heading[1].length },
        content: inlineToTextNodes(heading[2]),
      })
      continue
    }
    if (line.startsWith('- ')) {
      listBuffer.push(line.slice(2))
      continue
    }
    flushList()
    out.push(paragraph(line))
  }

  flushList()
  return out
}

/** Convert em JSON do Tiptap a partir do markup do site. */
export function markupToJson(markup: string): JSONContent {
  const normalized = (markup ?? '').replace(/\r\n/g, '\n')
  const chunks = normalized.split(/\n{2,}/)
  const content: JSONContent[] = []

  for (const chunk of chunks) {
    const lines = chunk
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length === 0) continue

    if (GRID_OPEN_RE.test(lines[0])) {
      const columns = Number(lines[0].match(GRID_OPEN_RE)?.[1] ?? 3)
      const images = lines
        .slice(1)
        .filter((line) => line !== ':::')
        .map((line) => line.match(IMAGE_RE))
        .filter((match): match is RegExpMatchArray => Boolean(match))
        .map((match) => ({ src: match[2], alt: match[1] || '' }))
      content.push({
        type: 'gridBlock',
        attrs: { columns: Math.min(4, Math.max(2, columns)), images },
      })
      continue
    }

    if (SPLIT_OPEN_RE.test(lines[0])) {
      const inner = lines.slice(1).filter((line) => line !== ':::')
      const separator = inner.indexOf('---')
      const leftLines = separator >= 0 ? inner.slice(0, separator) : inner
      const rightLines = separator >= 0 ? inner.slice(separator + 1) : []

      // Side única com uma imagem → tipo 'image' (igual ao comportamento do RichTextEditor).
      const sideToAttrs = (sideLines: string[]) => {
        const text = sideLines.join('\n').trim()
        const single = sideLines.length === 1 ? sideLines[0].match(IMAGE_RE) : null
        if (single) {
          return { content: single[2], type: 'image' as const }
        }
        return { content: text, type: 'text' as const }
      }

      const left = sideToAttrs(leftLines)
      const right = sideToAttrs(rightLines)

      content.push({
        type: 'splitBlock',
        attrs: {
          leftContent: left.content,
          rightContent: right.content,
          leftType: left.type,
          rightType: right.type,
        },
      })
      continue
    }

    content.push(...parseLines(lines))
  }

  // Doc nunca vazio — Tiptap exige pelo menos um bloco.
  if (content.length === 0) content.push({ type: 'paragraph' })

  return { type: 'doc', content }
}

/**
 * Conteúdo de uma coluna do split — mantido como string (ver attrs do SplitBlock).
 */

/** Verdadeiro se o conteúdo parece HTML (conteúdo legado guardado por engano). */
export function looksLikeHtml(value: string): boolean {
  return /^\s*</.test(value ?? '')
}

/** Normaliza o valor vindo da BD para o `content` do Tiptap. */
export function normalizeEditorContent(value: string): JSONContent | string {
  if (!value || !value.trim()) {
    return { type: 'doc', content: [{ type: 'paragraph' }] }
  }
  if (looksLikeHtml(value)) return value
  return markupToJson(value)
}
