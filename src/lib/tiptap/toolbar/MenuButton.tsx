'use client'

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { clsx } from 'clsx'

export interface MenuButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Icon to display inside the button */
  children: ReactNode
  /** Whether the button is in active/pressed state */
  isActive?: boolean
  /** Whether the button is disabled */
  disabled?: boolean
  /** Button variant */
  variant?: 'default' | 'accent' | 'ghost'
  /** Compact mode for mobile (<640px) */
  compact?: boolean
}

/**
 * Base toolbar button component using design system tokens.
 * Variants map to design system classes:
 * - default: pill-track (bg-pill, border-subtle)
 * - accent: btn-accent (bg-accent, color on-accent)
 * - ghost: transparent with hover:bg-card-subtle
 */
export const MenuButton = forwardRef<HTMLButtonElement, MenuButtonProps>(
  (
    {
      children,
      isActive = false,
      disabled = false,
      variant = 'default',
      compact = false,
      className,
      onClick,
      ...props
    },
    ref
  ) => {
    const baseStyles = clsx(
      'inline-flex items-center justify-center',
      'rounded-full',
      'transition-colors duration-150 ease-out',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg-canvas',
      'disabled:opacity-40 disabled:cursor-not-allowed',
      'data-[theme=light]:focus-visible:ring-offset-white',
      compact
        ? 'size-8 p-0.5 text-[12px]'
        : 'size-9 p-0 text-[13px]',
      variant === 'default' && [
        'pill-track',
        'hover:bg-card-subtle',
        'active:bg-card-subtle',
        isActive && 'bg-accent/20 text-accent border-accent/30',
      ],
      variant === 'accent' && [
        'btn-accent',
        'hover:opacity-90',
        'active:opacity-100',
        isActive && 'ring-2 ring-accent ring-offset-2 ring-offset-bg-canvas',
      ],
      variant === 'ghost' && [
        'bg-transparent border-none',
        'hover:bg-card-subtle',
        'active:bg-card-subtle',
        isActive && 'bg-accent/15 text-accent',
      ],
      className
    )

    return (
      <button
        ref={ref}
        type="button"
        className={baseStyles}
        disabled={disabled}
        onClick={onClick}
        aria-pressed={isActive}
        {...props}
      >
        {children}
      </button>
    )
  }
)

MenuButton.displayName = 'MenuButton'