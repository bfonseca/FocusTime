'use client'

import { useEditor, type Editor } from '@tiptap/react'
import { FloatingMenu as TiptapFloatingMenu } from '@tiptap/react/menus'
import {
  Heading2,
  Heading3,
  Type,
  List,
  ListOrdered,
  LayoutGrid,
  Columns2,
  SquarePen,
  Terminal,
  Table,
  Minus,
} from 'lucide-react'
import { clsx } from 'clsx'
import { MenuButton } from './MenuButton'

export interface FloatingMenuProps {
  editor: Editor | null
  /** Called when grid block is added */
  onAddGrid?: (editor: Editor) => void
  /** Called when split block is added */
  onAddSplit?: (editor: Editor) => void
  /** Called when ad block is added */
  onAddAd?: (editor: Editor) => void
  /** Called when code block is added */
  onAddCodeBlock?: (editor: Editor) => void
  /** Called when table is added */
  onAddTable?: (editor: Editor) => void
  /** Compact mode for mobile (<640px) */
  compact?: boolean
}

const ICON_SIZE = 16

/**
 * Toolbar group divider using design system border-subtle token
 */
function ToolbarDivider({ className }: { className?: string }) {
  return (
    <div
      className={clsx('w-px h-6 bg-border-subtle mx-1', className)}
      role="separator"
      aria-orientation="vertical"
    />
  )
}

/**
 * Heading level selector for floating menu
 */
function FloatingHeadingButton({
  editor,
  level,
  label,
  icon,
  compact,
}: {
  editor: Editor
  level: 1 | 2 | 3
  label: string
  icon: React.ReactNode
  compact: boolean
}) {
  const isActive = editor.isActive('heading', { level })
  const canExecute = editor.can().toggleHeading({ level })

  return (
    <MenuButton
      isActive={isActive}
      disabled={!canExecute}
      variant="default"
      compact={compact}
      onClick={() => editor.chain().focus().toggleHeading({ level }).run()}
      aria-label={label}
      title={label}
    >
      {icon}
    </MenuButton>
  )
}

/**
 * Block type button for floating menu
 */
function BlockButton({
  editor,
  isActive = false,
  disabled = false,
  label,
  icon,
  onClick,
  compact,
  variant = 'default',
}: {
  editor: Editor
  isActive?: boolean
  disabled?: boolean
  label: string
  icon: React.ReactNode
  onClick: () => void
  compact: boolean
  variant?: 'default' | 'accent'
}) {
  return (
    <MenuButton
      isActive={isActive}
      disabled={disabled}
      variant={variant}
      compact={compact}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {icon}
    </MenuButton>
  )
}

/**
 * FloatingMenu - appears on empty line
 * Groups: Headings (H2, H3), Paragraph, Lists (Bullet, Ordered), Blocks (Grid, Split, Ad, Code, Table), HR
 */
