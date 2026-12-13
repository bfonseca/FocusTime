'use client';

import { useEditor, type Editor } from '@tiptap/react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Type,
  Highlighter,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Link2,
  Image as ImageIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  LayoutGrid,
  Columns2,
  SquarePen,
  Terminal,
  Table,
  Minus,
  Code,
} from 'lucide-react';
import { clsx } from 'clsx';
import { MenuButton } from './MenuButton';

const ICON_SIZE = 15;

export interface StaticToolbarProps {
  editor: Editor | null;
  onAddLink?: (editor: Editor) => void;
  onUploadImage?: (editor: Editor) => void;
  onAddGrid?: (editor: Editor) => void;
  onAddSplit?: (editor: Editor) => void;
  onAddAd?: (editor: Editor) => void;
  onAddCodeBlock?: (editor: Editor) => void;
  onAddTable?: (editor: Editor) => void;
  className?: string;
}

/**
 * Static toolbar - always visible at the top of the editor
 * Groups: Formatting, Headings, Lists, Link, Image, Blocks, Alignment, HR
 */
export function StaticToolbar({
  editor,
  onAddLink,
  onUploadImage,
  onAddGrid,
  onAddSplit,
  onAddAd,
  onAddCodeBlock,
  onAddTable,
  className = '',
}: StaticToolbarProps) {
  if (!editor) return null;

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
  const isCompact = isMobile;

  const renderGroup = (
    children: React.ReactNode,
    label: string
  ) => (
    <div className="flex items-center gap-0.5" role="group" aria-label={label}>
      {children}
    </div>
  );

  const renderDivider = () => (
    <div className="w-px h-6 bg-border-subtle mx-1" role="separator" aria-orientation="vertical" />
  );

  return (
    <div
      className={clsx(
        'surface-card',
        'rounded-t-xl',
        'p-1.5',
        'shadow-sm',
        'border-border-card',
        'flex items-center gap-0.5 flex-wrap',
        isCompact ? 'gap-0' : 'gap-0.5',
        'data-[theme=light]:shadow-md',
        className
      )}
      role="toolbar"
      aria-label="Editor formatting options"
    >
      {/* === Formatting Group === */}
      {renderGroup(
        <>
          <MenuButton
            isActive={editor.isActive('bold')}
            disabled={!editor.can().toggleBold()}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleBold().run()}
            aria-label="Bold"
            title="Negrito (⌘B)"
          >
            <Bold size={ICON_SIZE} strokeWidth={2.5} />
          </MenuButton>

          <MenuButton
            isActive={editor.isActive('italic')}
            disabled={!editor.can().toggleItalic()}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            aria-label="Italic"
            title="Itálico (⌘I)"
          >
            <Italic size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>

          <MenuButton
            isActive={editor.isActive('underline')}
            disabled={!editor.can().toggleUnderline()}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            aria-label="Underline"
            title="Sublinhado (⌘U)"
          >
            <Underline size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>

          <MenuButton
            isActive={editor.isActive('strike')}
            disabled={!editor.can().toggleStrike()}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleStrike().run()}
            aria-label="Strikethrough"
            title="Riscado"
          >
            <Strikethrough size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>

          <MenuButton
            isActive={editor.isActive('code')}
            disabled={!editor.can().toggleCode()}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleCode().run()}
            aria-label="Inline code"
            title="Código inline"
          >
            <Code size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>

          <MenuButton
            isActive={editor.isActive('highlight')}
            disabled={!editor.can().toggleHighlight()}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleHighlight().run()}
            aria-label="Highlight"
            title="Marcar"
          >
            <Highlighter size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
        </>,
        'Text formatting'
      )}

      {renderDivider()}

      {/* === Headings Group === */}
      {renderGroup(
        <>
          <MenuButton
            isActive={editor.isActive('heading', { level: 2 })}
            disabled={!editor.can().toggleHeading({ level: 2 })}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            aria-label="Heading 2"
            title="Título 2"
          >
            <Heading2 size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
          <MenuButton
            isActive={editor.isActive('heading', { level: 3 })}
            disabled={!editor.can().toggleHeading({ level: 3 })}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            aria-label="Heading 3"
            title="Título 3"
          >
            <Heading3 size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
          <MenuButton
            isActive={editor.isActive('paragraph')}
            disabled={!editor.can().toggleHeading({ level: 1 })}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            aria-label="Paragraph"
            title="Parágrafo"
          >
            <Type size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
        </>,
        'Headings'
      )}

      {renderDivider()}

      {/* === Lists Group === */}
      {renderGroup(
        <>
          <MenuButton
            isActive={editor.isActive('bulletList')}
            disabled={!editor.can().toggleBulletList()}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            aria-label="Bullet list"
            title="Lista com marcadores"
          >
            <List size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
          <MenuButton
            isActive={editor.isActive('orderedList')}
            disabled={!editor.can().toggleOrderedList()}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            aria-label="Ordered list"
            title="Lista numerada"
          >
            <ListOrdered size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
        </>,
        'Lists'
      )}

      {renderDivider()}

      {/* === Link === */}
      {renderGroup(
        <>
          <MenuButton
            isActive={editor.isActive('link')}
            disabled={!editor.can().setLink({ href: '' })}
            variant="default"
            compact={isCompact}
            onClick={() => onAddLink?.(editor)}
            aria-label="Add link"
            title="Adicionar link (⌘K)"
          >
            <Link2 size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
        </>,
        'Link'
      )}

      {renderDivider()}

      {/* === Image Upload === */}
      {renderGroup(
        <>
          <MenuButton
            disabled={!editor.isEditable}
            variant="default"
            compact={isCompact}
            onClick={() => onUploadImage?.(editor)}
            aria-label="Upload image"
            title="Carregar imagem"
          >
            <ImageIcon size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
        </>,
        'Media'
      )}

      {renderDivider()}

      {/* === Blocks Group === */}
      {renderGroup(
        <>
          <MenuButton
            disabled={!editor.isEditable}
            variant="default"
            compact={isCompact}
            onClick={() => onAddGrid?.(editor)}
            aria-label="Grid block"
            title="Bloco de galeria (grid)"
          >
            <LayoutGrid size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
          <MenuButton
            disabled={!editor.isEditable}
            variant="default"
            compact={isCompact}
            onClick={() => onAddSplit?.(editor)}
            aria-label="Split block"
            title="Bloco dividido (texto + imagem)"
          >
            <Columns2 size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
          <MenuButton
            disabled={!editor.isEditable}
            variant="default"
            compact={isCompact}
            onClick={() => onAddAd?.(editor)}
            aria-label="Ad block"
            title="Bloco de anúncio"
          >
            <SquarePen size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
          <MenuButton
            disabled={!editor.can().toggleCodeBlock()}
            variant="default"
            compact={isCompact}
            onClick={() => onAddCodeBlock?.(editor)}
            aria-label="Code block"
            title="Bloco de código"
          >
            <Terminal size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
          <MenuButton
            disabled={!editor.isEditable}
            variant="default"
            compact={isCompact}
            onClick={() => onAddTable?.(editor)}
            aria-label="Table"
            title="Tabela"
          >
            <Table size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
        </>,
        'Block elements'
      )}

      {renderDivider()}

      {/* === Alignment Group === */}
      {renderGroup(
        <>
          <MenuButton
            isActive={editor.isActive({ textAlign: 'left' })}
            disabled={!editor.can().setTextAlign('left')}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            aria-label="Align left"
            title="Alinhar à esquerda"
          >
            <AlignLeft size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
          <MenuButton
            isActive={editor.isActive({ textAlign: 'center' })}
            disabled={!editor.can().setTextAlign('center')}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            aria-label="Align center"
            title="Centralizar"
          >
            <AlignCenter size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
          <MenuButton
            isActive={editor.isActive({ textAlign: 'right' })}
            disabled={!editor.can().setTextAlign('right')}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
            aria-label="Align right"
            title="Alinhar à direita"
          >
            <AlignRight size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
          <MenuButton
            isActive={editor.isActive({ textAlign: 'justify' })}
            disabled={!editor.can().setTextAlign('justify')}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().setTextAlign('justify').run()}
            aria-label="Justify"
            title="Justificar"
          >
            <AlignJustify size={ICON_SIZE} strokeWidth={2} />
          </MenuButton>
        </>,
        'Text alignment'
      )}

      {renderDivider()}

      {/* === Horizontal Rule === */}
      {renderGroup(
        <>
          <MenuButton
            disabled={!editor.can().setHorizontalRule()}
            variant="default"
            compact={isCompact}
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            aria-label="Horizontal rule"
            title="Linha horizontal"
          >
            <Minus size={ICON_SIZE} strokeWidth={2.5} />
          </MenuButton>
        </>,
        'Horizontal rule'
      )}
    </div>
  );
}