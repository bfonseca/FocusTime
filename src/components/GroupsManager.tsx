
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Plus, Target, Clock, Loader2, Play, Search, X, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { getTierLimits } from '../types/tiers';
import { cn } from '../lib/utils';

export function GroupsManager() {
  const { user, token } = useAuth();
  const { t } = useI18n();
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const limits = getTierLimits(user?.userType, user?.tier, user?.tier_info);
  const atGroupLimit = groups.length >= (limits.maxGroups || 1) && !['ADMIN', 'SUPERADMIN'].includes(user?.role || '');

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      const res = await fetch('/api/groups', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setGroups(data);
      }
    } catch (err) {
      console.error('Failed to fetch groups', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (atGroupLimit) return;
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ name: newGroupName })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao criar grupo');
      
      setNewGroupName('');
      setIsCreating(false);
      fetchGroups();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-zinc-500" /></div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between pb-4 border-b border-white/5">
        <div>
          <h2 className="text-2xl font-black uppercase italic tracking-[0.2em] text-white underline decoration-neon-blue decoration-2 underline-offset-8">
            {t('sidebar_groups') || "Clusters Operacionais"}
          </h2>
          <p className="text-[10px] font-black text-zinc-600 uppercase tracking-[0.3em] mt-4 italic">
            <span className="text-neon-blue">{groups.length}</span> DE <span className="text-white">{limits.maxGroups === 999999 ? '∞' : limits.maxGroups}</span> CÉLULAS ATIVAS NO SERVER
          </p>
        </div>
        <button 
          onClick={() => setIsCreating(true)}
          disabled={atGroupLimit}
          className={cn(
            "px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] transition-all flex items-center gap-3 italic",
            atGroupLimit 
              ? "bg-white/5 text-zinc-700 cursor-not-allowed border border-white/5" 
              : "bg-neon-flow text-white hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(147,51,234,0.3)] border border-white/10"
          )}
        >
          {atGroupLimit ? <Lock size={16} /> : <Plus size={16} />}
          Novo Cluster
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {groups.map((group) => (
          <div key={group.id} className="glass-card border border-white/5 p-8 group transition-all relative overflow-hidden flex flex-col hover:border-white/20">
            {/* Ambient Background Glow */}
            <div className="absolute -right-10 -top-10 w-32 h-32 bg-neon-blue/5 blur-[60px] rounded-full group-hover:bg-neon-blue/10 transition-all" />
            
            <div className="flex items-start justify-between mb-8 relative z-10">
              <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-all border border-white/10 shadow-inner">
                <Users className="text-neon-blue drop-shadow-[0_0_8px_rgba(59,130,246,0.4)]" size={24} />
              </div>
              <div className="flex flex-col items-end">
                <span className="text-[8px] font-black uppercase tracking-[0.3em] text-zinc-600 mb-2 italic">Protocol ID</span>
                <span className="text-xs font-mono font-black text-neon-purple bg-black/40 border border-white/10 px-3 py-1.5 rounded-lg select-all tracking-[0.2em] shadow-inner">{group.join_code}</span>
              </div>
            </div>
            
            <h3 className="text-xl font-black text-white italic uppercase tracking-[0.1em] mb-6 group-hover:text-neon-blue transition-colors">
              {group.name}
            </h3>
            
            <div className="grid grid-cols-2 gap-6 pt-6 border-t border-white/5 mt-auto">
               <div className="flex flex-col">
                 <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest mb-1 italic">Nodes Ativos</span>
                 <div className="flex items-baseline gap-2">
                    <span className="text-lg font-black text-white italic">--</span>
                    <div className="w-1.5 h-1.5 rounded-full bg-neon-emerald animate-pulse" />
                 </div>
               </div>
               <div className="flex flex-col">
                 <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest mb-1 italic">Métricas Sync</span>
                 <div className="flex items-baseline gap-2">
                    <span className="text-lg font-black text-white italic">--</span>
                    <span className="text-[8px] font-black text-zinc-700">%</span>
                 </div>
               </div>
            </div>
            
            <div className="mt-10 flex gap-4">
               <button className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all border border-white/5 italic">
                  Relatório Terminal
               </button>
               <button className="w-14 h-14 bg-white text-black rounded-2xl hover:scale-110 active:scale-95 transition-all flex items-center justify-center shadow-xl shadow-white/5">
                 <Play size={18} fill="currentColor" className="ml-0.5" />
               </button>
            </div>

            {/* Bottom Status Indicator */}
            <div className="mt-8 flex items-center justify-between text-[8px] font-black uppercase tracking-[0.3em] text-zinc-700 italic border-t border-white/5 pt-4">
               <span>SYS_NODE_01</span>
               <div className="flex items-center gap-1 text-neon-emerald">
                  <div className="w-1 h-1 rounded-full bg-neon-emerald animate-pulse" />
                  STABLE
               </div>
            </div>
          </div>
        ))}
        
        {groups.length === 0 && (
          <div className="col-span-full py-32 border-2 border-dashed border-white/5 rounded-[48px] flex flex-col items-center justify-center text-center opacity-40 hover:opacity-60 transition-opacity bg-white/[0.02]">
             <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
                <Users size={40} className="text-zinc-700" />
             </div>
             <p className="font-black uppercase tracking-[0.4em] text-[10px] text-zinc-600 italic leading-loose">
               NENHUMA CÉLULA OPERACIONAL DETECTADA<br/>
               AGUARDANDO INICIALIZAÇÃO DE PROTOCOLO
             </p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-6 bg-abyss/80 backdrop-blur-2xl italic">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg glass-surface border border-white/10 rounded-[48px] p-12 overflow-hidden shadow-[0_0_80px_rgba(0,0,0,0.5)]"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-neon-flow opacity-10 blur-[80px]" />
              
              <h3 className="text-3xl font-black uppercase tracking-[0.1em] mb-3 italic text-white underline decoration-neon-flow decoration-4 underline-offset-4">
                Novo Cluster
              </h3>
              <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] mb-10 italic">Unidade Organizacional para Protocolos de Alta Performance</p>
              
              {error && (
                <div className="p-5 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-500 text-[10px] font-black uppercase tracking-widest mb-8 italic animate-shake">
                  SYSTEM_ERR: {error}
                </div>
              )}
              
              <form onSubmit={handleCreateGroup} className="space-y-8">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">Identificador da Unidade</label>
                  <input 
                    required
                    autoFocus
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-sm font-black text-white italic outline-none focus:border-neon-blue transition-all"
                    placeholder="EX: EQUIPA OPERACIONAL ALPHA"
                  />
                </div>
                <div className="pt-6 flex gap-6">
                  <button 
                    type="button" 
                    onClick={() => setIsCreating(false)}
                    className="flex-1 py-5 bg-white/5 text-zinc-600 rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] border border-white/5 hover:text-white transition-all italic hover:bg-white/10"
                  >
                    Abortar
                  </button>
                  <button 
                    type="submit"
                    disabled={isSaving || !newGroupName}
                    className="flex-1 py-5 bg-neon-flow text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] hover:scale-[1.02] active:scale-95 disabled:opacity-50 shadow-[0_0_40px_rgba(147,51,234,0.3)] transition-all italic"
                  >
                    {isSaving ? "SYNCING..." : "DEPLOY CLUSTER"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
