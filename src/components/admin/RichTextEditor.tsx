'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Heading2, Heading3, ImagePlus, List, Megaphone, Pilcrow } from 'lucide-react';
import { parseContent, type Block } from '@/components/content/ContentBody';

const AD_HTML = '<div data-ad="true" contenteditable="false" class="my-2 rounded-md border border-dashed border-[color:var(--accent)] px-3 py-2 font-label text-[11px] text-accent">📢 Anúncio</div>';

/** HTML de pré-visualização dos blocos compostos (usado no editor, não no site). */
function gridPreview(columns: number, images: { src: string; alt: string }[]) {
  return `<div class="block-card-title">▦ Grelha de ${images.length} imagens · clique para editar</div>
  <div style="display:grid;grid-template-columns:repeat(${columns},minmax(0,1fr));gap:8px">
    ${images
      .map(
        (image) =>
          `<img src="${escapeAttr(image.src)}" alt="${escapeAttr(
            image.alt
          )}" style="width:100%;height:112px;object-fit:cover;border-radius:10px;border:1px solid var(--border-subtle)" />`
      )
      .join('')}
  </div>`;
}

function splitPreview(text: string, imageUrl: string, side: 'left' | 'right') {
  const textCol = `<div style="display:flex;flex-direction:column;gap:6px">${text
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((paragraph) => `<p style="margin:0">${escapeHtml(paragraph)}</p>`)
    .join('')}</div>`;
  const imgCol = imageUrl
    ? `<img src="${escapeAttr(imageUrl)}" alt="" style="width:100%;border-radius:10px;border:1px solid var(--border-subtle)" />`
    : `<div style="border:1px dashed var(--border-subtle);border-radius:10px;padding:24px;text-align:center;opacity:.6">sem imagem</div>`;
  return `<div class="block-card-title">▥ Texto + imagem · clique para editar</div>
  <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start">
    ${side === 'left' ? textCol + imgCol : imgCol + textCol}
  </div>`;
}

/** Converte o markup do site em HTML para o editor. */
export function markupToHtml(markup: string): string {
  const blocks = parseContent(markup ?? '');
  const html: string[] = [];

  for (const block of blocks) {
    switch (block.kind) {
      case 'h2':
        html.push(`<h2>${boldify(escapeHtml(block.text))}</h2>`);
        break;
      case 'h3':
        html.push(`<h3>${boldify(escapeHtml(block.text))}</h3>`);
        break;
      case 'p':
        html.push(`<p>${boldify(escapeHtml(block.text))}</p>`);
        break;
      case 'ul':
        html.push(`<ul>${block.items.map((item) => `<li>${boldify(escapeHtml(item))}</li>`).join('')}</ul>`);
        break;
      case 'image': {
        const attrs = block.attrs ?? {};
        const style = [
          attrs.width ? `width:${attrs.width}%` : '',
          attrs.wrap && (attrs.align === 'left' || attrs.align === 'right')
            ? `float:${attrs.align}`
            : '',
        ]
          .filter(Boolean)
          .join(';');
        html.push(
          `<p><img src="${escapeAttr(block.src)}" alt="${escapeAttr(block.alt)}" data-align="${
            attrs.align ?? 'center'
          }" data-width="${attrs.width ?? ''}" data-wrap="${attrs.wrap ? '1' : '0'}"${
            style ? ` style="${style}"` : ''
          } /></p>`
        );
        break;
      }
      case 'grid':
        html.push(
          `<div data-block="grid" data-raw="${encodeURIComponent(
            blocksToRaw([block])
          )}" contenteditable="false" class="block-card">${gridPreview(block.columns, block.images)}</div>`
        );
        break;
      case 'split':
        html.push(
          `<div data-block="split" data-raw="${encodeURIComponent(
            blocksToRaw([block])
          )}" contenteditable="false" class="block-card">${splitPreview(
            block.left
              .filter((child) => child.kind === 'p' || child.kind === 'h2' || child.kind === 'h3')
              .map((child) => (child.kind === 'p' ? child.text : child.text))
              .join('\n\n'),
            block.right.find((child) => child.kind === 'image')?.src ??
              block.left.find((child) => child.kind === 'image')?.src ??
              '',
            block.left.some((child) => child.kind === 'image') ? 'left' : 'right'
          )}</div>`
        );
        break;
      case 'ad':
        html.push(AD_HTML);
        break;
    }
  }

  return html.join('') || '<p><br /></p>';
}

