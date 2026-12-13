'use client';

import { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import type { JSONContent, EditorOptions } from '@tiptap/core';
import { extensions } from './index';
import { normalizeEditorContent } from './markupToJson';
import { BubbleMenu } from '@/lib/tiptap/toolbar/BubbleMenu';
import { FloatingMenu } from '@/lib/tiptap/toolbar/FloatingMenu';
import { StaticToolbar } from '@/lib/tiptap/toolbar/StaticToolbar';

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
      // Handle right-click to show bubble menu after delay
      onContextMenu: (event: React.MouseEvent) => {
        if (!editable) return;
        event.preventDefault();
        event.stopPropagation();
    
        if (bubbleMenuTimeoutRef.current) {
          clearTimeout(bubbleMenuTimeoutRef.current);
        }
    
        bubbleMenuTimeoutRef.current = setTimeout(() => {
          setForceShowBubbleMenu(true);
        }, 500);
      },
      // Prevent middle-click paste
      onAuxClick: (event: React.MouseEvent) => {
        if (event.button === 1) { // Middle click
          event.preventDefault();
          event.stopPropagation();
        }
      },
      // Prevent middle-click default behavior (paste)
      onMouseDown: (event: React.MouseEvent) => {
        if (event.button === 1) { // Middle click
          event.preventDefault();
          event.stopPropagation();
        }
      },
      // Handle drag and drop for images
      handleDOMEvents: {
        dragstart: (view: any, event: DragEvent) => {
          const target = event.target as HTMLElement;
          if (target.tagName === 'IMG' || target.closest('[data-type="image-block"]')) {
            event.dataTransfer?.setData('text/plain', 'tiptap-image-drag');
            (event.target as HTMLElement).classList.add('dragging');
          }
        },
        dragend: (view: any, event: DragEvent) => {
          document.querySelectorAll('.dragging').forEach(el => el.classList.remove('dragging'));
        },
        dragover: (view: any, event: DragEvent) => {
          const target = event.target as HTMLElement;
          if (target.closest('.grid-block__grid, .image-block')) {
            event.preventDefault();
            event.dataTransfer!.dropEffect = 'move';
          }
        },
        drop: (view: any, event: DragEvent) => {
          event.preventDefault();
          const target = event.target as HTMLElement;
          
          // Handle image drop into editor
          if (event.dataTransfer?.files?.length) {
            const file = event.dataTransfer.files[0];
            if (file.type.startsWith('image/')) {
              const formData = new FormData();
              formData.append('file', file);
              fetch('/api/admin/upload', { method: 'POST', body: formData })
                .then(r => r.json())
                .then(data => {
                  if (data.url) {
                    view.dispatch(view.state.tr.replaceSelectionWith(
                      view.state.schema.nodes.imageBlock?.create({
                        src: data.url,
                        alt: file.name,
                      }) || view.state.schema.nodes.image?.create({ src: data.url, alt: file.name })
                    ));
                  }
                });
            }
          }
        },
      },
    } as EditorOptions['editorProps'],
    onUpdate: ({ editor }) => {
      onChangeRef.current(editor.getJSON());
    },
  });

  editorRef.current = editor;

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

  // Hide bubble menu on click outside or scroll
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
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
      {/* Static toolbar at the top */}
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

        {/* Bubble menu - appears on right-click with delay */}
        {forceShowBubbleMenu && editor && (
          <BubbleMenu
            editor={editor}
            onAddLink={onAddLink}
            onUploadImage={onUploadImage}
            forceShow={true}
          />
        )}

        {/* Floating menu - appears on empty line */}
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
