import type { JSONContent } from '@tiptap/core'

/**
 * Serializa JSON do Tiptap/ProseMirror de volta para o mini-markup do site.
 * Compatível com `parseContent` (ContentBody) e com conteúdo legado.
 *
 * Saída:
 *   ## Título / ### Subtítulo
 *   - item
 *   ![alt](src){align=left width=50 wrap=1}
 *   {{ad}}
 *   :::grid N \n imagens \n :::
 *   :::split \n esquerda \n --- \n direita \n :::
 */

type Marks = Array<{ type: string; attrs?: Record<string, any> }> | undefined

function applyMarks(text: string, marks: Marks): string {
  if (!marks || marks.length === 0) return text
  let out = text
  for (const mark of marks) {
    const type = mark?.type
    if (type === 'bold') out = `**${out}**`
    else if (type === 'italic') out = `*${out}*`
    else if (type === 'code') out = `\`${out}\``
    // underline / highlight / link / color não têm representação no markup — ignorar
  }
  return out
}

function textOf(node: JSONContent): string {
  if (!node) return ''
  if (node.type === 'text') return applyMarks(node.text ?? '', node.marks as Marks)
  if (node.type === 'hardBreak') return '\n'
  if (!node.content) return ''
  return node.content.map(textOf).join('')
}

function imageMarkup(attrs: Record<string, any> | undefined, fallbackAlt = ''): string {
  const a = attrs ?? {}
  const alt = a.alt ?? fallbackAlt ?? ''
  const src = a.src ?? ''
  const extras: string[] = []
  if (a.align && a.align !== 'center') extras.push(`align=${a.align}`)
  if (a.width && Number(a.width) !== 100) extras.push(`width=${a.width}`)
  if (a.wrap === true || a.wrap === 'true') extras.push('wrap=1')
  const suffix = extras.length > 0 ? `{${extras.join(' ')}}` : ''
  return `![${alt}](${src})${suffix}`
}

/** Converte um bloco (folha ou container simples) em linha(s) de markup. */
function blockToMarkup(node: JSONContent): string[] {
  if (!node) return []

  switch (node.type) {
    case 'heading': {
      const level = Number(node.attrs?.level ?? 2)
      const prefix = '#'.repeat(level >= 1 && level <= 3 ? level : 2)
      return [`${prefix} ${textOf(node)}`]
    }

    case 'paragraph': {
      const text = textOf(node)
      return text.trim() ? [text] : []
    }

    case 'bulletList':
    case 'orderedList': {
      const items = (node.content ?? []).map((item) => {
        const inner = (item.content ?? []).map(textOf).join(' ').trim()
        return `- ${inner}`
      })
      // Um único bloco (linhas consecutivas) para não partir a lista em várias.
      return items.length > 0 ? [items.join('\n')] : []
    }

    case 'listItem':
      return (node.content ?? []).flatMap(blockToMarkup)

    case 'imageBlock':
      return [imageMarkup(node.attrs)]

    case 'gridBlock': {
      const columns = Number(node.attrs?.columns ?? 2)
      const images: Array<{ src?: string; alt?: string }> = node.attrs?.images ?? []
      const lines = [`:::grid ${Math.min(4, Math.max(2, columns))}`]
      for (const img of images) {
        lines.push(imageMarkup(img as Record<string, any>))
      }
      lines.push(':::')
      return [lines.join('\n')]
    }

    case 'splitBlock': {
      const a = node.attrs ?? {}
      const leftType = a.leftType ?? (Array.isArray(a.left) ? 'blocks' : 'text')
      const rightType = a.rightType ?? (Array.isArray(a.right) ? 'blocks' : 'text')

      const renderSide = (type: string, content: unknown, blocks: unknown): string => {
        if (type === 'image') {
          const url = typeof content === 'string' ? content : ''
          return url ? `![Image](${url})` : ''
        }
        if (Array.isArray(blocks)) {
          return (blocks as JSONContent[])
            .flatMap(blockToMarkup)
            .join('\n')
        }
        return typeof content === 'string' ? content : ''
      }

      const left = renderSide(leftType, a.leftContent, a.left)
      const right = renderSide(rightType, a.rightContent, a.right)
      return [`:::split\n${left}\n---\n${right}\n:::`]
    }

    case 'adBlock':
      return ['{{ad}}']

    case 'codeBlock': {
      const text = textOf(node)
      return text ? [text] : []
    }

    case 'blockquote':
      return (node.content ?? []).flatMap(blockToMarkup)

    case 'horizontalRule':
      return []

    case 'table':
    case 'tableRow':
    case 'tableCell':
    case 'tableHeader':
      return (node.content ?? []).flatMap(blockToMarkup)

    default: {
      if (node.content) return node.content.flatMap(blockToMarkup)
      const text = textOf(node)
      return text.trim() ? [text] : []
    }
  }
}

/** JSONContent (doc ou nó) → markup do site. */
export function jsonToMarkup(json: JSONContent | null | undefined): string {
  if (!json) return ''
  const blocks =
    json.type === 'doc' || !json.type
      ? (json.content ?? []).flatMap(blockToMarkup)
      : blockToMarkup(json)

  // Blocos separados por linha em branco (parseContent divide por \n{2,}).
  return blocks
    .map((block) => block.replace(/\n+$/g, ''))
    .filter((block) => block.trim().length > 0)
    .join('\n\n')
}

/** Serializador tolerante: nunca rebenta, devolve texto simples em último caso. */
export function safeJsonToMarkup(json: JSONContent | null | undefined): string {
  try {
    return jsonToMarkup(json)
  } catch (error) {
    console.error('[tiptap] jsonToMarkup failed:', error)
    try {
      const text = textOf(json ?? {})
      return text.trim()
    } catch {
      return ''
    }
  }
}
