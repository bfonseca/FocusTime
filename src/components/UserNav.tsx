import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LogOut, User as UserIcon, CreditCard, 
  Settings, ChevronDown, Building2, UserCircle2,
  Package, LayoutDashboard
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/utils';

export function UserNav({ collapsed = false }: { collapsed?: boolean }) {
  const { user, logout, adminEditMode, setAdminEditMode } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);

  if (!user) return null;

  const profile = (user.profile_meta as any) || {};
  const isCompany = user.userType === 'COMPANY';
  const fullName = user.fullName || profile.fullName || t('user_default');

  return (
    <div className="relative z-[110] isolation ignore-edit" id="user-nav-container">
      <button 
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className="flex items-center justify-center w-10 h-10 rounded-full border border-white/10 bg-black hover:border-neon-flow hover:scale-105 transition-all duration-300 group shadow-lg shadow-black/50 overflow-hidden relative ignore-edit"
        id="user-nav-button"
      >
        {profile.avatarUrl ? (
          <img 
            src={profile.avatarUrl} 
            alt={fullName} 
            className="w-full h-full object-cover" 
          />
        ) : (
          <div className="w-full h-full bg-zinc-900 flex items-center justify-center group-hover:bg-zinc-800 transition-colors">
            <UserIcon size={18} className="text-zinc-500 group-hover:text-white transition-colors" />
          </div>
        )}
        <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-neon-emerald rounded-full border-2 border-black" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div 
              className="fixed inset-0 z-[-1]" 
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute right-0 top-full pt-3 w-72 z-50"
            >
              <div className="bg-zinc-950 border border-zinc-800 rounded-[32px] shadow-2xl overflow-hidden p-2">
                <div className="px-5 py-5 mb-2 border-b border-zinc-900 bg-white/[0.02]">
                  <p className="text-[9px] font-mono font-black text-neon-blue uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-neon-blue animate-pulse" />
                    {t('nav_status')}
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full border border-white/10 p-0.5 bg-zinc-900 overflow-hidden shrink-0">
                       {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" /> : <UserCircle2 className="w-full h-full text-zinc-700" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-black text-white truncate uppercase italic tracking-tight">{fullName}</p>
                      <p className="text-[10px] text-zinc-500 truncate font-mono">{user.email}</p>
                    </div>
                  </div>
                </div>

              <div className="space-y-1">
                <button 
                  onClick={() => { navigate('/profile'); setIsOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group ignore-edit"
                >
                  <UserCircle2 size={18} className="text-zinc-500 group-hover:text-primary transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest">{t('nav_view_profile')}</span>
                </button>

                {isCompany && (
                  <button 
                    onClick={() => { navigate('/billing'); setIsOpen(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group ignore-edit"
                  >
                    <CreditCard size={18} className="text-zinc-500 group-hover:text-emerald-500 transition-colors" />
                    <span className="text-xs font-black uppercase tracking-widest">{t('nav_billing_data')}</span>
                  </button>
                )}


                <div className="h-px bg-zinc-900 my-1 mx-4" />

                <button 
                  onClick={() => { navigate('/pricing'); setIsOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group ignore-edit"
                >
                  <CreditCard size={18} className="text-zinc-500 group-hover:text-primary transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest">{t('nav_view_plans')}</span>
                </button>

                <button 
                  onClick={() => { navigate('/demo'); setIsOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group ignore-edit"
                >
                  <Building2 size={18} className="text-zinc-500 group-hover:text-primary transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest">{t('nav_view_demo')}</span>
                </button>

                <button 
                  onClick={() => { navigate('/dashboard'); setIsOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group relative ignore-edit"
                >
                  <LayoutDashboard size={18} className="text-zinc-500 group-hover:text-primary transition-colors" />
                  <div className="flex flex-col text-left">
                    <span className="text-xs font-black uppercase tracking-widest leading-none">
                      {(user.role === 'SUPERADMIN' || user.role === 'ADMIN') ? t('nav_dashboard_full') : t('nav_go_dashboard')}
                    </span>
                    {(user.role === 'SUPERADMIN' || user.role === 'ADMIN') && (
                      <span className="text-[8px] font-black text-primary uppercase tracking-widest mt-1">{t('nav_admin_mode_active')}</span>
                    )}
                  </div>
                </button>

                {user.role === 'SUPERADMIN' && (
                  <button 
                    onClick={() => { navigate('/admin'); setIsOpen(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group ignore-edit"
                  >
                    <Settings size={18} className="text-zinc-500 group-hover:text-amber-500 transition-colors" />
                    <span className="text-xs font-black uppercase tracking-widest">{t('nav_administration')}</span>
                  </button>
                )}

                {(user.role === 'SUPERADMIN' || user.role === 'ADMIN') && (
                  <div className="px-4 py-3 mt-1 border-t border-zinc-900/50">
                    <p className="text-[9px] font-black text-zinc-500 uppercase tracking-[0.2em] mb-3">{t('nav_edition_title')}</p>
                    <button 
                      onClick={() => setAdminEditMode(!adminEditMode)}
                      className={cn(
                        "w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all border group/toggle ignore-edit",
                        adminEditMode 
                          ? "bg-primary/10 border-primary/30 text-primary shadow-lg shadow-primary/5" 
                          : "bg-zinc-900/30 border-zinc-800/50 text-zinc-500 hover:border-zinc-700"
                      )}
                    >
                      <span className="text-[10px] font-black uppercase tracking-widest">{t('nav_inline_edit')}</span>
                      <div className={cn(
                        "w-7 h-4 rounded-full relative transition-colors duration-300",
                        adminEditMode ? "bg-primary" : "bg-zinc-700"
                      )}>
                        <motion.div 
                          animate={{ x: adminEditMode ? 12 : 0 }}
                          transition={{ type: "spring", stiffness: 500, damping: 30 }}
                          className="absolute inset-y-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow-sm" 
                        />
                      </div>
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-2 pt-2 border-t border-zinc-900">
                <button 
                  onClick={() => {
                    logout();
                    navigate('/');
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-red-500/10 rounded-2xl transition-colors text-red-500 group ignore-edit"
                >
                  <LogOut size={18} />
                  <span className="text-xs font-black uppercase tracking-widest">{t('nav_logout')}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
    </div>
  );
}
