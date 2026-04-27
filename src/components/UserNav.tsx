import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LogOut, User as UserIcon, CreditCard, 
  Settings, ChevronDown, Building2, UserCircle2,
  Package, LayoutDashboard
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';

export function UserNav() {
  const { user, logout, adminEditMode, setAdminEditMode } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  if (!user) return null;

  const profile = user.profile_meta || {};
  const isCompany = user.user_type === 'COMPANY';

  return (
    <div className="relative z-[110]">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-4 bg-zinc-900/50 p-2 pr-6 rounded-2xl border border-zinc-800 cursor-pointer hover:bg-zinc-800 transition-all overflow-hidden group"
      >
        {profile.avatarUrl ? (
          <img 
            src={profile.avatarUrl} 
            alt={profile.fullName || 'User'} 
            className="w-10 h-10 rounded-xl object-cover ring-2 ring-white/5 group-hover:ring-white/20 transition-all" 
          />
        ) : (
          <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center font-black text-primary uppercase italic text-lg ring-2 ring-white/5 group-hover:ring-white/20 transition-all">
            {profile.fullName?.[0] || user.email[0]}
          </div>
        )}
        <div className="text-left">
          <p className="text-sm font-black text-white italic leading-tight uppercase tracking-widest">{profile.fullName || 'Utilizador'}</p>
          <div className="flex items-center gap-2">
            <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest">{user.role}</span>
            <span className="w-1 h-1 rounded-full bg-zinc-700" />
            <span className="text-[9px] text-primary font-black uppercase tracking-widest">{user.tier}</span>
          </div>
        </div>
        <ChevronDown 
          size={16} 
          className={cn("text-zinc-500 transition-transform duration-300", isOpen && "rotate-180")} 
        />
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
                <div className="px-4 py-4 mb-2 border-b border-zinc-900">
                  <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] mb-1">Conta Ativa</p>
                  <p className="text-xs font-bold text-white truncate">{user.email}</p>
                </div>

              <div className="space-y-1">
                <button 
                  onClick={() => { navigate('/profile'); setIsOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group"
                >
                  <UserCircle2 size={18} className="text-zinc-500 group-hover:text-primary transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest">Ver Perfil</span>
                </button>

                {isCompany && (
                  <button 
                    onClick={() => { navigate('/billing'); setIsOpen(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group"
                  >
                    <CreditCard size={18} className="text-zinc-500 group-hover:text-emerald-500 transition-colors" />
                    <span className="text-xs font-black uppercase tracking-widest">Dados Faturação</span>
                  </button>
                )}

                <button 
                  onClick={() => { navigate('/account'); setIsOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group"
                >
                  <Package size={18} className="text-zinc-500 group-hover:text-blue-500 transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest">Plano & Tier</span>
                </button>

                <div className="h-px bg-zinc-900 my-1 mx-4" />

                <button 
                  onClick={() => { navigate('/pricing'); setIsOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group"
                >
                  <CreditCard size={18} className="text-zinc-500 group-hover:text-primary transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest">Ver Planos</span>
                </button>

                <button 
                  onClick={() => { navigate('/demo'); setIsOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group"
                >
                  <Building2 size={18} className="text-zinc-500 group-hover:text-primary transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest">Ver Demo</span>
                </button>

                <button 
                  onClick={() => { navigate('/dashboard'); setIsOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group relative"
                >
                  <LayoutDashboard size={18} className="text-zinc-500 group-hover:text-primary transition-colors" />
                  <div className="flex flex-col text-left">
                    <span className="text-xs font-black uppercase tracking-widest leading-none">
                      {(user.role === 'SUPERADMIN' || user.role === 'ADMIN') ? 'Dashboard (Full Access)' : 'Ir para Dashboard'}
                    </span>
                    {(user.role === 'SUPERADMIN' || user.role === 'ADMIN') && (
                      <span className="text-[8px] font-black text-primary uppercase tracking-widest mt-1">Modo Administrador Ativo</span>
                    )}
                  </div>
                </button>

                {user.role === 'SUPERADMIN' && (
                  <button 
                    onClick={() => { navigate('/admin'); setIsOpen(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 rounded-2xl transition-colors text-zinc-300 hover:text-white group"
                  >
                    <Settings size={18} className="text-zinc-500 group-hover:text-amber-500 transition-colors" />
                    <span className="text-xs font-black uppercase tracking-widest">Administração</span>
                  </button>
                )}

                {(user.role === 'SUPERADMIN' || user.role === 'ADMIN') && (
                  <div className="px-4 py-3 mt-1 border-t border-zinc-900/50">
                    <p className="text-[9px] font-black text-zinc-500 uppercase tracking-[0.2em] mb-3">Edição iLeve</p>
                    <button 
                      onClick={() => setAdminEditMode(!adminEditMode)}
                      className={cn(
                        "w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all border group/toggle",
                        adminEditMode 
                          ? "bg-primary/10 border-primary/30 text-primary shadow-lg shadow-primary/5" 
                          : "bg-zinc-900/30 border-zinc-800/50 text-zinc-500 hover:border-zinc-700"
                      )}
                    >
                      <span className="text-[10px] font-black uppercase tracking-widest">Edição Inline</span>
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
                  onClick={() => logout()}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-red-500/10 rounded-2xl transition-colors text-red-500 group"
                >
                  <LogOut size={18} />
                  <span className="text-xs font-black uppercase tracking-widest">Sair da Sessão</span>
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
