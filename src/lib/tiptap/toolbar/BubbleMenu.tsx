'use client';

import { useEditor, type Editor } from '@tiptap/react';
import { BubbleMenu as TiptapBubbleMenu } from '@tiptap/react/menus';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Type,
  Highlighter,
  Heading2,
  Heading3,
  Type as Heading1,
  List,
  ListOrdered,
  Link2,
  Image as ImageIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
} from 'lucide-react';
import { clsx } from 'clsx';
import { MenuButton } from './MenuButton';

export interface BubbleMenuProps {
  editor: Editor | null;
  /** Called when link button is clicked */
  onAddLink?: (editor: Editor) => void;
  /** Called when image upload is triggered */
  onUploadImage?: (editor: Editor) => void;
  /** Compact mode for mobile (<640px) */
  compact?: boolean;
  /** Force show the bubble menu (e.g., after right-click) */
  forceShow?: boolean;
}

const ICON_SIZE = 15;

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
  );
}

/**
 * Heading level selector button
 */
function HeadingButton({
  editor,
  level,
  label,
  icon,
  compact,
}: {
  editor: Editor;
  level: 1 | 2 | 3;
  label: string;
  icon: React.ReactNode;
  compact: boolean;
}) {
  const isActive = editor.isActive('heading', { level });
  const canExecute = editor.can().toggleHeading({ level });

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
  );
}

/**
 * Text alignment button
 */
function AlignmentButton({
  editor,
  alignment,
  label,
  icon,
  compact,
}: {
  editor: Editor;
  alignment: 'left' | 'center' | 'right' | 'justify';
  label: string;
  icon: React.ReactNode;
  compact: boolean;
}) {
  const isActive = editor.isActive({ textAlign: alignment });
  const canExecute = editor.can().setTextAlign(alignment);

  return (
    <MenuButton
      isActive={isActive}
      disabled={!canExecute}
      variant="default"
      compact={compact}
      onClick={() => editor.chain().focus().setTextAlign(alignment).run()}
      aria-label={label}
      title={label}
    >
      {icon}
    </MenuButton>
  );
}

/**
 * BubbleMenu - appears on text selection or when forceShow is true
 * Groups: Formatting, Headings, Lists, Link, Image upload, Alignment
 */
