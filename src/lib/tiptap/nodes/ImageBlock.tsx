import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react'

export interface ImageBlockOptions {
  HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    imageBlock: {
      setImageBlock: (options: {
        src: string
        alt?: string
        align?: 'left' | 'center' | 'right'
        width?: number
        wrap?: boolean
      }) => ReturnType
    }
  }
}

export const ImageBlock = Node.create<ImageBlockOptions>({
  name: 'imageBlock',

  group: 'block',

  selectable: true,

  atom: true,

  draggable: true,

  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (element) => element.getAttribute('src'),
        renderHTML: (attributes) => ({ src: attributes.src }),
      },
      alt: {
        default: '',
        parseHTML: (element) => element.getAttribute('alt'),
        renderHTML: (attributes) => ({ alt: attributes.alt }),
      },
      align: {
        default: 'center',
        parseHTML: (element) => element.getAttribute('data-align') || 'center',
        renderHTML: (attributes) => ({ 'data-align': attributes.align }),
      },
      width: {
        default: 100,
        parseHTML: (element) => parseInt(element.getAttribute('data-width') || '100', 10),
        renderHTML: (attributes) => ({ 'data-width': attributes.width }),
      },
      wrap: {
        default: false,
        parseHTML: (element) => element.getAttribute('data-wrap') === 'true',
        renderHTML: (attributes) => ({ 'data-wrap': attributes.wrap }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-type="image-block"]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    const { src, alt, align, width, wrap, ...rest } = HTMLAttributes
    const style = `width: ${width}%; max-width: 100%;`
    const figureClass = [
      'image-block',
      `image-block--align-${align}`,
      wrap ? 'image-block--wrap' : '',
    ]
      .filter(Boolean)
      .join(' ')

    return [
      'figure',
      mergeAttributes(this.options.HTMLAttributes, { 'data-type': 'image-block', class: figureClass, style }, rest),
      ['img', { src, alt, style }],
      ['figcaption', { class: 'image-block__caption' }, alt],
    ]
  },

  addCommands() {
    return {
      setImageBlock:
        (options) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: options,
          })
        },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageBlockView)
  },
})

function ImageBlockView({ node, updateAttributes, deleteNode, editor, selected }: any) {
  const { src, alt, align, width, wrap } = node.attrs

  const handleAlignChange = (newAlign: 'left' | 'center' | 'right') => {
    updateAttributes({ align: newAlign })
  }

  const handleWidthChange = (newWidth: number) => {
    updateAttributes({ width: Math.max(10, Math.min(100, newWidth)) })
  }

  const handleWrapToggle = () => {
    updateAttributes({ wrap: !wrap })
  }

  const handleDelete = () => {
    deleteNode()
  }

  const figureClass = [
    'image-block',
    `image-block--align-${align}`,
    wrap ? 'image-block--wrap' : '',
  ].filter(Boolean).join(' ')

  return (
    <NodeViewWrapper
      as="figure"
      className={figureClass}
      style={{ width: `${width}%`, maxWidth: '100%' }}
      contentEditable={false}
      data-selected={selected ? 'true' : 'false'}
    >
      {selected && (
        <div className="image-block__toolbar" contentEditable={false}>
          <select
            value={align}
            onChange={(e) => handleAlignChange(e.target.value as 'left' | 'center' | 'right')}
            className="image-block__align-select"
            aria-label="Image alignment"
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
          <input
            type="range"
            min="10"
            max="100"
            value={width}
            onChange={(e) => handleWidthChange(parseInt(e.target.value, 10))}
            className="image-block__width-slider"
            aria-label="Image width"
          />
          <label className="image-block__wrap-label">
            <input type="checkbox" checked={wrap} onChange={handleWrapToggle} />
            Wrap text
          </label>
          <button onClick={handleDelete} className="image-block__delete-btn" aria-label="Delete image">
            ×
          </button>
        </div>
      )}
      <img src={src} alt={alt} style={{ width: '100%', height: 'auto' }} />
      {alt && (
        <figcaption className="image-block__caption" contentEditable={false}>
          {alt}
        </figcaption>
      )}
    </NodeViewWrapper>
  )
}

export default ImageBlock