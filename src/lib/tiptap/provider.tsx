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
      // Handle drag and drop for images and contextmenu
      handleDOMEvents: {
        contextmenu: (view: any, event: MouseEvent) => {
          if (!editable) return false;
          event.preventDefault();
          event.stopPropagation();
          console.log('[TiptapProvider] handleDOMEvents contextmenu fired, setting 500ms timeout');
          
          if (bubbleMenuTimeoutRef.current) {
            clearTimeout(bubbleMenuTimeoutRef.current);
          }
          
          bubbleMenuTimeoutRef.current = setTimeout(() => {
            console.log('[TiptapProvider] timeout fired, setting forceShowBubbleMenu=true');
            setForceShowBubbleMenu(true);
          }, 500);
          return true;
        },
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
        }
      },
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