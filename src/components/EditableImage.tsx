
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { Image as ImageIcon, Check, Loader2, Edit3, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface EditableImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  altKey: string;
}

export function EditableImage({ altKey, src, className, ...props }: EditableImageProps) {
  const { user, token, adminEditMode } = useAuth();
  const { t, language, refreshTranslations } = useI18n();
  const [isEditing, setIsEditing] = useState(false);
  const [newValue, setNewValue] = useState(t(altKey));
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const canEdit = adminEditMode && (user?.role === 'SUPERADMIN' || user?.role === 'ADMIN');

  const handleSave = async () => {
    if (newValue === t(altKey)) {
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
          key: altKey,
          lang: language,
          newValue: newValue
        })
      });

      if (response.ok) {
        await refreshTranslations();
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 2000);
      }
    } catch (error) {
      console.error('Failed to save alt text:', error);
    } finally {
      setIsSaving(false);
      setIsEditing(false);
    }
  };

  return (
    <div className="relative group/img">
      <img 
        src={src} 
        alt={t(altKey)} 
        className={className}
        {...props}
      />
      
      {canEdit && (
        <div className="absolute top-2 right-2 opacity-0 group-hover/img:opacity-100 transition-opacity z-10">
          <button 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setNewValue(t(altKey));
              setIsEditing(true);
            }}
            className="w-8 h-8 bg-black/80 backdrop-blur-md border border-white/20 rounded-lg flex items-center justify-center text-white hover:bg-black transition-all"
          >
            <Edit3 size={14} />
          </button>
        </div>
      )}

      <AnimatePresence>
        {isEditing && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute top-12 right-0 w-64 bg-zinc-900 border border-zinc-800 rounded-2xl p-4 shadow-2xl z-20"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
               <span className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Alt Tag (SEO)</span>
               <button onClick={() => setIsEditing(false)} className="text-zinc-500 hover:text-white">
                 <X size={14} />
               </button>
            </div>
            <textarea
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-white outline-none focus:border-primary transition-all resize-none mb-3"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              rows={3}
              placeholder="Descreva esta imagem para SEO..."
            />
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="w-full py-2 bg-white text-black rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-200 transition-all flex items-center justify-center gap-2"
            >
              {isSaving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
              Guardar Alt
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSuccess && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute top-2 left-2 bg-green-500 text-white text-[10px] font-black px-2 py-1 rounded shadow-lg z-30"
          >
            ALT GUARDADO
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