export function FloatingMenu({
  editor,
  onAddGrid,
  onAddSplit,
  onAddAd,
  onAddCodeBlock,
  onAddTable,
  compact = false,
}: FloatingMenuProps) {
  if (!editor) return null

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640
  const isCompact = compact || isMobile

  return (
    <TiptapFloatingMenu
      editor={editor}
      options={{
        placement: 'left',
        offset: 12,
        flip: true,
        shift: true,
      }}
    >
      <div
        className={clsx(
          'surface-card',
          'rounded-xl',
          'p-1.5',
          'shadow-lg',
          'border-border-card',
          'animate-fade-in',
          'flex flex-col items-center gap-1',
          isCompact ? 'gap-0.5' : 'gap-1',
          'data-[theme=light]:shadow-xl',
          'min-w-[40px]'
        )}
        role="toolbar"
        aria-label="Block formatting options"
      >
        {/* === Headings Group === */}
        <div className="flex flex-col items-center gap-0.5" role="group" aria-label="Headings">
          <FloatingHeadingButton
            editor={editor}
            level={2}
            label="Heading 2"
            icon={<Heading2 size={ICON_SIZE} strokeWidth={2} />}
            compact={isCompact}
          />
          <FloatingHeadingButton
            editor={editor}
            level={3}
            label="Heading 3"
            icon={<Heading3 size={ICON_SIZE} strokeWidth={2} />}
            compact={isCompact}
          />
          <FloatingHeadingButton
            editor={editor}
            level={1}
            label="Paragraph"
            icon={<Type size={ICON_SIZE} strokeWidth={2} />}
            compact={isCompact}
          />
        </div>

        <ToolbarDivider className="w-6 h-px mx-0.5 my-0.5" />

        {/* === Lists Group === */}
        <div className="flex flex-col items-center gap-0.5" role="group" aria-label="Lists">
          <BlockButton
            editor={editor}
            isActive={editor.isActive('bulletList')}
            disabled={!editor.can().toggleBulletList()}
            label="Bullet list"
            icon={<List size={ICON_SIZE} strokeWidth={2} />}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            compact={isCompact}
          />
          <BlockButton
            editor={editor}
            isActive={editor.isActive('orderedList')}
            disabled={!editor.can().toggleOrderedList()}
            label="Ordered list"
            icon={<ListOrdered size={ICON_SIZE} strokeWidth={2} />}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            compact={isCompact}
          />
        </div>

        <ToolbarDivider className="w-6 h-px mx-0.5 my-0.5" />

        {/* === Blocks Group === */}
        <div className="flex flex-col items-center gap-0.5" role="group" aria-label="Block elements">
          <BlockButton
            editor={editor}
            disabled={!editor.isEditable}
            label="Grid block"
            icon={<LayoutGrid size={ICON_SIZE} strokeWidth={2} />}
            onClick={() => onAddGrid?.(editor)}
            compact={isCompact}
          />
          <BlockButton
            editor={editor}
            disabled={!editor.isEditable}
            label="Split block"
            icon={<Columns2 size={ICON_SIZE} strokeWidth={2} />}
            onClick={() => onAddSplit?.(editor)}
            compact={isCompact}
          />
          <BlockButton
            editor={editor}
            disabled={!editor.isEditable}
            label="Ad block"
            icon={<SquarePen size={ICON_SIZE} strokeWidth={2} />}
            onClick={() => onAddAd?.(editor)}
            compact={isCompact}
          />
          <BlockButton
            editor={editor}
            disabled={!editor.can().toggleCodeBlock()}
            label="Code block"
            icon={<Terminal size={ICON_SIZE} strokeWidth={2} />}
            onClick={() => onAddCodeBlock?.(editor)}
            compact={isCompact}
          />
          <BlockButton
            editor={editor}
            disabled={!editor.isEditable}
            label="Table"
            icon={<Table size={ICON_SIZE} strokeWidth={2} />}
            onClick={() => onAddTable?.(editor)}
            compact={isCompact}
          />
        </div>

        <ToolbarDivider className="w-6 h-px mx-0.5 my-0.5" />

        {/* === Horizontal Rule === */}
        <div className="flex items-center" role="group" aria-label="Horizontal rule">
          <BlockButton
            editor={editor}
            disabled={!editor.can().setHorizontalRule()}
            label="Horizontal rule"
            icon={<Minus size={ICON_SIZE} strokeWidth={2.5} />}
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            compact={isCompact}
          />
        </div>

        {/* === More actions (overflow) === */}
        {/* Placeholder for future extensibility */}
      </div>
    </TiptapFloatingMenu>
  )
}

/**
 * Hook to use FloatingMenu with editor instance
 */
export function useFloatingMenu(
  editor: Editor | null,
  options?: {
    onAddGrid?: (editor: Editor) => void
    onAddSplit?: (editor: Editor) => void
    onAddAd?: (editor: Editor) => void
    onAddCodeBlock?: (editor: Editor) => void
    onAddTable?: (editor: Editor) => void
  }
) {
  return { editor, ...options }
}