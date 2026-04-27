
import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { Check, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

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
  const [value, setValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const canEdit = adminEditMode && (user?.role === 'SUPERADMIN' || user?.role === 'ADMIN');

  useEffect(() => {
    setValue(t(tKey, params));
  }, [t, tKey, params, language]);

  const handleSave = async () => {
    const originalValue = t(tKey, params);
    if (value === originalValue) {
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
          newValue: value
        })
      });

      if (response.ok) {
        await refreshTranslations();
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 2000);
      } else {
        setValue(originalValue);
      }
    } catch (error) {
      console.error('Failed to save translation:', error);
      setValue(originalValue);
    } finally {
      setIsSaving(false);
      setIsEditing(false);
    }
  };

  if (!canEdit) {
    return <Component className={className}>{t(tKey, params)}</Component>;
  }

  return (
    <Component 
      className={`relative inline-block group cursor-pointer border-b border-white/5 hover:border-white/40 px-0.5 rounded transition-all duration-200 ${isEditing ? 'z-50' : ''} ${className}`}
      onClick={(e) => {
        if (!isEditing) {
          e.stopPropagation();
          setIsEditing(true);
          setTimeout(() => {
            if (inputRef.current) {
              inputRef.current.focus();
              // Position cursor at end
              inputRef.current.selectionStart = inputRef.current.value.length;
              inputRef.current.selectionEnd = inputRef.current.value.length;
            }
          }, 50);
        }
      }}
    >
      <AnimatePresence mode="wait">
        {isEditing ? (
          <motion.div 
            key="editing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute inset-0 -m-2 p-2 bg-zinc-900/95 border border-zinc-700/50 rounded-md shadow-2xl backdrop-blur-sm flex items-center min-w-max w-auto overflow-visible"
            onClick={e => e.stopPropagation()}
          >
            <textarea
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onBlur={handleSave}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSave();
                }
                if (e.key === 'Escape') {
                  setValue(t(tKey, params));
                  setIsEditing(false);
                }
              }}
              className="w-full bg-transparent text-white p-0 outline-none resize-none font-inherit leading-normal block min-w-[120px] whitespace-pre-wrap"
              rows={Math.max(1, value.split('\n').length)}
              style={{ height: 'auto', minHeight: '1.5em' }}
            />
          </motion.div>
        ) : (
          <motion.span 
            key="display"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="inline-block"
          >
            {t(tKey, params)}
            <AnimatePresence>
              {isSaving && (
                <motion.span
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute -top-8 left-1/2 -translate-x-1/2 bg-zinc-800 text-[10px] px-2 py-1 rounded border border-zinc-700 whitespace-nowrap flex items-center gap-1.5 shadow-lg z-[60]"
                >
                  <Loader2 className="w-3 h-3 animate-spin text-accent" />
                  a guardar...
                </motion.span>
              )}
              {showSuccess && !isSaving && (
                <motion.span
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute -top-8 left-1/2 -translate-x-1/2 bg-green-500/20 text-green-400 text-[10px] px-2 py-1 rounded border border-green-500/30 whitespace-nowrap flex items-center gap-1.5 shadow-lg z-[60]"
                >
                  <Check className="w-3 h-3" />
                  guardado
                </motion.span>
              )}
            </AnimatePresence>
          </motion.span>
        )}
      </AnimatePresence>
    </Component>
  );
}