/** Reconstrói o markup original de um bloco composto (para o placeholder guardar o texto). */
function blocksToRaw(blocks: Block[]): string {
  return blocks
    .map((block) => {
      switch (block.kind) {
        case 'h2':
          return `## ${block.text}`;
        case 'h3':
          return `### ${block.text}`;
        case 'p':
          return block.text;
        case 'ul':
          return block.items.map((item) => `- ${item}`).join('\n');
        case 'image':
          return `![${block.alt}](${block.src})`;
        case 'ad':
          return '{{ad}}';
        case 'grid':
          return `:::grid ${block.columns}\n${block.images
            .map((image) => `![${image.alt}](${image.src})`)
            .join('\n')}\n:::`;
        case 'split':
          return `:::split\n${blocksToRaw(block.left)}\n---\n${blocksToRaw(block.right)}\n:::`;
      }
    })
    .join('\n\n');
}

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** **texto** → <strong>texto</strong> */
function boldify(escaped: string) {
  return escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

/** Texto do nó com <strong>/<b> convertidos de volta para **texto**. */
function inlineMarkup(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
  if (!(node instanceof HTMLElement)) return '';
  const inner = Array.from(node.childNodes).map(inlineMarkup).join('');
  const tag = node.tagName.toLowerCase();
  if (tag === 'br') return ' ';
  if (tag === 'strong' || tag === 'b') {
    const trimmed = inner.trim();
    return trimmed ? `**${trimmed}**` : '';
  }
  return inner;
}

function escapeAttr(value: string) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

/** Serializa o DOM do editor de volta para o markup guardado. */
export function htmlToMarkup(root: HTMLElement): string {
  const lines: string[] = [];

  const text = (node: Node) => inlineMarkup(node).replace(/\s+/g, ' ').trim();

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = text(node);
      if (value) lines.push(value);
      return;
    }
    if (!(node instanceof HTMLElement)) return;

    const tag = node.tagName.toLowerCase();

    if (node.hasAttribute('data-ad')) {
      lines.push('{{ad}}');
      return;
    }
    if (node.hasAttribute('data-block')) {
      const raw = node.getAttribute('data-raw') ?? '';
      if (raw) lines.push(decodeURIComponent(raw));
      return;
    }
    if (tag === 'img') {
      const src = node.getAttribute('src') ?? '';
      if (!src) return;
      const align = node.getAttribute('data-align') ?? 'center';
      const width = node.getAttribute('data-width') ?? '';
      const wrap = node.getAttribute('data-wrap') === '1';
      const attrs = [
        align !== 'full' ? `align=${align}` : 'align=full',
        width ? `width=${width}` : '',
        wrap ? 'wrap=1' : '',
      ]
        .filter(Boolean)
        .join(' ');
      lines.push(`![${node.getAttribute('alt') ?? ''}](${src}){${attrs}}`);
      return;
    }
    switch (tag) {
      case 'h2':
      case 'h3': {
        if (node.querySelector('img, ul, ol, [data-block], [data-ad]')) {
          Array.from(node.childNodes).forEach(walk);
          return;
        }
        const prefix = tag === 'h2' ? '## ' : '### ';
        if (text(node)) lines.push(`${prefix}${text(node)}`);
        return;
      }
      case 'ul':
      case 'ol': {
        const items = Array.from(node.querySelectorAll(':scope > li'))
          .map((li) => text(li))
          .filter(Boolean);
        if (items.length > 0) lines.push(items.map((item) => `- ${item}`).join('\n'));
        return;
      }
      case 'p':
      case 'div': {
        if (node.querySelector('img, ul, ol, h2, h3, [data-ad]')) {
          Array.from(node.childNodes).forEach(walk);
          return;
        }
        if (text(node)) lines.push(text(node));
        return;
      }
      case 'br':
        return;
      default:
        if (text(node)) lines.push(text(node));
    }
  };

  Array.from(root.childNodes).forEach((child) => {
    walk(child);
  });

  return lines
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface RichTextEditorProps {
  value: string;
  onChange: (markup: string) => void;
}

