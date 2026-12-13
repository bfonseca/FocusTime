import { Node as ProseMirrorNode, Schema, DOMParser, NodeType, Fragment } from '@tiptap/pm/model'
import { addListNodes } from '@tiptap/pm/schema-list'
import { schema as baseSchema } from 'prosemirror-schema-basic'

export interface MarkupNode {
  type: string
  attrs?: Record<string, any>
  content?: MarkupNode[]
  text?: string
  marks?: Array<{ type: string; attrs?: Record<string, any> }>
}

export interface ParseOptions {
  schema?: Schema
}

function createSchema(): Schema {
  const schema = new Schema({
    nodes: addListNodes(baseSchema.spec.nodes, 'paragraph block*', 'block'),
    marks: baseSchema.spec.marks,
  })
  return schema
}

export function markupToProseMirror(
  markup: string,
  options: ParseOptions = {}
): ProseMirrorNode {
  const schema = options.schema || createSchema()
  const nodes = parseMarkup(markup)
  return buildProseMirrorNode(nodes, schema)
}

function parseMarkup(markup: string): MarkupNode[] {
  const lines = markup.split('\n')
  const nodes: MarkupNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i].trimEnd()

    if (!line) {
      i++
      continue
    }

    if (line.startsWith('## ')) {
      nodes.push({ type: 'heading', attrs: { level: 2 }, text: line.slice(3) })
    } else if (line.startsWith('### ')) {
      nodes.push({ type: 'heading', attrs: { level: 3 }, text: line.slice(4) })
    } else if (line.startsWith('- ')) {
      const listItems: MarkupNode[] = []
      while (i < lines.length && lines[i].trimStart().startsWith('- ')) {
        const itemText = lines[i].trimStart().slice(2)
        listItems.push({ type: 'listItem', content: [{ type: 'paragraph', text: itemText }] })
        i++
      }
      nodes.push({ type: 'bulletList', content: listItems })
      continue
    } else if (line.startsWith('![[') || line.match(/^!\[.*\]\(.*\)\{.*\}$/)) {
      const imageNode = parseImageMarkup(line)
      if (imageNode) nodes.push(imageNode)
    } else if (line === '{{ad}}') {
      nodes.push({ type: 'adBlock', attrs: {} })
    } else if (line.startsWith(':::grid')) {
      const gridNode = parseGridMarkup(lines, i)
      if (gridNode) {
        nodes.push(gridNode.node)
        i = gridNode.nextIndex
      }
    } else if (line.startsWith(':::split')) {
      const splitNode = parseSplitMarkup(lines, i)
      if (splitNode) {
        nodes.push(splitNode.node)
        i = splitNode.nextIndex
      }
    } else {
      nodes.push({ type: 'paragraph', text: line })
    }

    i++
  }

  return nodes
}

function parseImageMarkup(line: string): MarkupNode | null {
  const match = line.match(/^!\[(.*?)\]\((.*?)\)(?:\{(.*?)\})?$/)
  if (!match) return null

  const [, alt, src, attrsStr] = match
  const attrs: Record<string, any> = { src, alt }

  if (attrsStr) {
    attrsStr.split(' ').forEach((pair) => {
      const [key, value] = pair.split('=')
      if (key && value) {
        attrs[key] = value.replace(/^"|"$/g, '')
      }
    })
  }

  return { type: 'imageBlock', attrs }
}

function parseGridMarkup(
  lines: string[],
  startIndex: number
): { node: MarkupNode; nextIndex: number } | null {
  const headerMatch = lines[startIndex].match(/^:::grid\s+(\d+)?/)
  if (!headerMatch) return null

  const columns = parseInt(headerMatch[1] || '2', 10)
  const images: Array<{ src: string; alt?: string }> = []
  let i = startIndex + 1

  while (i < lines.length && !lines[i].startsWith(':::')) {
    const line = lines[i].trim()
    if (line) {
      const imgMatch = line.match(/^!\[(.*?)\]\((.*?)\)/)
      if (imgMatch) {
        images.push({ src: imgMatch[2], alt: imgMatch[1] })
      }
    }
    i++
  }

  if (i >= lines.length || !lines[i].startsWith(':::')) return null

  return {
    node: { type: 'gridBlock', attrs: { columns, images } },
    nextIndex: i,
  }
}

function parseSplitMarkup(
  lines: string[],
  startIndex: number
): { node: MarkupNode; nextIndex: number } | null {
  if (!lines[startIndex].startsWith(':::split')) return null

  const leftLines: string[] = []
  const rightLines: string[] = []
  let isLeft = true
  let i = startIndex + 1

  while (i < lines.length && !lines[i].startsWith(':::')) {
    const line = lines[i]
    if (line === '---') {
      isLeft = false
    } else if (isLeft) {
      leftLines.push(line)
    } else {
      rightLines.push(line)
    }
    i++
  }

  if (i >= lines.length || !lines[i].startsWith(':::')) return null

  const leftContent = leftLines.join('\n').trim()
  const rightContent = rightLines.join('\n').trim()

  const leftType = leftContent.startsWith('![') ? 'image' : 'text'
  const rightType = rightContent.startsWith('![') ? 'image' : 'text'

  let leftSrc = leftContent
  let rightSrc = rightContent

  if (leftType === 'image') {
    const match = leftContent.match(/!\[.*?\]\((.*?)\)/)
    leftSrc = match ? match[1] : ''
  }
  if (rightType === 'image') {
    const match = rightContent.match(/!\[.*?\]\((.*?)\)/)
    rightSrc = match ? match[1] : ''
  }

  return {
    node: {
      type: 'splitBlock',
      attrs: {
        leftContent: leftSrc,
        rightContent: rightSrc,
        leftType,
        rightType,
      },
    },
    nextIndex: i,
  }
}

function buildProseMirrorNode(nodes: MarkupNode[], schema: Schema): ProseMirrorNode {
  const fragment = buildFragment(nodes, schema)
  return schema.node('doc', null, fragment)
}

function buildFragment(nodes: MarkupNode[], schema: Schema): any {
  const children: ProseMirrorNode[] = []

  for (const node of nodes) {
    const pmNode = buildNode(node, schema)
    if (pmNode) children.push(pmNode)
  }

  return Fragment.fromArray(children)
}

function buildNode(node: MarkupNode, schema: Schema): ProseMirrorNode | null {
  const nodeType = schema.nodes[node.type]
  if (!nodeType) return null

  if (node.type === 'paragraph') {
    return nodeType.create(node.attrs || null, node.text ? schema.text(node.text) : null)
  }

  if (node.type === 'heading') {
    return nodeType.create(node.attrs || null, node.text ? schema.text(node.text) : null)
  }

  if (node.type === 'bulletList' && node.content) {
    const items = node.content.map((item) => buildNode(item, schema)).filter(Boolean)
    return nodeType.create(null, Fragment.fromArray(items as ProseMirrorNode[]))
  }

  if (node.type === 'listItem' && node.content) {
    const content = buildFragment(node.content, schema)
    return nodeType.create(null, content)
  }

  if (['imageBlock', 'gridBlock', 'splitBlock', 'adBlock'].includes(node.type)) {
    return nodeType.create(node.attrs || {})
  }

  return nodeType.create(node.attrs || {}, buildFragment(node.content || [], schema))
}

export function createParser(schema: Schema): DOMParser {
  return DOMParser.fromSchema(schema)
}

export function createSerializer(schema: Schema): any {
  return DOMParser.fromSchema(schema)
}