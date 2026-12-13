'use client';

import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react';
import { Megaphone, Maximize, AlignLeft, AlignRight, Trash2 } from 'lucide-react';

type AdLayout = 'full' | 'left' | 'right';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    adBlock: {
      setAdBlock: (attrs: {
        slot: string;
        label?: string;
        layout?: AdLayout;
        width?: number;
        ratio?: string;
      }) => ReturnType;
    };
  }
}

export const AdBlock = Node.create({
  name: 'adBlock',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      slot: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-slot') || '',
        renderHTML: (attributes) => ({ 'data-slot': attributes.slot }),
      },
      label: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-label') || '',
        renderHTML: (attributes) => ({ 'data-label': attributes.label }),
      },
      layout: {
        default: 'full' as AdLayout,
        parseHTML: (element) => (element.getAttribute('data-layout') as AdLayout) || 'full',
        renderHTML: (attributes) => ({ 'data-layout': attributes.layout }),
      },
      width: {
        default: 40,
        parseHTML: (element) => {
          const n = Number(element.getAttribute('data-width'));
          return Number.isFinite(n) && n > 0 ? Math.max(20, Math.min(80, n)) : 40;
        },
        renderHTML: (attributes) => ({ 'data-width': attributes.width }),
      },
      ratio: {
        default: '21:9',
        parseHTML: (element) => element.getAttribute('data-ratio') || '21:9',
        renderHTML: (attributes) => ({ 'data-ratio': attributes.ratio }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-ad-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const layout = (HTMLAttributes['data-layout'] as AdLayout) || 'full';
    const width = Number(HTMLAttributes['data-width'] ?? 40);
    const ratio = String(HTMLAttributes['data-ratio'] || '21:9').replace(':', '/');
    let style: string;
    if (layout === 'left') style = `float:left;width:${width}%;margin:0 16px 16px 0;`;
    else if (layout === 'right') style = `float:right;width:${width}%;margin:0 0 16px 16px;`;
    else style = 'clear:both;width:100%;margin:16px 0;';
    style += `aspect-ratio:${ratio};`;

    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-ad-block': '1', style }),
      ['span', { 'data-ad-placeholder': '1' }, 'Publicidade'],
    ];
  },

  addCommands() {
    return {
      setAdBlock:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(AdNodeView);
  },
});

function AdNodeView({ node, updateAttributes, deleteNode, selected }: any) {
  const { slot, label, layout, width, ratio } = node.attrs as {
    slot: string;
    label: string;
    layout: AdLayout;
    width: number;
    ratio: string;
  };

  const style: React.CSSProperties =
    layout === 'left'
      ? { float: 'left', width: `${width}%`, margin: '0 16px 16px 0' }
      : layout === 'right'
        ? { float: 'right', width: `${width}%`, margin: '0 0 16px 16px' }
        : { clear: 'both', width: '100%', margin: '16px 0' };
  style.aspectRatio = String(ratio || '21:9').replace(':', ' / ');

  const nextWidth = width >= 50 ? 30 : width + 10;

  return (
    <NodeViewWrapper
      as="div"
      className={`fe-ad${selected ? ' is-selected' : ''}`}
      style={style}
      contentEditable={false}
      data-ad-block="1"
      data-slot={slot}
      data-label={label}
      data-layout={layout}
      data-width={width}
    >
      <div className="fe-ad-inner">
        <Megaphone size={16} />
        <div>
          <strong>{label || slot || 'Anúncio'}</strong>
          <span>
            {layout === 'full'
              ? 'largura total'
              : layout === 'left'
                ? `texto contorna à direita · ${width}%`
                : `texto contorna à esquerda · ${width}%`}
          </span>
        </div>
      </div>

      {selected && (
        <div className="fe-ad-bar" onMouseDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            className={layout === 'full' ? 'on' : ''}
            title="Largura total"
            onClick={() => updateAttributes({ layout: 'full' })}
          >
            <Maximize size={13} />
          </button>
          <button
            type="button"
            className={layout === 'left' ? 'on' : ''}
            title="Caixa à esquerda (texto à direita)"
            onClick={() => updateAttributes({ layout: 'left' })}
          >
            <AlignLeft size={13} />
          </button>
          <button
            type="button"
            className={layout === 'right' ? 'on' : ''}
            title="Caixa à direita (texto à esquerda)"
            onClick={() => updateAttributes({ layout: 'right' })}
          >
            <AlignRight size={13} />
          </button>
          <button
            type="button"
            title="Mudar largura"
            onClick={() => updateAttributes({ width: nextWidth })}
          >
            {width}%
          </button>
          <button type="button" title="Eliminar" onClick={() => deleteNode()}>
            <Trash2 size={13} />
          </button>
        </div>
      )}
    </NodeViewWrapper>
  );
}

export default AdBlock;