export function BubbleMenu({
  editor,
  onAddLink,
  onUploadImage,
  compact = false,
  forceShow = false,
}: BubbleMenuProps) {
  if (!editor) return null;

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
  const isCompact = compact || isMobile;

  const renderToolbar = () => (
    <div
      className={clsx(
        'surface-card',
        'rounded-xl',
        'p-1.5',
        'shadow-lg',
        'border-border-card',
        'animate-fade-in',
        'flex items-center gap-0.5',
        isCompact ? 'gap-0' : 'gap-0.5',
        'data-[theme=light]:shadow-xl'
      )}
      role="toolbar"
      aria-label="Text formatting options"
    >
      {/* === Formatting Group === */}
      <div className="flex items-center gap-0.5" role="group" aria-label="Text formatting">
        <MenuButton
          isActive={editor.isActive('bold')}
          disabled={!editor.can().toggleBold()}
          variant="default"
          compact={isCompact}
          onClick={() => editor.chain().focus().toggleBold().run()}
          aria-label="Bold"
          title="Bold (⌘B)"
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
          title="Italic (⌘I)"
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
          title="Underline (⌘U)"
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
          title="Strikethrough"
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
          title="Inline code"
        >
          <Type size={ICON_SIZE} strokeWidth={2} />
        </MenuButton>

        <MenuButton
          isActive={editor.isActive('highlight')}
          disabled={!editor.can().toggleHighlight()}
          variant="default"
          compact={isCompact}
          onClick={() => editor.chain().focus().toggleHighlight().run()}
          aria-label="Highlight"
          title="Highlight"
        >
          <Highlighter size={ICON_SIZE} strokeWidth={2} />
        </MenuButton>
      </div>

      <ToolbarDivider />

      {/* === Headings Group === */}
      <div className="flex items-center gap-0.5" role="group" aria-label="Headings">
        <HeadingButton
          editor={editor}
          level={2}
          label="Heading 2"
          icon={<Heading2 size={ICON_SIZE} strokeWidth={2} />}
          compact={isCompact}
        />
        <HeadingButton
          editor={editor}
          level={3}
          label="Heading 3"
          icon={<Heading3 size={ICON_SIZE} strokeWidth={2} />}
          compact={isCompact}
        />
        <HeadingButton
          editor={editor}
          level={1}
          label="Paragraph"
          icon={<Heading1 size={ICON_SIZE} strokeWidth={2} />}
          compact={isCompact}
        />
      </div>

      <ToolbarDivider />

      {/* === Lists Group === */}
      <div className="flex items-center gap-0.5" role="group" aria-label="Lists">
        <MenuButton
          isActive={editor.isActive('bulletList')}
          disabled={!editor.can().toggleBulletList()}
          variant="default"
          compact={isCompact}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          aria-label="Bullet list"
          title="Bullet list"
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
          title="Ordered list"
        >
          <ListOrdered size={ICON_SIZE} strokeWidth={2} />
        </MenuButton>
      </div>

      <ToolbarDivider />

      {/* === Link === */}
      <div className="flex items-center gap-0.5" role="group" aria-label="Link">
        <MenuButton
          isActive={editor.isActive('link')}
          disabled={!editor.can().setLink({ href: '' })}
          variant="default"
          compact={isCompact}
          onClick={() => onAddLink?.(editor)}
          aria-label="Add link"
          title="Add link (⌘K)"
        >
          <Link2 size={ICON_SIZE} strokeWidth={2} />
        </MenuButton>
      </div>

      <ToolbarDivider />

      {/* === Image Upload === */}
      <div className="flex items-center gap-0.5" role="group" aria-label="Media">
        <MenuButton
          disabled={!editor.isEditable}
          variant="default"
          compact={isCompact}
          onClick={() => onUploadImage?.(editor)}
          aria-label="Upload image"
          title="Upload image"
        >
          <ImageIcon size={ICON_SIZE} strokeWidth={2} />
        </MenuButton>
      </div>

      <ToolbarDivider />

      {/* === Alignment Group === */}
      <div className="flex items-center gap-0.5" role="group" aria-label="Text alignment">
        <AlignmentButton
          editor={editor}
          alignment="left"
          label="Align left"
          icon={<AlignLeft size={ICON_SIZE} strokeWidth={2} />}
          compact={isCompact}
        />
        <AlignmentButton
          editor={editor}
          alignment="center"
          label="Align center"
          icon={<AlignCenter size={ICON_SIZE} strokeWidth={2} />}
          compact={isCompact}
        />
        <AlignmentButton
          editor={editor}
          alignment="right"
          label="Align right"
          icon={<AlignRight size={ICON_SIZE} strokeWidth={2} />}
          compact={isCompact}
        />
        <AlignmentButton
          editor={editor}
          alignment="justify"
          label="Justify"
          icon={<AlignJustify size={ICON_SIZE} strokeWidth={2} />}
          compact={isCompact}
        />
      </div>
    </div>
  );

  // When forceShow is true, render the toolbar directly without TiptapBubbleMenu
  if (forceShow) {
    return <>{renderToolbar()}</>;
  }

  // Otherwise use Tiptap's BubbleMenu which shows on text selection
  return (
    <TiptapBubbleMenu
      editor={editor}
      options={{
        placement: 'top',
        offset: 8,
        flip: true,
        shift: true,
      }}
    >
      {renderToolbar()}
    </TiptapBubbleMenu>
  );
}

/**
 * Hook to use BubbleMenu with editor instance
 */
export function useBubbleMenu(
  editor: Editor | null,
  options?: { onAddLink?: (editor: Editor) => void; onUploadImage?: (editor: Editor) => void }
) {
  return { editor, ...options };
}