/** Editor visual simples: o conteúdo é guardado no markup do site (##, ###, listas, imagens, {{ad}}). */
export function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const lastEmitted = useRef<string>(value ?? '');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickedImg, setPickedImg] = useState<HTMLImageElement | null>(null);
  const [blockEdit, setBlockEdit] = useState<{
    node: HTMLElement;
    kind: 'grid' | 'split';
    columns: number;
    images: { src: string; alt: string }[];
    text: string;
    imageUrl: string;
    side: 'left' | 'right';
  } | null>(null);
  const [imgAttrs, setImgAttrs] = useState<{ align: string; width: number; wrap: boolean }>({
    align: 'center',
    width: 100,
    wrap: false,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement === el) return;
    if ((value ?? '') === lastEmitted.current && el.innerHTML) return;
    el.innerHTML = markupToHtml(value ?? '');
    lastEmitted.current = value ?? '';
  }, [value]);

  const emit = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const markup = htmlToMarkup(el);
    lastEmitted.current = markup;
    onChange(markup);
  }, [onChange]);

  const exec = (command: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    emit();
  };

  const readImgAttrs = (el: HTMLImageElement) => ({
    align: el.dataset.align ?? 'center',
    width: Number(el.dataset.width || 100),
    wrap: el.dataset.wrap === '1',
  });

  const applyImgAttrs = (el: HTMLImageElement, attrs: { align: string; width: number; wrap: boolean }) => {
    el.dataset.align = attrs.align;
    el.dataset.width = String(attrs.width);
    el.dataset.wrap = attrs.wrap ? '1' : '0';

    el.style.width = attrs.width < 100 ? `${attrs.width}%` : '';
    const floating = attrs.wrap && (attrs.align === 'left' || attrs.align === 'right');
    el.style.float = floating ? attrs.align : '';
    el.style.marginLeft = attrs.align === 'right' ? 'auto' : attrs.align === 'center' ? 'auto' : '0';
    el.style.marginRight = attrs.align === 'left' ? 'auto' : attrs.align === 'center' ? 'auto' : '0';
    el.style.display = floating ? 'inline' : 'block';
  };

  /** Garante que o caret está num parágrafo (evita blocos inseridos dentro de títulos/listas). */
  const ensureParagraphCaret = () => {
    const root = ref.current;
    if (!root) return;
    const selection = window.getSelection();
    const anchor = selection?.anchorNode;
    const element =
      anchor?.nodeType === Node.TEXT_NODE ? anchor.parentElement : (anchor as HTMLElement | null);
    if (!element || !root.contains(element)) return;
    const block = element.closest('h2, h3, li');
    if (!block || !root.contains(block)) return;

    const paragraph = document.createElement('p');
    paragraph.innerHTML = '<br />';
    block.after(paragraph);
    const range = document.createRange();
    range.setStart(paragraph, 0);
    range.collapse(true);
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  const insertHtml = (html: string) => {
    ref.current?.focus();
    ensureParagraphCaret();
    document.execCommand('insertHTML', false, html);
    emit();
  };

  const uploadAndInsert = async (files: FileList) => {
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.append('file', file);
        const res = await fetch('/api/admin/upload', { method: 'POST', body });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.url) throw new Error(data.error ?? 'Falhou o envio');
        insertHtml(`<p><img src="${data.url}" alt="" data-align="center" data-width="100" data-wrap="0" /></p>`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falhou o envio');
    } finally {
      setUploading(false);
    }
  };

  const uploadBlock = async (files: FileList, kind: 'grid' | 'split') => {
    setUploading(true);
    setError(null);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.append('file', file);
        const res = await fetch('/api/admin/upload', { method: 'POST', body });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.url) throw new Error(data.error ?? 'Falhou o envio');
        urls.push(data.url);
      }
      if (urls.length === 0) return;

      const raw =
        kind === 'grid'
          ? `:::grid ${Math.min(3, urls.length)}\n${urls.map((url) => `![](url)`.replace('url', url)).join('\n')}\n:::`
          : `:::split\nEscreve aqui o texto que acompanha a imagem.\n---\n![](${urls[0]})\n:::`;

      insertHtml(
        `<div data-block="${kind}" data-raw="${encodeURIComponent(raw)}" contenteditable="false" class="my-2 rounded-md border border-dashed border-[color:var(--border-subtle)] px-3 py-2 font-label text-[11px] text-muted">${
          kind === 'grid' ? `🖼 Grelha de ${urls.length} imagens` : '▥ Texto + imagem'
        }</div><p><br /></p>`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falhou o envio');
    } finally {
      setUploading(false);
    }
  };

  const applyBlock = (next: NonNullable<typeof blockEdit>) => {
    const raw =
      next.kind === 'grid'
        ? `:::grid ${next.columns}\n${next.images
            .map((image) => `![${image.alt}](${image.src})`)
            .join('\n')}\n:::`
        : next.side === 'left'
          ? `:::split\n![ ](${next.imageUrl})\n---\n${next.text}\n:::`.replace('![ ]', '![]')
          : `:::split\n${next.text}\n---\n![](${next.imageUrl})\n:::`;

    next.node.setAttribute('data-raw', encodeURIComponent(raw));
    next.node.innerHTML =
      next.kind === 'grid'
        ? gridPreview(next.columns, next.images)
        : splitPreview(next.text, next.imageUrl, next.side);

    setBlockEdit(null);
    emit();
  };

  const uploadBlockImages = async (files: FileList) => {
    if (!blockEdit) return;
    setUploading(true);
    setError(null);
    try {
      const added: { src: string; alt: string }[] = [];
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.append('file', file);
        const res = await fetch('/api/admin/upload', { method: 'POST', body });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.url) throw new Error(data.error ?? 'Falhou o envio');
        added.push({ src: data.url, alt: '' });
      }
      setBlockEdit((prev) =>
        prev ? { ...prev, images: [...prev.images, ...added] } : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falhou o envio');
    } finally {
      setUploading(false);
    }
  };

  const uploadSplitImage = async (file: File) => {
    if (!blockEdit) return;
    setUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error ?? 'Falhou o envio');
      setBlockEdit((prev) => (prev ? { ...prev, imageUrl: data.url } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falhou o envio');
    } finally {
      setUploading(false);
    }
  };

  const tools = [
    { icon: Heading2, label: 'Título', run: () => exec('formatBlock', '<h2>') },
    { icon: Heading3, label: 'Subtítulo', run: () => exec('formatBlock', '<h3>') },
    { icon: Pilcrow, label: 'Parágrafo', run: () => exec('formatBlock', '<p>') },
    { icon: List, label: 'Lista', run: () => exec('insertUnorderedList') },
  ];

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1 rounded-t-md border border-b-0 border-border-subtle px-1.5 py-1">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.label}
              type="button"
              title={tool.label}
              aria-label={tool.label}
              onClick={tool.run}
              className="w-7 h-7 rounded-sm inline-flex items-center justify-center text-muted hover:bg-[color:var(--bg-card-subtle)]"
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          );
        })}
        <span className="w-px h-4 bg-[color:var(--border-subtle)] mx-1" aria-hidden="true" />
        <button
          type="button"
          title="Inserir imagem"
          aria-label="Inserir imagem"
          onClick={() => document.getElementById('rte-image-input')?.click()}
          className="w-7 h-7 rounded-sm inline-flex items-center justify-center text-muted hover:bg-[color:var(--bg-card-subtle)]"
        >
          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <input
          id="rte-image-input"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
          multiple
          className="hidden"
          onChange={(event) => {
            if (event.target.files?.length) void uploadAndInsert(event.target.files);
            event.target.value = '';
          }}
        />
        <button
          type="button"
          title="Inserir bloco de publicidade"
          aria-label="Inserir bloco de publicidade"
          onClick={() => insertHtml(AD_HTML)}
          className="h-7 px-2 rounded-sm inline-flex items-center gap-1 font-label text-[10px] text-muted hover:bg-[color:var(--bg-card-subtle)]"
        >
          <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
          anúncio
        </button>
        <button
          type="button"
          title="Grelha de imagens"
          aria-label="Inserir grelha de imagens"
          onClick={() => document.getElementById('rte-grid-input')?.click()}
          className="h-7 px-2 rounded-sm inline-flex items-center gap-1 font-label text-[10px] text-muted hover:bg-[color:var(--bg-card-subtle)]"
        >
          ▦ grelha
        </button>
        <input
          id="rte-grid-input"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
          multiple
          className="hidden"
          onChange={(event) => {
            if (event.target.files?.length) void uploadBlock(event.target.files, 'grid');
            event.target.value = '';
          }}
        />
        <button
          type="button"
          title="Bloco de texto com imagem"
          aria-label="Inserir bloco de texto com imagem"
          onClick={() => document.getElementById('rte-split-input')?.click()}
          className="h-7 px-2 rounded-sm inline-flex items-center gap-1 font-label text-[10px] text-muted hover:bg-[color:var(--bg-card-subtle)]"
        >
          ▥ texto+imagem
        </button>
        <input
          id="rte-split-input"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
          className="hidden"
          onChange={(event) => {
            if (event.target.files?.length) void uploadBlock(event.target.files, 'split');
            event.target.value = '';
          }}
        />
        {uploading && <span className="font-label text-[10px] text-muted ml-1">a enviar…</span>}
        {error && <span className="font-label text-[10px] text-accent ml-1">{error}</span>}
      </div>

      {pickedImg && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-border-subtle px-2 py-1.5">
          <span className="font-label text-[10px] text-muted">Imagem</span>
          <label className="flex items-center gap-1 font-label text-[10px] text-muted">
            largura
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={imgAttrs.width}
              onChange={(event) => {
                const attrs = { ...imgAttrs, width: Number(event.target.value) };
                setImgAttrs(attrs);
                applyImgAttrs(pickedImg, attrs);
                emit();
              }}
              className="w-24"
            />
            <span className="font-metric">{imgAttrs.width}%</span>
          </label>
          <div className="flex items-center gap-1">
            {(['left', 'center', 'right', 'full'] as const).map((align) => (
              <button
                key={align}
                type="button"
                onClick={() => {
                  const attrs = { ...imgAttrs, align };
                  setImgAttrs(attrs);
                  applyImgAttrs(pickedImg, attrs);
                  emit();
                }}
                className={`px-2 py-0.5 rounded-sm font-label text-[10px] ${
                  imgAttrs.align === align ? 'btn-accent' : 'pill-track'
                }`}
              >
                {align === 'left' ? 'esq.' : align === 'center' ? 'centro' : align === 'right' ? 'dir.' : 'cheio'}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1 font-label text-[10px] text-muted">
            <input
              type="checkbox"
              checked={imgAttrs.wrap}
              onChange={(event) => {
                const attrs = { ...imgAttrs, wrap: event.target.checked };
                setImgAttrs(attrs);
                applyImgAttrs(pickedImg, attrs);
                emit();
              }}
            />
            texto ao lado
          </label>
        </div>
      )}

      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Conteúdo"
        onInput={emit}
        onBlur={emit}
        onMouseDown={(event) => {
          const target = event.target as HTMLElement;
          if (target.tagName === 'IMG') {
            // impede a seleção do bloco inteiro quando se clica na imagem
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onClick={(event) => {
          const target = event.target as HTMLElement;
          const blockNode = target.closest('[data-block]') as HTMLElement | null;
          if (blockNode) {
            const kind = (blockNode.getAttribute('data-block') ?? 'grid') as 'grid' | 'split';
            const raw = decodeURIComponent(blockNode.getAttribute('data-raw') ?? '');
            const parsed = parseContent(raw);
            const first = parsed[0];
            if (kind === 'grid' && first?.kind === 'grid') {
              setBlockEdit({
                node: blockNode,
                kind,
                columns: first.columns,
                images: first.images,
                text: '',
                imageUrl: '',
                side: 'right',
              });
            } else if (kind === 'split' && first?.kind === 'split') {
              const imageInLeft = first.left.some((child) => child.kind === 'image');
              setBlockEdit({
                node: blockNode,
                kind,
                columns: 3,
                images: [],
                text: first.left
                  .filter((child) => child.kind === 'p' || child.kind === 'h2' || child.kind === 'h3')
                  .map((child) => (child.kind === 'p' ? child.text : child.text))
                  .join('\n\n'),
                imageUrl:
                  first.right.find((child) => child.kind === 'image')?.src ??
                  first.left.find((child) => child.kind === 'image')?.src ??
                  '',
                side: imageInLeft ? 'left' : 'right',
              });
            }
            return;
          }
          if (target.tagName === 'IMG') {
            const el = target as HTMLImageElement;
            ref.current?.querySelectorAll('img[data-selected="1"]').forEach((img) => {
              (img as HTMLElement).removeAttribute('data-selected');
            });
            el.setAttribute('data-selected', '1');
            setPickedImg(el);
            setImgAttrs(readImgAttrs(el));
          } else if (pickedImg) {
            pickedImg.removeAttribute('data-selected');
            setPickedImg(null);
          }
        }}
        onPaste={(event) => {
          // colar sempre como texto simples, para não arrastar estilos externos
          event.preventDefault();
          const text = event.clipboardData.getData('text/plain');
          document.execCommand('insertText', false, text);
          emit();
        }}
        className="rte min-h-[320px] max-h-[560px] overflow-y-auto resize-y rounded-b-md border border-border-subtle p-3 font-body text-body-md leading-relaxed bg-transparent focus:outline-none focus:ring-1 focus:ring-[color:var(--accent)]"
      />

      {blockEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="surface-card rounded-lg p-4 w-full max-w-lg flex flex-col gap-3 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-headline-md">
                {blockEdit.kind === 'grid' ? 'Grelha de imagens' : 'Bloco de texto + imagem'}
              </h3>
              <button type="button" onClick={() => setBlockEdit(null)} aria-label="Fechar" className="text-muted">
                ×
              </button>
            </div>

            {blockEdit.kind === 'grid' ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="font-label text-[11px] text-muted">Colunas</span>
                  {[2, 3, 4].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setBlockEdit((prev) => (prev ? { ...prev, columns: count } : prev))}
                      className={`px-2.5 py-1 rounded-full font-label text-[11px] ${
                        blockEdit.columns === count ? 'btn-accent' : 'pill-track'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                  <label className="pill-track rounded-full px-3 py-1 font-label text-[11px] cursor-pointer ml-auto">
                    {uploading ? 'a enviar…' : '+ imagens'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                      multiple
                      className="hidden"
                      onChange={(event) => {
                        if (event.target.files?.length) void uploadBlockImages(event.target.files);
                        event.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {blockEdit.images.map((image, index) => (
                    <div key={`${image.src}-${index}`} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image.src} alt="" className="w-full h-20 object-cover rounded-md border border-border-subtle" />
                      <button
                        type="button"
                        aria-label="Remover imagem"
                        onClick={() =>
                          setBlockEdit((prev) =>
                            prev ? { ...prev, images: prev.images.filter((_, i) => i !== index) } : prev
                          )
                        }
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black/70 text-white text-[11px] leading-none"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {blockEdit.images.length === 0 && (
                    <p className="font-body text-body-sm text-muted col-span-3">Sem imagens: adiciona pelo menos uma.</p>
                  )}
                </div>
              </>
            ) : (
              <>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-muted">Texto</span>
                  <textarea
                    rows={6}
                    value={blockEdit.text}
                    onChange={(event) => setBlockEdit((prev) => (prev ? { ...prev, text: event.target.value } : prev))}
                    className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
                  />
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-label text-[11px] text-muted">Imagem</span>
                  <label className="pill-track rounded-full px-3 py-1 font-label text-[11px] cursor-pointer">
                    {uploading ? 'a enviar…' : 'Carregar'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void uploadSplitImage(file);
                        event.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setBlockEdit((prev) =>
                        prev ? { ...prev, side: prev.side === 'left' ? 'right' : 'left' } : prev
                      )
                    }
                    className="pill-track rounded-full px-3 py-1 font-label text-[11px]"
                  >
                    Imagem à {blockEdit.side === 'left' ? 'esquerda' : 'direita'}
                  </button>
                </div>
                {blockEdit.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={blockEdit.imageUrl} alt="" className="w-full max-h-40 object-cover rounded-md border border-border-subtle" />
                )}
              </>
            )}

            {error && <p className="font-label text-[10px] text-accent">{error}</p>}

            <div className="flex items-center gap-2 justify-end">
              <button type="button" onClick={() => setBlockEdit(null)} className="font-label text-[11px] text-muted px-3">
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => applyBlock(blockEdit)}
                className="btn-accent rounded-full px-4 py-1.5 font-label text-[11px]"
              >
                Guardar bloco
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
