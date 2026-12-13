'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { JSONContent } from '@tiptap/core';
import { TiptapProvider } from '@/lib/tiptap/provider';
import { safeJsonToMarkup } from '@/lib/tiptap/jsonToMarkup';
import type { BubbleMenuProps, FloatingMenuProps } from '@/lib/tiptap/toolbar';

interface TiptapEditorProps {
  value: string;
  onChange: (markup: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  className?: string;
}

/**
 * Tiptap Editor — substitui RichTextEditor.tsx
 * Mantém compatibilidade com markup existente (##, ###, -, ![](url){attrs}, {{ad}}, :::grid, :::split)
 * e aceita conteúdo legado em HTML (migra para markup ao editar).
 */
export function TiptapEditor({
  value,
  onChange,
  placeholder = 'Escreve o conteúdo...',
  readOnly = false,
  className = '',
}: TiptapEditorProps) {
  // Última versão do markup que ESTE editor emitiu (para distinguir mudanças externas).
  const lastEmittedRef = useRef(value ?? '');
  const [resetToken, setResetToken] = useState(0);

  useEffect(() => {
    const next = value ?? '';
    if (next !== lastEmittedRef.current) {
      lastEmittedRef.current = next;
      setResetToken((token) => token + 1);
    }
  }, [value]);

  const handleJsonChange = useCallback(
    (json: JSONContent) => {
      const markup = safeJsonToMarkup(json);
      lastEmittedRef.current = markup;
      onChange(markup);
    },
    [onChange]
  );

  // Toolbar callbacks
  const handleAddLink = useCallback((editor: BubbleMenuProps['editor']) => {
    if (!editor) return;
    const url = window.prompt('URL do link:');
    if (!url) return;
    const previous = editor.getAttributes('link').href as string | undefined;
    if (previous) {
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    } else {
      editor.chain().focus().setLink({ href: url }).run();
    }
  }, []);

  const handleUploadImage = useCallback((editor: BubbleMenuProps['editor']) => {
    if (!editor) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;

      const formData = new FormData();
      formData.append('file', file);

      try {
        const response = await fetch('/api/admin/upload', { method: 'POST', body: formData });
        const data = await response.json();
        if (data?.url) {
          editor.chain().focus().setImageBlock({ src: data.url, alt: file.name }).run();
        }
      } catch (error) {
        console.error('Upload failed:', error);
        window.alert('Falha ao carregar a imagem');
      }
    };
    input.click();
  }, []);

  const handleAddGrid = useCallback((editor: FloatingMenuProps['editor']) => {
    if (!editor) return;
    const columns = window.prompt('Número de colunas (2-4):', '3');
    const cols = parseInt(columns || '3', 10);
    if (cols >= 2 && cols <= 4) {
      editor.chain().focus().setGridBlock({ columns: cols, images: [] }).run();
    }
  }, []);

  const handleAddSplit = useCallback((editor: FloatingMenuProps['editor']) => {
    if (!editor) return;
    editor.chain().focus().setSplitBlock({
      leftContent: 'Escreve aqui o texto que acompanha a imagem.',
      rightContent: '',
      leftType: 'text',
      rightType: 'image',
    }).run();
  }, []);

  const handleAddAd = useCallback((editor: FloatingMenuProps['editor']) => {
    if (!editor) return;
    const adId = window.prompt('ID do bloco de anúncio (opcional):', '');
    editor.chain().focus().setAdBlock({ adId: adId || undefined }).run();
  }, []);

  const handleAddCodeBlock = useCallback((editor: FloatingMenuProps['editor']) => {
    if (!editor) return;
    editor.chain().focus().toggleCodeBlock().run();
  }, []);

  const handleAddTable = useCallback((editor: FloatingMenuProps['editor']) => {
    if (!editor) return;
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  }, []);

  return (
    <TiptapProvider
      content={value ?? ''}
      resetToken={resetToken}
      onChange={handleJsonChange}
      editable={!readOnly}
      placeholder={placeholder}
      className={clsx(
        'rte min-h-[320px] max-h-[560px] overflow-y-auto resize-y rounded-b-md border border-border-subtle p-3 font-body text-body-md leading-relaxed bg-transparent focus:outline-none focus:ring-1 focus:ring-[color:var(--accent)]',
        className
      )}
      onAddLink={handleAddLink}
      onUploadImage={handleUploadImage}
      onAddGrid={handleAddGrid}
      onAddSplit={handleAddSplit}
      onAddAd={handleAddAd}
      onAddCodeBlock={handleAddCodeBlock}
      onAddTable={handleAddTable}
    />
  );
}

// Helper para clsx inline
function clsx(...classes: (string | boolean | undefined | null)[]) {
  return classes.filter(Boolean).join(' ');
}
