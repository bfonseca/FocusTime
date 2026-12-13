import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react'

export interface AdBlockOptions {
  HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    adBlock: {
      setAdBlock: (options: {
        adId?: string
        adType?: 'banner' | 'sidebar' | 'inline' | 'native'
        customData?: Record<string, any>
      }) => ReturnType
    }
  }
}

export const AdBlock = Node.create<AdBlockOptions>({
  name: 'adBlock',

  group: 'block',

  selectable: true,

  atom: true,

  draggable: true,

  addAttributes() {
    return {
      adId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-ad-id'),
        renderHTML: (attributes) => ({ 'data-ad-id': attributes.adId }),
      },
      adType: {
        default: 'inline',
        parseHTML: (element) => element.getAttribute('data-ad-type') || 'inline',
        renderHTML: (attributes) => ({ 'data-ad-type': attributes.adType }),
      },
      customData: {
        default: {},
        parseHTML: (element) => {
          const data = element.getAttribute('data-custom-data')
          try {
            return data ? JSON.parse(data) : {}
          } catch {
            return {}
          }
        },
        renderHTML: (attributes) => ({
          'data-custom-data': JSON.stringify(attributes.customData),
        }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-type="ad-block"]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    const { adId, adType, customData, ...rest } = HTMLAttributes
    const adClass = ['ad-block', `ad-block--${adType}`].filter(Boolean).join(' ')

    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, {
        'data-type': 'ad-block',
        class: adClass,
        'data-ad-id': adId || '',
        'data-ad-type': adType,
        'data-custom-data': JSON.stringify(customData),
        ...rest,
      }),
      ['div', { class: 'ad-block__label' }, 'Advertisement'],
      ['div', { class: 'ad-block__content' }, adId ? `Ad unit: ${adId}` : 'Ad placeholder'],
    ]
  },

  addCommands() {
    return {
      setAdBlock:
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
    return ReactNodeViewRenderer(AdBlockView)
  },
})

function AdBlockView({ node, updateAttributes, deleteNode, editor, selected }: any) {
  const { adId, adType, customData } = node.attrs

  const handleAdIdChange = (id: string) => {
    updateAttributes({ adId: id })
  }

  const handleAdTypeChange = (type: 'banner' | 'sidebar' | 'inline' | 'native') => {
    updateAttributes({ adType: type })
  }

  const handleCustomDataChange = (key: string, value: string) => {
    updateAttributes({
      customData: { ...customData, [key]: value },
    })
  }

  const handleDelete = () => {
    deleteNode()
  }

  const adClass = ['ad-block', `ad-block--${adType}`].filter(Boolean).join(' ')

  return (
    <NodeViewWrapper as="div" className={adClass} contentEditable={false} data-selected={selected ? 'true' : 'false'}>
      {selected && (
        <div className="ad-block__toolbar" contentEditable={false}>
          <label className="ad-block__field">
            Ad ID:
            <input
              type="text"
              value={adId || ''}
              onChange={(e) => handleAdIdChange(e.target.value)}
              placeholder="e.g., google_adsense_123"
              className="ad-block__input"
            />
          </label>
          <label className="ad-block__field">
            Type:
            <select
              value={adType}
              onChange={(e) => handleAdTypeChange(e.target.value as 'banner' | 'sidebar' | 'inline' | 'native')}
              className="ad-block__select"
            >
              <option value="inline">Inline</option>
              <option value="banner">Banner</option>
              <option value="sidebar">Sidebar</option>
              <option value="native">Native</option>
            </select>
          </label>
          <button onClick={handleDelete} className="ad-block__delete-btn" aria-label="Delete ad block">
            ×
          </button>
        </div>
      )}
      <div className="ad-block__preview">
        <span className="ad-block__badge">AD</span>
        <span className="ad-block__info">{adId ? `Unit: ${adId}` : 'Ad placeholder'}</span>
        <span className="ad-block__type">({adType})</span>
      </div>
      {Object.keys(customData).length > 0 && (
        <div className="ad-block__custom-data">
          <strong>Custom Data:</strong>
          <pre>{JSON.stringify(customData, null, 2)}</pre>
        </div>
      )}
    </NodeViewWrapper>
  )
}

export default AdBlock