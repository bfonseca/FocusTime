import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react'

export interface GridBlockOptions {
  HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    gridBlock: {
      setGridBlock: (options: {
        columns: number
        images: Array<{ src: string; alt?: string }>
      }) => ReturnType
    }
  }
}

export const GridBlock = Node.create<GridBlockOptions>({
  name: 'gridBlock',

  group: 'block',

  selectable: true,

  atom: true,

  draggable: true,

  addAttributes() {
    return {
      columns: {
        default: 2,
        parseHTML: (element) => parseInt(element.getAttribute('data-columns') || '2', 10),
        renderHTML: (attributes) => ({ 'data-columns': attributes.columns }),
      },
      images: {
        default: [],
        parseHTML: (element) => {
          const data = element.getAttribute('data-images')
          try {
            return data ? JSON.parse(data) : []
          } catch {
            return []
          }
        },
        renderHTML: (attributes) => ({
          'data-images': JSON.stringify(attributes.images),
        }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-type="grid-block"]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    const { columns, images, ...rest } = HTMLAttributes
    const gridStyle = `grid-template-columns: repeat(${columns}, 1fr);`

    return [
      'figure',
      mergeAttributes(this.options.HTMLAttributes, {
        'data-type': 'grid-block',
        class: 'grid-block',
        style: gridStyle,
        ...rest,
      }),
      ...images.map((img: { src: string; alt?: string }, index: number) => [
        'div',
        { class: 'grid-block__item', 'data-index': index },
        ['img', { src: img.src, alt: img.alt || '', style: 'width: 100%; height: auto; object-fit: cover;' }],
        img.alt ? ['figcaption', { class: 'grid-block__caption' }, img.alt] : null,
      ]),
    ]
  },

  addCommands() {
    return {
      setGridBlock:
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
    return ReactNodeViewRenderer(GridBlockView)
  },
})

function GridBlockView({ node, updateAttributes, deleteNode, editor, selected }: any) {
  const { columns, images } = node.attrs

  const handleColumnsChange = (newColumns: number) => {
    updateAttributes({ columns: Math.max(1, Math.min(6, newColumns)) })
  }

  const handleDelete = () => {
    deleteNode()
  }

  const handleAddImage = () => {
    // In a real implementation, this would open a file picker
    const src = prompt('Enter image URL:')
    if (src) {
      const alt = prompt('Enter alt text (optional):') || ''
      updateAttributes({
        images: [...images, { src, alt }],
      })
    }
  }

  const handleRemoveImage = (index: number) => {
    const newImages = images.filter((_: any, i: number) => i !== index)
    updateAttributes({ images: newImages })
  }

  return (
    <NodeViewWrapper
      as="figure"
      className="grid-block"
      style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
      contentEditable={false}
      data-selected={selected ? 'true' : 'false'}
    >
      {selected && (
        <div className="grid-block__toolbar" contentEditable={false}>
          <label className="grid-block__columns-label">
            Columns:
            <select
              value={columns}
              onChange={(e) => handleColumnsChange(parseInt(e.target.value, 10))}
              className="grid-block__columns-select"
            >
              {[1, 2, 3, 4, 5, 6].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <button onClick={handleAddImage} className="grid-block__add-btn">
            + Add Image
          </button>
          <button onClick={handleDelete} className="grid-block__delete-btn">
            ×
          </button>
        </div>
      )}
      <div className="grid-block__grid">
        {images.map((img: { src: string; alt?: string }, index: number) => (
          <div key={index} className="grid-block__item">
            <img src={img.src} alt={img.alt || ''} />
            {img.alt && (
              <figcaption className="grid-block__caption" contentEditable={false}>
                {img.alt}
              </figcaption>
            )}
            {selected && (
              <button
                onClick={() => handleRemoveImage(index)}
                className="grid-block__remove-btn"
                aria-label="Remove image"
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
    </NodeViewWrapper>
  )
}

export default GridBlock