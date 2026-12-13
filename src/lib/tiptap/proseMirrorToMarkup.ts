import { Node as ProseMirrorNode, Schema, Fragment } from '@tiptap/pm/model'
import { addListNodes } from '@tiptap/pm/schema-list'
import { schema as baseSchema } from 'prosemirror-schema-basic'

export interface SerializeOptions {
  schema?: Schema
}

function createSchema(): Schema {
  const schema = new Schema({
    nodes: addListNodes(baseSchema.spec.nodes, 'paragraph block*', 'block'),
    marks: baseSchema.spec.marks,
  })
  return schema
}

export function proseMirrorToMarkup(
  doc: ProseMirrorNode,
  options: SerializeOptions = {}
): string {
  const schema = options.schema || createSchema()
  const lines: string[] = []
  serializeFragment(doc.content, schema, lines)
  return lines.join('\n')
}

function serializeFragment(fragment: Fragment, schema: Schema, lines: string[]): void {
  fragment.forEach((node) => {
    serializeNode(node, schema, lines)
  })
}

function serializeNode(node: ProseMirrorNode, schema: Schema, lines: string[]): void {
  switch (node.type.name) {
    case 'doc':
      serializeFragment(node.content, schema, lines)
      break

    case 'paragraph':
      if (node.textContent) {
        lines.push(node.textContent)
      }
      break

    case 'heading':
      const level = node.attrs.level || 1
      const prefix = '#'.repeat(level)
      lines.push(`${prefix} ${node.textContent}`)
      break

    case 'bulletList':
      serializeBulletList(node, schema, lines)
      break

    case 'listItem':
      serializeFragment(node.content, schema, lines)
      break

    case 'imageBlock':
      serializeImageBlock(node, lines)
      break

    case 'gridBlock':
      serializeGridBlock(node, lines)
      break

    case 'splitBlock':
      serializeSplitBlock(node, lines)
      break

    case 'adBlock':
      lines.push('{{ad}}')
      break

    case 'text':
      lines.push(node.text || '')
      break

    default:
      if (node.content.size > 0) {
        serializeFragment(node.content, schema, lines)
      }
  }
}

function serializeBulletList(node: ProseMirrorNode, schema: Schema, lines: string[]): void {
  node.forEach((listItem) => {
    let itemText = ''
    listItem.forEach((child) => {
      if (child.type.name === 'paragraph') {
        itemText = child.textContent || ''
      }
    })
    if (itemText) {
      lines.push(`- ${itemText}`)
    }
  })
}

function serializeImageBlock(node: ProseMirrorNode, lines: string[]): void {
  const { src, alt, align, width, wrap } = node.attrs
  const attrs: string[] = []

  if (align && align !== 'center') attrs.push(`align=${align}`)
  if (width && width !== 100) attrs.push(`width=${width}`)
  if (wrap) attrs.push('wrap=1')

  const attrStr = attrs.length > 0 ? `{${attrs.join(' ')}}` : ''
  lines.push(`![${alt || ''}](${src})${attrStr}`)
}

function serializeGridBlock(node: ProseMirrorNode, lines: string[]): void {
  const { columns, images } = node.attrs
  lines.push(`:::grid ${columns}`)

  for (const img of images) {
    lines.push(`![${img.alt || ''}](${img.src})`)
  }

  lines.push(':::')
}

function serializeSplitBlock(node: ProseMirrorNode, lines: string[]): void {
  const { leftContent, rightContent, leftType, rightType } = node.attrs

  lines.push(':::split')

  if (leftType === 'image' && leftContent) {
    lines.push(`![Image](${leftContent})`)
  } else if (leftContent) {
    lines.push(leftContent)
  }

  lines.push('---')

  if (rightType === 'image' && rightContent) {
    lines.push(`![Image](${rightContent})`)
  } else if (rightContent) {
    lines.push(rightContent)
  }

  lines.push(':::')
}

export function serializeToHtml(doc: ProseMirrorNode, schema?: Schema): string {
  const serializer = createHtmlSerializer(schema || createSchema())
  return serializer.serializeFragment(doc.content)
}

function createHtmlSerializer(schema: Schema): any {
  return {
    serializeFragment(fragment: Fragment): string {
      let html = ''
      fragment.forEach((node) => {
        html += this.serializeNode(node)
      })
      return html
    },
    serializeNode(node: ProseMirrorNode): string {
      const serializer = node.type.spec.serialize || this.defaultSerialize
      return serializer(node, this)
    },
    defaultSerialize(node: ProseMirrorNode, serializer: any): string {
      if (node.isText) {
        return node.text || ''
      }
      const attrs = node.attrs
      const attrStr = Object.entries(attrs)
        .filter(([, v]) => v != null)
        .map(([k, v]) => `${k}="${v}"`)
        .join(' ')
      const content = serializer.serializeFragment(node.content)
      return `<${node.type.name}${attrStr ? ` ${attrStr}` : ''}>${content}</${node.type.name}>`
    },
  }
}

export function createDomSerializer(schema: Schema): any {
  const document = typeof window !== 'undefined' ? window.document : null
  if (!document) return null

  return {
    serializeFragment(fragment: Fragment): DocumentFragment {
      const frag = document.createDocumentFragment()
      fragment.forEach((node) => {
        const el = this.serializeNode(node)
        if (el) frag.appendChild(el)
      })
      return frag
    },
    serializeNode(node: ProseMirrorNode): HTMLElement | null {
      const serializer = node.type.spec.toDOM
      if (serializer) {
        const result = serializer(node)
        // Handle different toDOM return formats
        if (Array.isArray(result)) {
          const [tag, attrs, content] = result
          const el = document.createElement(tag)
          if (attrs) {
            Object.entries(attrs).forEach(([k, v]) => {
              if (v != null) el.setAttribute(k, String(v))
            })
          }
          if (content === 0) {
            if (node.content.size > 0) {
              const childFrag = this.serializeFragment(node.content)
              el.appendChild(childFrag)
            }
          }
          return el
        }
        // If it's a DOM node, clone it
        if (result instanceof Node) {
          return result.cloneNode(true) as HTMLElement
        }
        // If it's an object with dom property
        if (result && typeof result === 'object' && 'dom' in result) {
          return (result.dom as Node).cloneNode(true) as HTMLElement
        }
        return null
      }
      return null
    },
  }
}