'use client';

import { useEffect, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import type { JSONContent } from '@tiptap/core';
import { extensions } from './index';
import { normalizeEditorContent } from './markupToJson';
import { BubbleMenu } from '@/lib/tiptap/toolbar/BubbleMenu';
import { FloatingMenu } from '@/lib/tiptap/toolbar/FloatingMenu';

interface TiptapProviderProps {
  /** Markup do site, HTML legado, ou JSON do Tiptap */
  content: string | JSONContent;
  /** Recebe o JSON atual do documento a cada alteração */
  onChange: (json: JSONContent) => void;
  /** Muda quando o conteúdo externo (outro registo) deve substituir o atual */
  resetToken?: number | string;
  editable?: boolean;
  placeholder?: string;
  className?: string;
  // Toolbar callbacks
  onAddLink?: (editor: any) => void;
  onUploadImage?: (editor: any) => void;
  onAddGrid?: (editor: any) => void;
  onAddSplit?: (editor: any) => void;
  onAddAd?: (editor: any) => void;
  onAddCodeBlock?: (editor: any) => void;
  onAddTable?: (editor: any) => void;
}

function toEditorContent(content: string | JSONContent): JSONContent | string {
  return typeof content === 'string' ? normalizeEditorContent(content) : content;
}

export function TiptapProvider({
  content,
  onChange,
  resetToken,
  editable = true,
  placeholder = 'Escreve o conteúdo...',
  className = '',
  onAddLink,
  onUploadImage,
  onAddGrid,
  onAddSplit,
  onAddAd,
  onAddCodeBlock,
  onAddTable,
}: TiptapProviderProps) {
  // Callback sempre atualizado sem recriar o editor.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    extensions,
    content: toEditorContent(content),
    editable,
    editorProps: {
      attributes: {
        class: `prose prose-sm sm:prose lg:prose-xl max-w-none focus:outline-none min-h-[280px] ${className}`,
        'aria-label': placeholder,
      },
    },
    onUpdate: ({ editor }) => {
      onChangeRef.current(editor.getJSON());
    },
  });

  // Editable reativo.
  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  // Conteúdo externo mudou (ex.: trocar de artigo) → substituir sem emitir onChange.
  const lastToken = useRef(resetToken);
  useEffect(() => {
    if (!editor) return;
    if (resetToken === lastToken.current) return;
    lastToken.current = resetToken;
    editor.commands.setContent(toEditorContent(content), { emitUpdate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken, editor]);

  return (
    <div className="tiptap-editor">
      <EditorContent editor={editor} />
      {editor && (
        <>
          <BubbleMenu editor={editor} onAddLink={onAddLink} onUploadImage={onUploadImage} />
          <FloatingMenu
            editor={editor}
            onAddGrid={onAddGrid}
            onAddSplit={onAddSplit}
            onAddAd={onAddAd}
            onAddCodeBlock={onAddCodeBlock}
            onAddTable={onAddTable}
          />
        </>
      )}
    </div>
  );
}

export { EditorContent } from '@tiptap/react';
