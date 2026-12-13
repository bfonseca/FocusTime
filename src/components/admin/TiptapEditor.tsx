'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { TiptapProvider } from '@/lib/tiptap/provider';
import { extensions } from '@/lib/tiptap';
import { markupToHtml, htmlToMarkup } from '@/lib/tiptap';
import { BubbleMenuProps, FloatingMenuProps } from '@/lib/tiptap/toolbar';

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
 */
export function TiptapEditor({
  value,
  onChange,
  placeholder = 'Escreve o conteúdo...',
  readOnly = false,
  className = '',
}: TiptapEditorProps) {
  const lastEmittedRef = useRef(value ?? '');
  const [html, setHtml] = useState('');

  // Sync HTML quando value muda externamente
  useEffect(() => {
    if (value !== lastEmittedRef.current) {
      const newHtml = markupToHtml(value ?? '');
      if (newHtml !== html) {
        setHtml(newHtml);
      }
    }
  }, [value, html]);

  const handleChange = useCallback(
    (newHtml: string) => {
      const markup = htmlToMarkup(newHtml);
      lastEmittedRef.current = markup;
      onChange(markup);
    },
    [onChange]
  );

  // Toolbar callbacks
  const handleAddLink = useCallback((editor: BubbleMenuProps['editor']) => {
    if (!editor) return;
    const url = prompt('Enter URL:');
    if (url) {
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
        const response = await fetch('/api/admin/upload', {
          method: 'POST',
          body: formData,
        });
        const data = await response.json();
        if (data.url) {
          editor.chain().focus().setImageBlock({ src: data.url, alt: file.name }).run();
        }
      } catch (error) {
        console.error('Upload failed:', error);
        alert('Failed to upload image');
      }
    };
    input.click();
  }, []);

  const handleAddGrid = useCallback((editor: FloatingMenuProps['editor']) => {
    if (!editor) return;
    const columns = prompt('Number of columns (2-4):', '2');
    const cols = parseInt(columns || '2', 10);
    if (cols >= 2 && cols <= 4) {
      editor.chain().focus().setGridBlock({ columns: cols, images: [] }).run();
    }
  }, []);

  const handleAddSplit = useCallback((editor: FloatingMenuProps['editor']) => {
    if (!editor) return;
    editor.chain().focus().setSplitBlock({
      leftContent: 'Text content',
      rightContent: '',
      leftType: 'text',
      rightType: 'image',
    }).run();
  }, []);

  const handleAddAd = useCallback((editor: FloatingMenuProps['editor']) => {
    if (!editor) return;
    const adId = prompt('Ad unit ID (optional):', '');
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
      content={html || markupToHtml(value ?? '')}
      onChange={handleChange}
      editable={!readOnly}
      placeholder={placeholder}
      className={clsx('rte min-h-[320px] max-h-[560px] overflow-y-auto resize-y rounded-b-md border border-border-subtle p-3 font-body text-body-md leading-relaxed bg-transparent focus:outline-none focus:ring-1 focus:ring-[color:var(--accent)]', className)}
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