import { Editor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { Table } from '@tiptap/extension-table'
import { TableRow } from '@tiptap/extension-table-row'
import { TableCell } from '@tiptap/extension-table-cell'
import { TableHeader } from '@tiptap/extension-table-header'
import Highlight from '@tiptap/extension-highlight'
import Underline from '@tiptap/extension-underline'
import { TextStyle } from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import TextAlign from '@tiptap/extension-text-align'
import CharacterCount from '@tiptap/extension-character-count'
import { common, createLowlight } from 'lowlight'

import { ImageBlock } from './nodes/ImageBlock'
import { GridBlock } from './nodes/GridBlock'
import { SplitBlock } from './nodes/SplitBlock'
import { AdBlock } from './nodes/AdBlock'
import { UploadImage } from './extensions/UploadImage'

export const extensions = [
  StarterKit.configure({
    codeBlock: false,
  }),
  Image.configure({
    HTMLAttributes: {
      class: 'rounded-lg border border-gray-200 dark:border-gray-700',
    },
  }),
  Link.configure({
    openOnClick: false,
    HTMLAttributes: {
      class: 'text-primary underline underline-offset-2 hover:no-underline',
    },
  }),
  Placeholder.configure({
    placeholder: 'Start writing...',
  }),
  CodeBlockLowlight.configure({
    lowlight: createLowlight(common),
  }),
  TaskList,
  TaskItem.configure({
    nested: true,
  }),
  Table.configure({
    resizable: true,
  }),
  TableRow,
  TableCell,
  TableHeader,
  Highlight.configure({
    multicolor: true,
  }),
  Underline,
  TextStyle,
  Color,
  TextAlign.configure({
    types: ['heading', 'paragraph'],
  }),
  CharacterCount.configure({
    limit: 50000,
    mode: 'textSize',
  }),
  ImageBlock,
  GridBlock,
  SplitBlock,
  AdBlock,
  UploadImage.configure({
    uploadFn: async (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      const response = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      })
      if (!response.ok) throw new Error('Upload failed')
      const data = await response.json()
      return data.url
    },
    allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    maxFileSize: 10 * 1024 * 1024,
    onError: (error: Error) => console.error('Upload error:', error),
    onSuccess: (url: string) => console.log('Uploaded:', url),
  }),
]

export { Editor, EditorContent }
export type { Editor as EditorType } from '@tiptap/react'

export { ImageBlock, GridBlock, SplitBlock, AdBlock, UploadImage }
export { markupToProseMirror } from './markupToProseMirror'
export { proseMirrorToMarkup } from './proseMirrorToMarkup'
export type { ParseOptions } from './markupToProseMirror'
export type { SerializeOptions } from './proseMirrorToMarkup'

// Convenience functions for round-trip conversion
import { markupToProseMirror } from './markupToProseMirror'
import { proseMirrorToMarkup } from './proseMirrorToMarkup'

export function markupToHtml(markup: string): string {
  const doc = markupToProseMirror(markup)
  return proseMirrorToMarkup(doc)
}

export function htmlToMarkup(html: string): string {
  // Simple pass-through for HTML that's already in our markup format
  // The actual conversion happens in the editor via proseMirrorToMarkup
  return html
}