'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { TiptapProvider } from '@/lib/tiptap/provider';
import { extensions } from '@/lib/tiptap';
import { markupToHtml, htmlToMarkup } from '@/lib/tiptap';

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

  return (
    <TiptapProvider
      content={html || markupToHtml(value ?? '')}
      onChange={handleChange}
      editable={!readOnly}
      placeholder={placeholder}
      className={clsx('rte min-h-[320px] max-h-[560px] overflow-y-auto resize-y rounded-b-md border border-border-subtle p-3 font-body text-body-md leading-relaxed bg-transparent focus:outline-none focus:ring-1 focus:ring-[color:var(--accent)]', className)}
    />
  );
}

// Helper para clsx inline
function clsx(...classes: (string | boolean | undefined | null)[]) {
  return classes.filter(Boolean).join(' ');
}