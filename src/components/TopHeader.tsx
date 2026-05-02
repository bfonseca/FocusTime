import React, { useState } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserNav } from './UserNav';
import { useI18n, Language } from '../lib/i18n';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { useNavigate, useLocation } from 'react-router-dom';

import { EditableText } from './EditableText';

export function TopHeader() {
  const { user, setAuthModalOpen, adminEditMode } = useAuth();
  const { language, setLanguage, t } = useI18n();
  const [langOpen, setLangOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const languages: { code: Language; label: string; flag: string }[] = [
    { code: 'pt', label: 'Português', flag: '🇵🇹' },
    { code: 'en', label: 'English', flag: '🇬🇧' },
    { code: 'fr', label: 'Français', flag: '🇫🇷' },
    { code: 'es', label: 'Español', flag: '🇪🇸' },
    { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
  ];

  const currentLang = languages.find(l => l.code === language) || languages[0];

  return (
    <header className="top-header hidden lg:flex min-w-[1200px]" id="top-header">
      <div className="flex items-center gap-4 cursor-pointer group shrink-0" onClick={() => navigate('/')}>
        <div className="w-8 h-8 bg-neon-flow rounded flex items-center justify-center font-black italic text-sm tracking-tighter shadow-lg shadow-purple-500/20 group-hover:scale-110 transition-transform">
          FT
        </div>
        <span className="font-black italic uppercase tracking-widest text-lg group-hover:text-neon-flow transition-colors">FocusTime</span>
      </div>

      <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-10">
        <button onClick={() => navigate('/')} className="text-[10px] font-black uppercase tracking-widest text-white hover:text-neon-blue transition-colors italic">
          <EditableText tKey="nav_home" />
        </button>
        <button onClick={() => navigate('/pricing')} className="text-[10px] font-black uppercase tracking-widest text-white hover:text-neon-blue transition-colors italic">
          <EditableText tKey="nav_pricing" />
        </button>
        <button onClick={() => navigate('/blog')} className="text-[10px] font-black uppercase tracking-widest text-white hover:text-neon-blue transition-colors italic">
          <EditableText tKey="nav_blog" />
        </button>
        <button onClick={() => navigate('/demo')} className="text-[10px] font-black uppercase tracking-widest text-white hover:text-neon-blue transition-colors italic">
          <EditableText tKey="nav_demo" />
        </button>
      </div>

      <div className="flex items-center gap-4 ml-auto">
        {/* Language Selector */}
        <div className="relative">
          <button 
            onClick={() => setLangOpen(!langOpen)}
            className="w-10 h-10 bg-zinc-900 rounded-full border border-white/10 hover:bg-zinc-800 transition-colors flex items-center justify-center group"
            id="language-selector-button"
          >
            <Globe size={18} className="text-zinc-400 group-hover:text-neon-blue transition-colors" />
            <span className="absolute -top-1 -right-1 text-[10px]">{currentLang.flag}</span>
          </button>

          <AnimatePresence>
            {langOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setLangOpen(false)} />
                <motion.div 
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute right-0 top-full mt-2 w-48 bg-black border border-white/10 rounded-2xl shadow-2xl z-50 p-2 overflow-hidden"
                >
                  <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500 px-3 py-2 border-b border-white/5 mb-1">{t('select_protocol_lang')}</p>
                  {languages.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => {
                        setLanguage(lang.code);
                        setLangOpen(false);
                      }}
                      className={cn(
                        "w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all text-xs font-bold uppercase tracking-wider",
                        language === lang.code ? "bg-white/5 text-white" : "text-zinc-500 hover:text-white hover:bg-white/5"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-sm">{lang.flag}</span>
                        <span>{lang.label}</span>
                      </div>
                      {language === lang.code && <Check size={14} className="text-neon-emerald" />}
                    </button>
                  ))}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        {/* Notification Button Removed */}
        
        {user ? (
          <div className="pl-2 border-l border-white/10" id="user-profile-section">
            <UserNav />
          </div>
        ) : (
          <button 
            onClick={() => setAuthModalOpen(true)}
            className="btn-control px-6 h-10 text-[10px] hidden sm:flex"
          >
            <EditableText tKey="nav_login" />
          </button>
        )}
      </div>
    </header>
  );
}
