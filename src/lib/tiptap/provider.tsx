'use client';

import { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import type { JSONContent } from '@tiptap/core';
import { extensions } from './index';
import { normalizeEditorContent } from './markupToJson';
import { BubbleMenu } from '@/lib/tiptap/toolbar/BubbleMenu';
import { FloatingMenu } from '@/lib/tiptap/toolbar/FloatingMenu';
import { StaticToolbar } from '@/lib/tiptap/toolbar/StaticToolbar';

interface TiptapProviderProps {
  content: string | JSONContent;
  onChange: (json: JSONContent) => void;
  resetToken?: number | string;
  editable?: boolean;
  placeholder?: string;
  className?: string;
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
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [forceShowBubbleMenu, setForceShowBubbleMenu] = useState(false);
  const bubbleMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const editorRef = useRef<any>(null);

  const editor = useEditor({
    extensions,
    content: toEditorContent(content),
    editable,
    editorProps: {
      attributes: {
        class: `prose prose-sm sm:prose lg:prose-xl max-w-none focus:outline-none min-h-[280px] ${className}`,
        'aria-label': placeholder,
      },
      // Prevent middle-click paste
      onAuxClick: ((event: React.MouseEvent) => {
        if (event.button === 1) {
          event.preventDefault();
          event.stopPropagation();
        }
      }) as any,
      onMouseDown: ((event: React.MouseEvent) => {
        if (event.button === 1) {
          event.preventDefault();
          event.stopPropagation();
        }
      }) as any,
    } as any,
    onUpdate: ({ editor }) => {
      onChangeRef.current(editor.getJSON());
    },
  });

  editorRef.current = editor;

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  const lastToken = useRef(resetToken);
  useEffect(() => {
    if (!editor) return;
    if (resetToken === lastToken.current) return;
    lastToken.current = resetToken;
    editor.commands.setContent(toEditorContent(content), { emitUpdate: false });
  }, [resetToken, editor]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (event.button === 2) return;
      
      if (forceShowBubbleMenu && !event.composedPath().some(el =>
        (el as HTMLElement)?.classList?.contains?.('tiptap-bubble-menu') ||
        (el as HTMLElement)?.classList?.contains?.('ProseMirror')
      )) {
        setForceShowBubbleMenu(false);
      }
    };

    const handleScroll = () => {
      setForceShowBubbleMenu(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('scroll', handleScroll);
      if (bubbleMenuTimeoutRef.current) {
        clearTimeout(bubbleMenuTimeoutRef.current);
      }
    };
  }, [forceShowBubbleMenu]);

  return (
    <div className="tiptap-editor flex flex-col">
      <StaticToolbar
        editor={editor}
        onAddLink={onAddLink}
        onUploadImage={onUploadImage}
        onAddGrid={onAddGrid}
        onAddSplit={onAddSplit}
        onAddAd={onAddAd}
        onAddCodeBlock={onAddCodeBlock}
        onAddTable={onAddTable}
        className="border-b border-border-subtle bg-surface-card/50"
      />

      <div className="flex-1 relative">
        <EditorContent editor={editor} />

        {forceShowBubbleMenu && editor && (
          <BubbleMenu
            editor={editor}
            onAddLink={onAddLink}
            onUploadImage={onUploadImage}
            forceShow={true}
          />
        )}

        {editor && (
          <FloatingMenu
            editor={editor}
            onAddGrid={onAddGrid}
            onAddSplit={onAddSplit}
            onAddAd={onAddAd}
            onAddCodeBlock={onAddCodeBlock}
            onAddTable={onAddTable}
          />
        )}
      </div>
    </div>
  );
}

export { EditorContent } from '@tiptap/react';