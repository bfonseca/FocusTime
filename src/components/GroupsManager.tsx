
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Plus, Target, Clock, Loader2, Play, Search, X, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { TIER_LIMITS, UserType, UserTier } from '../types/tiers';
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

  const userType = (user?.userType as UserType) || UserType.INDIVIDUAL;
  const userTier = (user?.tier as UserTier) || UserTier.GRATUITO;
  const limits = TIER_LIMITS[userType][userTier];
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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black uppercase italic tracking-tight">{t('sidebar_groups') || "Gestão de Grupos"}</h2>
          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-1">
            {groups.length} de {limits.maxGroups === 999999 ? 'Ilimitados' : limits.maxGroups} grupos ativos
          </p>
        </div>
        <button 
          onClick={() => setIsCreating(true)}
          disabled={atGroupLimit}
          className={cn(
            "px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
            atGroupLimit 
              ? "bg-zinc-800 text-zinc-500 cursor-not-allowed opacity-50" 
              : "bg-white text-black hover:scale-105 active:scale-95 shadow-xl shadow-white/5"
          )}
        >
          {atGroupLimit ? <Lock size={14} /> : <Plus size={14} />}
          Novo Grupo
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {groups.map((group) => (
          <div key={group.id} className="bg-zinc-900/40 border border-zinc-800 rounded-[32px] p-8 hover:border-zinc-700 transition-all group relative overflow-hidden">
            <div className="flex items-start justify-between mb-8">
              <div className="w-12 h-12 bg-zinc-800 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                <Users className="text-zinc-400" size={24} />
              </div>
              <div className="flex flex-col items-end">
                <span className="text-[8px] font-black uppercase tracking-widest text-zinc-500 mb-1">Join Code</span>
                <span className="text-xs font-mono font-black text-white bg-zinc-800 px-2 py-1 rounded select-all tracking-wider">{group.join_code}</span>
              </div>
            </div>
            
            <h3 className="text-lg font-black text-white italic uppercase tracking-tight mb-4">{group.name}</h3>
            
            <div className="grid grid-cols-2 gap-4 pt-6 border-t border-zinc-800">
               <div className="flex flex-col">
                 <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Membros</span>
                 <span className="text-sm font-black text-white">--</span>
               </div>
               <div className="flex flex-col">
                 <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Sessões</span>
                 <span className="text-sm font-black text-white">--</span>
               </div>
            </div>
            
            <div className="mt-8 flex gap-2">
               <button className="flex-1 py-3 bg-zinc-800 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-700 transition-all">Relatórios</button>
               <button className="p-3 bg-white text-black rounded-xl hover:scale-105 active:scale-95 transition-all">
                 <Play size={14} fill="currentColor" />
               </button>
            </div>
          </div>
        ))}
        
        {groups.length === 0 && (
          <div className="col-span-full py-20 border-2 border-dashed border-zinc-900 rounded-[40px] flex flex-col items-center justify-center text-center opacity-40">
             <Users size={48} className="mb-4 text-zinc-700" />
             <p className="font-black uppercase tracking-widest text-[10px] text-zinc-500 italic">Nenhum grupo criado nesta conta</p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md italic">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-[40px] p-10 overflow-hidden"
            >
              <h3 className="text-2xl font-black uppercase tracking-tight mb-2 italic">Criar Novo Grupo</h3>
              <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-8">Unidade Organizacional para Protocolos de Alta Performance</p>
              
              {error && <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-2xl text-red-500 text-[10px] font-bold uppercase mb-8 italic">{error}</div>}
              
              <form onSubmit={handleCreateGroup} className="space-y-6">
                <div className="form-group">
                  <label className="form-label text-zinc-500">Nome da Unidade/Grupo</label>
                  <input 
                    required
                    autoFocus
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    className="form-input !bg-zinc-900 !border-zinc-800 !text-white !px-6 !py-4 !rounded-2xl"
                    placeholder="EX: EQUIPA OPERACIONAL"
                  />
                </div>
                <div className="pt-4 flex gap-4">
                  <button 
                    type="button" 
                    onClick={() => setIsCreating(false)}
                    className="flex-1 py-4 bg-zinc-900 text-zinc-500 rounded-2xl font-black uppercase text-[10px] tracking-widest"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    disabled={isSaving || !newGroupName}
                    className="flex-1 py-4 bg-white text-black rounded-2xl font-black uppercase text-[10px] tracking-widest hover:scale-105 active:scale-95 disabled:opacity-50"
                  >
                    {isSaving ? "A Criar..." : "Criar Grupo"}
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
