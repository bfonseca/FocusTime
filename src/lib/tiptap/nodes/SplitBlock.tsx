import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react'

export interface SplitBlockOptions {
  HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    splitBlockCmd: {
      setSplitBlock: (options: {
        leftContent: string
        rightContent: string
        leftType: 'text' | 'image'
        rightType: 'text' | 'image'
      }) => ReturnType
    }
  }
}

export const SplitBlock = Node.create<SplitBlockOptions>({
  name: 'splitBlock',

  group: 'block',

  selectable: true,

  atom: true,

  draggable: true,

  addAttributes() {
    return {
      leftContent: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-left-content') || '',
        renderHTML: (attributes) => ({ 'data-left-content': attributes.leftContent }),
      },
      rightContent: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-right-content') || '',
        renderHTML: (attributes) => ({ 'data-right-content': attributes.rightContent }),
      },
      leftType: {
        default: 'text',
        parseHTML: (element) => element.getAttribute('data-left-type') || 'text',
        renderHTML: (attributes) => ({ 'data-left-type': attributes.leftType }),
      },
      rightType: {
        default: 'text',
        parseHTML: (element) => element.getAttribute('data-right-type') || 'text',
        renderHTML: (attributes) => ({ 'data-right-type': attributes.rightType }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-type="split-block"]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    const { leftContent, rightContent, leftType, rightType, ...rest } = HTMLAttributes

    return [
      'figure',
      mergeAttributes(this.options.HTMLAttributes, {
        'data-type': 'split-block',
        class: 'split-block',
        ...rest,
      }),
      [
        'div',
        { class: 'split-block__pane split-block__pane--left' },
        leftType === 'image' ? ['img', { src: leftContent, alt: '', style: 'width: 100%; height: auto;' }] : ['div', { class: 'split-block__text' }, leftContent],
      ],
      [
        'div',
        { class: 'split-block__pane split-block__pane--right' },
        rightType === 'image' ? ['img', { src: rightContent, alt: '', style: 'width: 100%; height: auto;' }] : ['div', { class: 'split-block__text' }, rightContent],
      ],
    ]
  },

  addCommands() {
    return {
      setSplitBlock:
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
    return ReactNodeViewRenderer(SplitBlockView)
  },
})

function SplitBlockView({ node, updateAttributes, deleteNode, editor, selected }: any) {
  const { leftContent, rightContent, leftType, rightType } = node.attrs

  const handleLeftContentChange = (content: string) => {
    updateAttributes({ leftContent: content })
  }

  const handleRightContentChange = (content: string) => {
    updateAttributes({ rightContent: content })
  }

  const handleLeftTypeChange = (type: 'text' | 'image') => {
    updateAttributes({ leftType: type })
  }

  const handleRightTypeChange = (type: 'text' | 'image') => {
    updateAttributes({ rightType: type })
  }

  const handleDelete = () => {
    deleteNode()
  }

  const handleImageUrlChange = (side: 'left' | 'right', url: string) => {
    if (side === 'left') {
      updateAttributes({ leftContent: url, leftType: 'image' })
    } else {
      updateAttributes({ rightContent: url, rightType: 'image' })
    }
  }

  return (
    <NodeViewWrapper as="figure" className="split-block" contentEditable={false} data-selected={selected ? 'true' : 'false'}>
      {selected && (
        <div className="split-block__toolbar" contentEditable={false}>
          <div className="split-block__pane-controls">
            <label>
              Left:
              <select
                value={leftType}
                onChange={(e) => handleLeftTypeChange(e.target.value as 'text' | 'image')}
              >
                <option value="text">Text</option>
                <option value="image">Image</option>
              </select>
            </label>
            {leftType === 'image' ? (
              <input
                type="url"
                value={leftContent}
                onChange={(e) => handleImageUrlChange('left', e.target.value)}
                placeholder="Image URL"
                className="split-block__image-input"
              />
            ) : (
              <textarea
                value={leftContent}
                onChange={(e) => handleLeftContentChange(e.target.value)}
                placeholder="Left content"
                className="split-block__text-input"
              />
            )}
          </div>
          <div className="split-block__pane-controls">
            <label>
              Right:
              <select
                value={rightType}
                onChange={(e) => handleRightTypeChange(e.target.value as 'text' | 'image')}
              >
                <option value="text">Text</option>
                <option value="image">Image</option>
              </select>
            </label>
            {rightType === 'image' ? (
              <input
                type="url"
                value={rightContent}
                onChange={(e) => handleImageUrlChange('right', e.target.value)}
                placeholder="Image URL"
                className="split-block__image-input"
              />
            ) : (
              <textarea
                value={rightContent}
                onChange={(e) => handleRightContentChange(e.target.value)}
                placeholder="Right content"
                className="split-block__text-input"
              />
            )}
          </div>
          <button onClick={handleDelete} className="split-block__delete-btn">
            ×
          </button>
        </div>
      )}
      <div className="split-block__content">
        <div className="split-block__pane split-block__pane--left">
          {leftType === 'image' && leftContent ? (
            <img src={leftContent} alt="" />
          ) : (
            <div className="split-block__text" dangerouslySetInnerHTML={{ __html: leftContent }} />
          )}
        </div>
        <div className="split-block__pane split-block__pane--right">
          {rightType === 'image' && rightContent ? (
            <img src={rightContent} alt="" />
          ) : (
            <div className="split-block__text" dangerouslySetInnerHTML={{ __html: rightContent }} />
          )}
        </div>
      </div>
    </NodeViewWrapper>
  )
}

export default SplitBlock