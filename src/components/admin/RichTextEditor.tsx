'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Heading2, Heading3, ImagePlus, List, Megaphone, Pilcrow } from 'lucide-react';
import { parseContent } from '@/components/content/ContentBody';

const AD_HTML = '<div data-ad="true" contenteditable="false" class="my-2 rounded-md border border-dashed border-[color:var(--accent)] px-3 py-2 font-label text-[11px] text-accent">📢 Anúncio</div>';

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
      case 'image':
        html.push(`<p><img src="${escapeAttr(block.src)}" alt="${escapeAttr(block.alt)}" /></p>`);
        break;
      case 'ad':
        html.push(AD_HTML);
        break;
    }
  }

  return html.join('') || '<p><br /></p>';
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
    if (tag === 'img') {
      const src = node.getAttribute('src') ?? '';
      if (src) lines.push(`![${node.getAttribute('alt') ?? ''}](${src})`);
      return;
    }
    switch (tag) {
      case 'h2':
        if (text(node)) lines.push(`## ${text(node)}`);
        return;
      case 'h3':
        if (text(node)) lines.push(`### ${text(node)}`);
        return;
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

  const insertHtml = (html: string) => {
    ref.current?.focus();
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
        insertHtml(`<p><img src="${data.url}" alt="" /></p>`);
      }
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
        {uploading && <span className="font-label text-[10px] text-muted ml-1">a enviar…</span>}
        {error && <span className="font-label text-[10px] text-accent ml-1">{error}</span>}
      </div>

      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Conteúdo"
        onInput={emit}
        onBlur={emit}
        onPaste={(event) => {
          // colar sempre como texto simples, para não arrastar estilos externos
          event.preventDefault();
          const text = event.clipboardData.getData('text/plain');
          document.execCommand('insertText', false, text);
          emit();
        }}
        className="rte min-h-[320px] max-h-[560px] overflow-y-auto resize-y rounded-b-md border border-border-subtle p-3 font-body text-body-md leading-relaxed bg-transparent focus:outline-none focus:ring-1 focus:ring-[color:var(--accent)]"
      />
    </div>
  );
}
