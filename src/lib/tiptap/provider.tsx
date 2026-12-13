'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import { useState, useCallback, ReactNode } from 'react'
import { extensions } from './index'
import { BubbleMenu } from '@/lib/tiptap/toolbar/BubbleMenu'
import { FloatingMenu } from '@/lib/tiptap/toolbar/FloatingMenu'

interface TiptapProviderProps {
  content: string;
  onChange: (content: string) => void;
  editable?: boolean;
  placeholder?: string;
  className?: string;
  children?: ReactNode;
  // Toolbar callbacks
  onAddLink?: (editor: any) => void;
  onUploadImage?: (editor: any) => void;
  onAddGrid?: (editor: any) => void;
  onAddSplit?: (editor: any) => void;
  onAddAd?: (editor: any) => void;
  onAddCodeBlock?: (editor: any) => void;
  onAddTable?: (editor: any) => void;
}

export function TiptapProvider({
  content,
  onChange,
  editable = true,
  placeholder = 'Start writing...',
  className = '',
  children,
  onAddLink,
  onUploadImage,
  onAddGrid,
  onAddSplit,
  onAddAd,
  onAddCodeBlock,
  onAddTable,
}: TiptapProviderProps) {
  const [editor] = useState(() =>
    useEditor({
      extensions,
      content,
      editable,
      onUpdate: ({ editor }) => {
        onChange(editor.getHTML())
      },
      editorProps: {
        attributes: {
          class: `prose prose-sm sm:prose lg:prose-xl max-w-none focus:outline-none min-h-[200px] ${className}`,
        },
      },
    })
  )

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'Tab') {
        event.preventDefault()
        editor?.chain().focus().insertContent('    ').run()
      }
    },
    [editor]
  )

  return (
    <div className="tiptap-editor">
      <EditorContent editor={editor} onKeyDown={handleKeyDown} />
      {editor && children && (
        <>
          <BubbleMenu
            editor={editor}
            onAddLink={onAddLink}
            onUploadImage={onUploadImage}
          />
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

export { EditorContent } from '@tiptap/react'