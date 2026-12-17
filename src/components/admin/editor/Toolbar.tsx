'use client';

import { useEffect, useReducer, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Pilcrow,
  List,
  ListOrdered,
  Quote,
  Link2,
  Image as ImageIcon,
  Table as TableIcon,
  TableProperties,
  Rows3,
  Columns3,
  Minus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Sparkles,
  Megaphone,
} from 'lucide-react';

function useEditorTick(editor: Editor | null) {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    if (!editor) return;
    const update = () => tick();
    editor.on('transaction', update);
    editor.on('selectionUpdate', update);
    return () => {
      editor.off('transaction', update);
      editor.off('selectionUpdate', update);
    };
  }, [editor]);
}

function Btn({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={`fe-btn${active ? ' on' : ''}`}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
    >
      {children}
    </button>
  );
}

function uploadImage(editor: Editor) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/png,image/jpeg,image/webp,image/avif,image/gif';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    try {
      const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) throw new Error(data?.error || 'Falhou');
      editor.chain().focus().setImageBlock({ src: data.url, alt: file.name }).run();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Falha ao carregar a imagem');
    }
  };
  input.click();
}

export function Toolbar({ editor, onAIContinue }: { editor: Editor | null; onAIContinue: () => void }) {
  useEditorTick(editor);
  const [adSlots, setAdSlots] = useState<{ key: string; label: string; ratio?: string }[]>([]);
  const [adOpen, setAdOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/api/ad-slots')
      .then((r) => r.json())
      .then((data) => {
        if (alive) setAdSlots((data?.slots ?? []) as { key: string; label: string; ratio?: string }[]);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!editor) return null;
  const chain = () => editor.chain().focus();

  const setLink = () => {
    const previous = (editor.getAttributes('link').href as string | undefined) || '';
    const url = window.prompt('URL do link:', previous || 'https://');
    if (url === null) return;
    if (url === '') {
      chain().extendMarkRange('link').unsetLink().run();
      return;
    }
    chain().extendMarkRange('link').setLink({ href: url }).run();
  };

  return (
    <div className="fe-toolbar" role="toolbar" aria-label="Formatação">
      <Btn title="Desfazer" onClick={() => chain().undo().run()} disabled={!editor.can().undo()}>
        <Undo2 size={15} />
      </Btn>
      <Btn title="Refazer" onClick={() => chain().redo().run()} disabled={!editor.can().redo()}>
        <Redo2 size={15} />
      </Btn>
      <span className="fe-sep" />
      <Btn title="Negrito" active={editor.isActive('bold')} onClick={() => chain().toggleBold().run()}>
        <Bold size={15} />
      </Btn>
      <Btn title="Itálico" active={editor.isActive('italic')} onClick={() => chain().toggleItalic().run()}>
        <Italic size={15} />
      </Btn>
      <Btn title="Sublinhado" active={editor.isActive('underline')} onClick={() => chain().toggleUnderline().run()}>
        <UnderlineIcon size={15} />
      </Btn>
      <Btn title="Riscado" active={editor.isActive('strike')} onClick={() => chain().toggleStrike().run()}>
        <Strikethrough size={15} />
      </Btn>
      <Btn title="Código" active={editor.isActive('code')} onClick={() => chain().toggleCode().run()}>
        <Code size={15} />
      </Btn>
      <span className="fe-sep" />
      <Btn
        title="Título 2"
        active={editor.isActive('heading', { level: 2 })}
        onClick={() => chain().toggleHeading({ level: 2 }).run()}
      >
        <Heading2 size={15} />
      </Btn>
      <Btn
        title="Título 3"
        active={editor.isActive('heading', { level: 3 })}
        onClick={() => chain().toggleHeading({ level: 3 }).run()}
      >
        <Heading3 size={15} />
      </Btn>
      <Btn
        title="Título 4 (pergunta expansível)"
        active={editor.isActive('heading', { level: 4 })}
        onClick={() => chain().toggleHeading({ level: 4 }).run()}
      >
        <Heading4 size={15} />
      </Btn>
      <Btn
        title="Título 5 (marcador invisível do início da resposta)"
        active={editor.isActive('heading', { level: 5 })}
        onClick={() => chain().toggleHeading({ level: 5 }).run()}
      >
        <Heading5 size={15} />
      </Btn>
      <Btn title="Parágrafo" active={editor.isActive('paragraph')} onClick={() => chain().setParagraph().run()}>
        <Pilcrow size={15} />
      </Btn>
      <span className="fe-sep" />
      <Btn title="Lista" active={editor.isActive('bulletList')} onClick={() => chain().toggleBulletList().run()}>
        <List size={15} />
      </Btn>
      <Btn title="Lista numerada" active={editor.isActive('orderedList')} onClick={() => chain().toggleOrderedList().run()}>
        <ListOrdered size={15} />
      </Btn>
      <Btn title="Citação" active={editor.isActive('blockquote')} onClick={() => chain().toggleBlockquote().run()}>
        <Quote size={15} />
      </Btn>
      <span className="fe-sep" />
      <Btn title="Link" active={editor.isActive('link')} onClick={setLink}>
        <Link2 size={15} />
      </Btn>
      <Btn title="Inserir imagem" onClick={() => uploadImage(editor)}>
        <ImageIcon size={15} />
      </Btn>
      <span className="fe-sep" />
      <Btn
        title="Inserir tabela 3×3"
        onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
      >
        <TableIcon size={15} />
      </Btn>
      <Btn
        title="Adicionar linha abaixo"
        disabled={!editor.can().addRowAfter()}
        onClick={() => chain().addRowAfter().run()}
      >
        <Rows3 size={15} />
      </Btn>
      <Btn
        title="Adicionar coluna à direita"
        disabled={!editor.can().addColumnAfter()}
        onClick={() => chain().addColumnAfter().run()}
      >
        <Columns3 size={15} />
      </Btn>
      <Btn
        title="Eliminar tabela"
        disabled={!editor.can().deleteTable()}
        onClick={() => chain().deleteTable().run()}
      >
        <TableProperties size={15} />
      </Btn>
      <span className="fe-sep" />
      <div className="fe-menu-wrap">
        <Btn title="Inserir anúncio" onClick={() => setAdOpen((v) => !v)}>
          <Megaphone size={15} />
        </Btn>
        {adOpen && (
          <div className="fe-menu">
            {adSlots.length === 0 && <span className="fe-menu-empty">Sem slots configurados</span>}
            {adSlots.map((slot) => (
              <button
                key={slot.key}
                type="button"
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .setAdBlock({ slot: slot.key, label: slot.label, layout: 'full', ratio: slot.ratio || '21:9' })
                    .run();
                  setAdOpen(false);
                }}
              >
                {slot.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <Btn title="Linha horizontal" onClick={() => chain().setHorizontalRule().run()}>
        <Minus size={15} />
      </Btn>
      <span className="fe-sep" />
      <Btn title="Alinhar à esquerda" active={editor.isActive({ textAlign: 'left' })} onClick={() => chain().setTextAlign('left').run()}>
        <AlignLeft size={15} />
      </Btn>
      <Btn title="Centrar" active={editor.isActive({ textAlign: 'center' })} onClick={() => chain().setTextAlign('center').run()}>
        <AlignCenter size={15} />
      </Btn>
      <Btn title="Alinhar à direita" active={editor.isActive({ textAlign: 'right' })} onClick={() => chain().setTextAlign('right').run()}>
        <AlignRight size={15} />
      </Btn>
      <span className="fe-sep" />
      <Btn title="Continuar com IA" onClick={onAIContinue}>
        <Sparkles size={15} />
        <span className="fe-btn-label">IA</span>
      </Btn>
    </div>
  );
}
