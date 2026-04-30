
import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../context/AuthContext';
import { Settings, X, Globe, Type } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { EditableText } from './EditableText';

interface SEOHelmetProps {
  titleKey?: string;
  descriptionKey?: string;
  defaultTitle?: string;
  defaultDescription?: string;
  title?: string;
  description?: string;
  image?: string;
  type?: string;
}

export function SEOHelmet({ 
  titleKey, 
  descriptionKey, 
  defaultTitle, 
  defaultDescription,
  title,
  description,
  image,
  type = 'website'
}: SEOHelmetProps) {
  const { t } = useI18n();
  const { adminEditMode, user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  
  const canEdit = adminEditMode && (user?.role === 'SUPERADMIN' || user?.role === 'ADMIN') && titleKey && descriptionKey;

  const finalTitle = title || (titleKey ? t(titleKey) : null) || defaultTitle || 'FocusTime';
  const finalDescription = description || (descriptionKey ? t(descriptionKey) : null) || defaultDescription || 'FocusTime - Alta Performance';

  return (
    <>
      <Helmet>
        <title>{finalTitle}</title>
        <meta name="description" content={finalDescription} />
        {image && <meta property="og:image" content={image} />}
        <meta property="og:type" content={type} />
        <meta property="og:title" content={finalTitle} />
        <meta property="og:description" content={finalDescription} />
      </Helmet>

      {canEdit && titleKey && descriptionKey && (
        <div className="fixed bottom-6 right-24 z-[1000]">
          <button 
            onClick={() => setIsOpen(!isOpen)}
            className="w-12 h-12 bg-zinc-900 border border-zinc-800 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:border-white/20 transition-all shadow-2xl"
            title="Editar Metadados SEO"
          >
            {isOpen ? <X size={20} /> : <Globe size={20} />}
          </button>

          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.9 }}
                className="absolute bottom-16 right-0 w-80 bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-xl"
              >
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-8 h-8 bg-blue-500/20 text-blue-400 rounded-lg flex items-center justify-center">
                    <Settings size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black uppercase italic tracking-widest text-white leading-none mb-1">SEO Expert</h3>
                    <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Metadados da Página</p>
                  </div>
                </div>

                <div className="space-y-6">
                  <div>
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest block mb-2">Meta Title</label>
                    <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3">
                      <EditableText tKey={titleKey} as="span" className="text-xs text-white font-medium" />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest block mb-2">Meta Description</label>
                    <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3">
                      <EditableText tKey={descriptionKey} as="p" className="text-[11px] text-zinc-400 leading-relaxed" />
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-zinc-800 flex items-center gap-2 text-[10px] text-zinc-600 font-bold italic">
                   <Globe size={12} />
                   Alterações propagadas via iLeve Engine
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </>
  );
}
