
import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { Check, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import clsx from 'clsx';

interface EditableTextProps {
  tKey: string;
  params?: Record<string, string | number>;
  className?: string;
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'div';
}

export function EditableText({ tKey, params, className = "", as: Component = "span" }: EditableTextProps) {
  const { user, token, adminEditMode } = useAuth();
  const { t, language, refreshTranslations } = useI18n();
  const [isEditing, setIsEditing] = useState(false);
  const [localValue, setLocalValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const elementRef = useRef<HTMLElement>(null);

  const canEdit = adminEditMode && (user?.role === 'SUPERADMIN' || user?.role === 'ADMIN');

  useEffect(() => {
    setLocalValue(t(tKey, params));
  }, [t, tKey, params, language]);

  const handleSave = async (newValue: string) => {
    const originalValue = t(tKey, params);
    if (newValue === originalValue) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch('/api/translations/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          key: tKey,
          lang: language,
          newValue: newValue
        })
      });

      if (response.ok) {
        await refreshTranslations();
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 2000);
      } else {
        // Revert on error
        if (elementRef.current) elementRef.current.innerText = originalValue;
      }
    } catch (error) {
      console.error('Failed to save translation:', error);
      if (elementRef.current) elementRef.current.innerText = originalValue;
    } finally {
      setIsSaving(false);
      setIsEditing(false);
    }
  };

  const handleBlur = () => {
    if (elementRef.current) {
      const newValue = elementRef.current.innerText;
      handleSave(newValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Save on Enter (if single line context) or Shift+Enter for newline if we want multi-line
    // The user said: "ao pressionar Enter (em campos de linha única)"
    // We'll assume if it's h1-h4 it's single line, p/div multi
    const isSingleLine = ['h1', 'h2', 'h3', 'h4', 'span'].includes(Component);
    
    if (e.key === 'Enter') {
      if (isSingleLine || (!e.shiftKey)) {
        e.preventDefault();
        elementRef.current?.blur();
      }
    }
    if (e.key === 'Escape') {
      if (elementRef.current) elementRef.current.innerText = t(tKey, params);
      setIsEditing(false);
      elementRef.current?.blur();
    }
  };

  // Inherit all font properties + visual states
  const editStyles = canEdit ? {
    cursor: 'text',
    whiteSpace: 'pre-wrap' as const,
    outline: 'none',
    transition: 'all 0.2s ease',
  } : {};

  const stateClass = canEdit ? (
    isEditing 
      ? "editing-active ring-2 ring-primary ring-offset-2 border-primary shadow-[0_0_15px_rgba(209,255,0,0.3)] bg-white/5" 
      : showSuccess
        ? "ring-2 ring-green-500 shadow-[0_0_15px_rgba(34,197,94,0.4)] border-green-500"
        : "hover:border-dashed hover:border-white/40 border-transparent border"
  ) : "";

  return (
    <Component 
      ref={elementRef as any}
      contentEditable={canEdit}
      suppressContentEditableWarning={true}
      className={clsx(
        "relative",
        canEdit && "rounded px-1 -mx-1",
        stateClass,
        className
      )}
      style={editStyles}
      onFocus={() => setIsEditing(true)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onClick={(e) => {
        if (canEdit) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {localValue}
      <AnimatePresence>
        {isSaving && (
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute -top-8 left-1/2 -translate-x-1/2 bg-zinc-800 text-[10px] px-2 py-1 rounded border border-zinc-700 whitespace-nowrap flex items-center gap-1.5 shadow-lg z-[100] pointer-events-none"
          >
            <Loader2 className="w-3 h-3 animate-spin text-primary" />
            a guardar...
          </motion.span>
        )}
        {showSuccess && !isSaving && (
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute -top-8 left-1/2 -translate-x-1/2 bg-green-500/20 text-green-400 text-[10px] px-2 py-1 rounded border border-green-500/30 whitespace-nowrap flex items-center gap-1.5 shadow-lg z-[100] pointer-events-none"
          >
            <Check className="w-3 h-3" />
            guardado
          </motion.span>
        )}
      </AnimatePresence>
    </Component>
  );
}
