'use client';

import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react';
import { useState, type CSSProperties } from 'react';
import {
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ArrowUp,
  ArrowDown,
  ArrowLeftToLine,
  ArrowRightToLine,
  Square,
  SquareDashed,
} from 'lucide-react';

export interface ImageBlockOptions {
  HTMLAttributes: Record<string, any>;
}

type Align = 'left' | 'center' | 'right';
type Wrap = 'none' | 'left' | 'right';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    imageBlock: {
      setImageBlock: (attrs: {
        src: string;
        alt?: string;
        width?: number;
        align?: Align;
      }) => ReturnType;
    };
  }
}

export const ImageBlock = Node.create<ImageBlockOptions>({
  name: 'imageBlock',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (element) =>
          element.querySelector('img')?.getAttribute('src') || element.getAttribute('src') || null,
        renderHTML: (attributes) => ({ src: attributes.src }),
      },
      alt: {
        default: '',
        parseHTML: (element) =>
          element.querySelector('img')?.getAttribute('alt') ?? element.getAttribute('alt') ?? '',
        renderHTML: (attributes) => ({ alt: attributes.alt }),
      },
      width: {
        default: 100,
        parseHTML: (element) => {
          const raw = element.getAttribute('data-width');
          if (raw) {
            const n = parseInt(raw, 10);
            if (Number.isFinite(n)) return Math.max(10, Math.min(100, n));
          }
          const styleWidth = (element.getAttribute('style') || '').match(/width:\s*(\d+)%/);
          if (styleWidth) return parseInt(styleWidth[1], 10);
          return 100;
        },
        renderHTML: (attributes) => ({ 'data-width': attributes.width }),
      },
      align: {
        default: 'center' as Align,
        parseHTML: (element) => (element.getAttribute('data-align') as Align) || 'center',
        renderHTML: (attributes) => ({ 'data-align': attributes.align }),
      },
      wrap: {
        default: 'none' as Wrap,
        parseHTML: (element) => {
          const raw = element.getAttribute('data-wrap') as Wrap | null;
          if (raw === 'left' || raw === 'right' || raw === 'none') return raw;
          const style = element.getAttribute('style') || '';
          if (/float:\s*left/i.test(style)) return 'left';
          if (/float:\s*right/i.test(style)) return 'right';
          return 'none';
        },
        renderHTML: (attributes) => ({ 'data-wrap': attributes.wrap }),
      },
      margin: {
        default: 8,
        parseHTML: (element) => {
          const raw = element.getAttribute('data-margin');
          if (raw) {
            const n = parseInt(raw, 10);
            if (Number.isFinite(n)) return Math.max(0, Math.min(64, n));
          }
          return 8;
        },
        renderHTML: (attributes) => ({ 'data-margin': attributes.margin }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'figure[data-type="image-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const src = HTMLAttributes.src as string;
    const alt = (HTMLAttributes.alt as string) ?? '';
    const width = Number(HTMLAttributes['data-width'] ?? 100);
    const align = (HTMLAttributes['data-align'] as Align) ?? 'center';
    const wrap = (HTMLAttributes['data-wrap'] as Wrap) ?? 'none';
    const margin = Number(HTMLAttributes['data-margin'] ?? 8);

    let style = `width:${width}%;`;
    if (wrap === 'left') {
      style += `float:left;margin:0 ${margin}px ${margin}px 0;`;
    } else if (wrap === 'right') {
      style += `float:right;margin:0 0 ${margin}px ${margin}px;`;
    } else {
      style += 'clear:both;';
      if (align === 'left') style += `margin:${margin}px auto ${margin}px 0;`;
      else if (align === 'right') style += `margin:${margin}px 0 ${margin}px auto;`;
      else style += `margin:${margin}px auto;`;
    }

    return [
      'figure',
      mergeAttributes(this.options.HTMLAttributes, {
        'data-type': 'image-block',
        'data-width': width,
        'data-align': align,
        'data-wrap': wrap,
        'data-margin': margin,
        style,
      }),
      ['img', { src, alt, style: 'width:100%;height:auto;display:block;' }],
    ];
  },

  addCommands() {
    return {
      setImageBlock:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },
});

function ImageNodeView({ node, updateAttributes, deleteNode, selected, editor, getPos }: any) {
  const { src, alt, width, align, wrap, margin } = node.attrs as {
    src: string;
    alt?: string;
    width: number;
    align: Align;
    wrap: Wrap;
    margin: number;
  };
  const [hover, setHover] = useState(false);

  const style: CSSProperties = { width: `${width}%` };
  if (wrap === 'left') {
    style.float = 'left';
    style.margin = `0 ${margin}px ${margin}px 0`;
  } else if (wrap === 'right') {
    style.float = 'right';
    style.margin = `0 0 ${margin}px ${margin}px`;
  } else {
    style.clear = 'both';
    if (align === 'left') style.margin = `${margin}px auto ${margin}px 0`;
    else if (align === 'right') style.margin = `${margin}px 0 ${margin}px auto`;
    else style.margin = `${margin}px auto`;
  }

  const move = (direction: 'up' | 'down') => {
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    if (typeof pos !== 'number' || !editor) return;
    const doc = editor.state.doc;
    const nodeNow = doc.nodeAt(pos);
    if (!nodeNow) return;
    const $p = doc.resolve(pos);
    const index = $p.index();
    const size = nodeNow.nodeSize;
    let targetStart: number;
    if (direction === 'up') {
      if (index <= 0) return;
      targetStart = pos - doc.child(index - 1).nodeSize;
    } else {
      if (index >= doc.childCount - 1) return;
      targetStart = pos + size + doc.child(index + 1).nodeSize;
    }
    const tr = editor.state.tr.delete(pos, pos + size);
    tr.insert(tr.mapping.map(targetStart), nodeNow);
    editor.view.dispatch(tr.scrollIntoView());

    // Remover parágrafo vazio final que fica após a imagem no fim do documento.
    const cleaned = editor.state.doc;
    const last = cleaned.lastChild;
    if (last && last.type.name === 'paragraph' && last.content.size === 0) {
      const prev = cleaned.child(cleaned.childCount - 2);
      if (prev && prev.type.name === 'imageBlock') {
        editor.view.dispatch(
          editor.state.tr.delete(cleaned.content.size - last.nodeSize, cleaned.content.size),
        );
      }
    }
  };

  const startResize = (direction: 'w' | 'e') => (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const figure = (event.currentTarget as HTMLElement).closest('figure') as HTMLElement | null;
    const parentWidth = figure?.parentElement?.getBoundingClientRect().width || 600;
    const startX = event.clientX;
    const startPct = figure ? (figure.getBoundingClientRect().width / parentWidth) * 100 : width;

    const onMove = (ev: MouseEvent) => {
      let delta = ((ev.clientX - startX) / parentWidth) * 100;
      if (direction === 'w') delta = -delta;
      const next = Math.max(10, Math.min(100, Math.round(startPct + delta)));
      updateAttributes({ width: next });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = direction === 'w' ? 'nesw-resize' : 'nwse-resize';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const active = selected || hover;

  return (
    <NodeViewWrapper
      as="figure"
      className={`fe-image align-${align} wrap-${wrap}${selected ? ' is-selected' : ''}`}
      style={style}
      contentEditable={false}
      data-type="image-block"
      data-width={width}
      data-align={align}
      data-wrap={wrap}
      data-margin={margin}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt ?? ''} draggable />

      {active && (
        <>
          <button
            type="button"
            className="fe-handle fe-handle-w"
            aria-label="Redimensionar"
            onMouseDown={startResize('w')}
          />
          <button
            type="button"
            className="fe-handle fe-handle-e"
            aria-label="Redimensionar"
            onMouseDown={startResize('e')}
          />
          <div className="fe-image-bar" onMouseDown={(e) => e.stopPropagation()}>
            <button type="button" title="Mover para cima" onClick={() => move('up')}>
              <ArrowUp size={14} />
            </button>
            <button type="button" title="Mover para baixo" onClick={() => move('down')}>
              <ArrowDown size={14} />
            </button>
            {wrap === 'none' && (
              <>
                <button
                  type="button"
                  className={align === 'left' ? 'on' : ''}
                  title="Esquerda"
                  onClick={() => updateAttributes({ align: 'left' })}
                >
                  <AlignLeft size={14} />
                </button>
                <button
                  type="button"
                  className={align === 'center' ? 'on' : ''}
                  title="Centro"
                  onClick={() => updateAttributes({ align: 'center' })}
                >
                  <AlignCenter size={14} />
                </button>
                <button
                  type="button"
                  className={align === 'right' ? 'on' : ''}
                  title="Direita"
                  onClick={() => updateAttributes({ align: 'right' })}
                >
                  <AlignRight size={14} />
                </button>
              </>
            )}
            <button
              type="button"
              className={wrap === 'left' ? 'on' : ''}
              title="Imagem à esquerda (texto contorna à direita)"
              onClick={() => updateAttributes({ wrap: wrap === 'left' ? 'none' : 'left' })}
            >
              <ArrowLeftToLine size={14} />
            </button>
            <button
              type="button"
              className={wrap === 'none' ? 'on' : ''}
              title="Sem contorno (imagem em bloco)"
              onClick={() => updateAttributes({ wrap: 'none' })}
            >
              <Square size={14} />
            </button>
            <button
              type="button"
              className={wrap === 'right' ? 'on' : ''}
              title="Imagem à direita (texto contorna à esquerda)"
              onClick={() => updateAttributes({ wrap: wrap === 'right' ? 'none' : 'right' })}
            >
              <ArrowRightToLine size={14} />
            </button>
            <button
              type="button"
              className={margin > 0 ? 'on' : ''}
              title={margin > 0 ? 'Margem 8px ativa' : 'Sem margem'}
              onClick={() => updateAttributes({ margin: margin > 0 ? 0 : 8 })}
            >
              <SquareDashed size={14} />
            </button>
            <button type="button" title="Eliminar" onClick={() => deleteNode()}>
              <Trash2 size={14} />
            </button>
          </div>
        </>
      )}
    </NodeViewWrapper>
  );
}

export default ImageBlock;
