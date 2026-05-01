
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, Search, Edit2, Trash2, Copy, Check, X, Shield, 
  Clock, Zap, AlertCircle, Loader2, ChevronRight, Save,
  Users, LayoutDashboard
} from 'lucide-react';
import { cn } from '../lib/utils';
import { useI18n } from '../lib/i18n';

interface Tier {
  id: string;
  name: string;
  slug: string;
  description: string;
  timer_limit: number;
  group_limit: number;
  participant_limit: number;
  mission_limit: number;
  timer_cadence_seconds: number;
  can_delete_timers: boolean;
  can_delete_groups: boolean;
  account_type: 'INDIVIDUAL' | 'COMPANY';
  icon_color: string;
  has_groups: boolean;
  has_missions: boolean;
  restrict_modifications: boolean;
  price: number;
  price_yearly: number;
  feature_flags: any;
  is_active: boolean;
}

export function TierManager() {
  const { t } = useI18n();
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingTier, setEditingTier] = useState<Partial<Tier> | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTiers();
  }, []);

  const fetchTiers = async () => {
    try {
      const res = await fetch('/api/admin/tiers', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('focustime_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTiers(data);
      }
    } catch (err) {
      console.error('Failed to fetch tiers', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTier) return;
    setIsSaving(true);
    setError(null);

    try {
      const method = editingTier.id ? 'PUT' : 'POST';
      const url = editingTier.id ? `/api/admin/tiers/${editingTier.id}` : '/api/admin/tiers';
      
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('focustime_token')}`
        },
        body: JSON.stringify(editingTier)
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || t('tier_err_save'));
      }

      fetchTiers();
      setEditingTier(null);
    } catch (err: any) {
      setError(err.message);
      console.error('Failed to save tier', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('tier_confirm_purge'))) return;
    try {
      const res = await fetch(`/api/admin/tiers/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('focustime_token')}` }
      });
      if (res.ok) fetchTiers();
    } catch (err) {
      console.error('Failed to delete tier', err);
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/tiers/${id}/duplicate`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('focustime_token')}` }
      });
      if (res.ok) {
        const duplicated = await res.json();
        setEditingTier(duplicated); // Open editing immediately
        fetchTiers();
      }
    } catch (err) {
      console.error('Failed to duplicate tier', err);
    }
  };

  const filteredTiers = tiers.filter(t => 
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.slug.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="relative flex-1 w-full max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600" size={16} />
          <input 
            type="text"
            placeholder={t('tier_search_placeholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-black/40 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white focus:border-neon-blue outline-none transition-all placeholder:text-zinc-700"
          />
        </div>
        <button 
          onClick={() => setEditingTier({ 
            name: '', 
            slug: '', 
            description: '', 
            timer_limit: 10, 
            group_limit: 5,
            participant_limit: 10,
            mission_limit: 5,
            timer_cadence_seconds: 1,
            can_delete_timers: true,
            can_delete_groups: false,
            account_type: 'INDIVIDUAL',
            icon_color: '#FFFFFF',
            has_groups: true,
            has_missions: true,
            restrict_modifications: false,
            price: 0,
            price_yearly: 0,
            is_active: true 
          })}
          className="px-8 py-4 bg-neon-flow text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-3 hover:scale-105 transition-all shadow-[0_0_20px_rgba(147,51,234,0.3)] italic"
        >
          <Plus size={18} />
          {t('tier_new_protocol')}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-64 bg-white/5 animate-pulse rounded-[40px] border border-white/5" />
          ))
        ) : filteredTiers.map(tier => (
          <motion.div 
            layout
            key={tier.id}
            className={cn(
              "p-8 glass-card group transition-all relative overflow-hidden flex flex-col border",
              tier.is_active ? "border-white/5 hover:border-white/20" : "border-red-500/20 opacity-60 grayscale"
            )}
          >
            {/* Scanline Effect */}
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            
            {!tier.is_active && (
              <div className="absolute top-6 right-6 px-2 py-1 bg-red-500/10 border border-red-500/20 text-[8px] font-black uppercase tracking-widest rounded-lg text-red-500">
                {t('tier_status_offline')}
              </div>
            )}
            
            <div className="flex items-start justify-between mb-8">
              <div 
                className="p-5 bg-white/5 rounded-2xl group-hover:scale-110 transition-transform border border-white/10 shadow-inner"
                style={{ borderColor: tier.icon_color + '30' }}
              >
                <Shield style={{ color: tier.icon_color || '#FFFFFF' }} size={24} className="drop-shadow-[0_0_8px_currentColor]" />
              </div>
              <div className="flex gap-2 opacity-40 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => handleDuplicate(tier.id)}
                  className="p-2.5 hover:bg-white/10 rounded-xl transition-all text-zinc-500 hover:text-neon-blue"
                  title="Duplicate Node"
                >
                  <Copy size={16} />
                </button>
                <button 
                  onClick={() => setEditingTier(tier)}
                  className="p-2.5 hover:bg-white/10 rounded-xl transition-all text-zinc-500 hover:text-white"
                  title="Modify Protocol"
                >
                  <Edit2 size={16} />
                </button>
                <button 
                  onClick={() => handleDelete(tier.id)}
                  className="p-2.5 hover:bg-red-500/10 rounded-xl transition-all text-zinc-500 hover:text-red-500"
                  title="Purge Node"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            <div className="space-y-6 flex-1 flex flex-col">
              <div>
                <div className="flex items-center gap-3">
                  <h3 className="font-black text-white uppercase tracking-[0.2em] text-sm italic group-hover:text-neon-blue transition-colors underline decoration-neon-blue/0 group-hover:decoration-neon-blue/40 decoration-2 underline-offset-4">{tier.name}</h3>
                  <span className="text-[8px] font-black px-2 py-0.5 rounded-md bg-white/5 text-zinc-500 border border-white/10 uppercase tracking-widest">{tier.account_type}</span>
                </div>
                <p className="text-[9px] font-black text-neon-purple uppercase tracking-[0.3em] mt-1 italic">{tier.slug}</p>
              </div>
              
              <p className="text-xs text-zinc-500 line-clamp-3 leading-relaxed font-medium">
                {tier.description || 'System description undefined.'}
              </p>

              <div className="pt-6 border-t border-white/5 grid grid-cols-2 gap-y-4 gap-x-2 mt-auto">
                <div className="flex flex-col">
                  <span className="text-[9px] font-black uppercase text-zinc-600 tracking-widest">{t('tier_pricing_monthly')}</span>
                  <span className="text-sm font-black text-white italic">{tier.price}€</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[9px] font-black uppercase text-zinc-600 tracking-widest">{t('tier_pricing_yearly')}</span>
                  <span className="text-sm font-black text-white italic">{tier.price_yearly}€</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-neon-emerald" />
                  <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">{tier.timer_limit} {t('tier_blocks_limit')}</span>
                </div>
                <div className={cn("flex items-center gap-2.5", tier.has_groups ? "opacity-100" : "opacity-30")}>
                  <div className="w-1.5 h-1.5 rounded-full bg-neon-blue" />
                  <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">{tier.group_limit} {t('tier_clusters_limit')}</span>
                </div>
                <div className="flex items-center gap-2.5">
                   <div className="w-1.5 h-1.5 rounded-full bg-neon-purple text-neon-purple" />
                  <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">{tier.participant_limit} {t('tier_nodes_limit')}</span>
                </div>
                <div className="flex items-center gap-2.5">
                   <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">{tier.mission_limit} {t('tier_flows_limit')}</span>
                </div>
              </div>
            </div>

            <div className="mt-8 flex items-center justify-between text-[8px] font-black uppercase tracking-[0.3em] text-zinc-700 italic border-t border-white/5 pt-4">
               <span>SYS_VERSION 4.0</span>
               <div className="flex items-center gap-1 text-neon-emerald">
                  <div className="w-1 h-1 rounded-full bg-neon-emerald animate-pulse" />
                  ENCRYPTED
               </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Editor Modal */}
      <AnimatePresence>
        {editingTier && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-abyss/80 backdrop-blur-2xl"
              onClick={() => setEditingTier(null)}
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-4xl glass-surface border border-white/10 rounded-[48px] overflow-hidden flex flex-col max-h-[90vh] shadow-[0_0_100px_rgba(0,0,0,0.5)]"
            >
              <div className="p-10 flex justify-between items-center border-b border-white/5 bg-white/5">
                <div>
                  <h3 className="font-black text-white uppercase tracking-[0.3em] text-lg italic">
                    {editingTier.id ? 'Modify Protocol' : 'Deploy New Tier'}
                  </h3>
                  <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mt-2 italic">Infrastructure Parameters & Permission Matrix</p>
                </div>
                <button onClick={() => setEditingTier(null)} className="w-12 h-12 flex items-center justify-center hover:bg-white/5 rounded-2xl transition-all border border-white/10 text-white shadow-inner">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-10 space-y-10 overflow-y-auto custom-scrollbar bg-black/20">
                {error && (
                  <div className="p-5 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-4 text-red-500 text-[10px] font-black uppercase tracking-widest italic animate-shake">
                    <AlertCircle size={20} />
                    SYSTEM_ERR: {error}
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                  <div className="md:col-span-5 space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 ml-1 italic">Protocol Name</label>
                    <input 
                      required
                      type="text"
                      value={editingTier.name || ''}
                      onChange={(e) => setEditingTier({...editingTier, name: e.target.value})}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white focus:border-neon-blue outline-none transition-all"
                    />
                  </div>
                  <div className="md:col-span-4 space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 ml-1 italic">System ID (Slug)</label>
                    <input 
                      required
                      type="text"
                      value={editingTier.slug || ''}
                      onChange={(e) => setEditingTier({...editingTier, slug: e.target.value.toUpperCase()})}
                      placeholder="EX: PRO_GLOBAL"
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-neon-purple outline-none focus:border-neon-purple uppercase transition-all"
                    />
                  </div>
                  <div className="md:col-span-3 space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 ml-1 italic">Aura Color</label>
                    <div className="flex gap-3">
                      <input 
                        type="color"
                        value={editingTier.icon_color || '#FFFFFF'}
                        onChange={(e) => setEditingTier({...editingTier, icon_color: e.target.value})}
                        className="w-16 h-[54px] bg-black/40 border border-white/10 rounded-2xl cursor-pointer p-2 transition-all hover:border-white/30"
                      />
                      <input 
                        type="text"
                        value={editingTier.icon_color || '#FFFFFF'}
                        onChange={(e) => setEditingTier({...editingTier, icon_color: e.target.value})}
                        className="flex-1 bg-black/40 border border-white/10 rounded-2xl px-4 py-4 text-[10px] font-mono text-zinc-400 outline-none focus:border-white/30 transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 ml-1 italic">Pricing Strategy</label>
                    <div className="grid grid-cols-2 gap-6">
                      <div className="bg-black/40 border border-white/10 p-5 rounded-3xl group transition-all focus-within:border-neon-blue">
                         <span className="text-[9px] font-black uppercase text-zinc-600 mb-2 block tracking-widest">Monthly Feed</span>
                         <div className="flex items-center gap-2">
                           <span className="text-zinc-600 font-black">€</span>
                           <input 
                            required
                            type="number"
                            step="0.01"
                            value={editingTier.price ?? 0}
                            onChange={(e) => setEditingTier({...editingTier, price: Number(e.target.value)})}
                            className="w-full bg-transparent border-none text-2xl font-black italic text-white outline-none"
                          />
                         </div>
                      </div>
                      <div className="bg-black/40 border border-white/10 p-5 rounded-3xl group transition-all focus-within:border-neon-emerald">
                         <span className="text-[9px] font-black uppercase text-zinc-600 mb-2 block tracking-widest">Yearly Cycle</span>
                         <div className="flex items-center gap-2">
                           <span className="text-zinc-600 font-black">€</span>
                           <input 
                            required
                            type="number"
                            step="0.01"
                            value={editingTier.price_yearly ?? 0}
                            onChange={(e) => setEditingTier({...editingTier, price_yearly: Number(e.target.value)})}
                            className="w-full bg-transparent border-none text-2xl font-black italic text-white outline-none"
                          />
                         </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                     <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 ml-1 italic">Node Structure</label>
                     <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <select 
                            value={editingTier.account_type || 'INDIVIDUAL'}
                            onChange={(e) => setEditingTier({...editingTier, account_type: e.target.value as any})}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-[10px] font-black uppercase tracking-widest text-zinc-400 cursor-pointer outline-none hover:border-white/20 transition-all h-[78px]"
                          >
                            <option value="INDIVIDUAL">INDIVIDUAL_NODE</option>
                            <option value="COMPANY">ENTITY_HUB</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <select 
                            value={editingTier.is_active ? 'active' : 'inactive'}
                            onChange={(e) => setEditingTier({...editingTier, is_active: e.target.value === 'active'})}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-[10px] font-black uppercase tracking-widest cursor-pointer outline-none hover:border-white/20 transition-all h-[78px]"
                          >
                            <option value="active" className="text-neon-emerald">NODE_ONLINE</option>
                            <option value="inactive" className="text-red-500">LEGACY_ONLY</option>
                          </select>
                        </div>
                     </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 ml-1 italic">Protocol Briefing</label>
                  <textarea 
                    value={editingTier.description || ''}
                    onChange={(e) => setEditingTier({...editingTier, description: e.target.value})}
                    rows={2}
                    className="w-full bg-black/40 border border-white/10 rounded-3xl px-5 py-4 text-xs font-medium text-zinc-400 focus:border-white/30 outline-none transition-all resize-none leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  {[
                    { label: 'BLOCK_LIMIT (TIMERS)', key: 'timer_limit', icon: Clock, color: 'text-neon-emerald' },
                    { label: 'CLUSTER_LIMIT (GROUPS)', key: 'group_limit', icon: LayoutDashboard, color: 'text-neon-blue' },
                    { label: 'NODE_LIMIT (USERS)', key: 'participant_limit', icon: Users, color: 'text-neon-purple' },
                    { label: 'FLOW_LIMIT (MISSIONS)', key: 'mission_limit', icon: Zap, color: 'text-amber-500' },
                  ].map((field) => (
                    <div key={field.key} className="bg-black/60 border border-white/5 p-6 rounded-[32px] group hover:border-white/20 transition-all">
                       <label className="text-[8px] font-black uppercase tracking-widest text-zinc-600 block mb-3 italic">{field.label}</label>
                       <div className="flex items-center gap-3">
                          <field.icon size={20} className={field.color} />
                          <input 
                            type="number"
                            value={(editingTier as any)[field.key] || 0}
                            onChange={(e) => setEditingTier({...editingTier, [field.key]: Number(e.target.value)})}
                            className="w-full bg-transparent border-none text-2xl font-black italic text-white outline-none"
                          />
                       </div>
                    </div>
                  ))}
                </div>

                {/* Advanced Permissions */}
                <div className="pt-6 border-t border-white/5">
                   <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500 mb-8 italic">Permission Matrix Protocols</h4>
                   <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                      <div className="space-y-4">
                         <div className="flex items-center justify-between px-2">
                           <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Dynamic Modification</span>
                           <div className="w-2 h-2 rounded-full bg-neon-blue animate-pulse" />
                         </div>
                         <select 
                            value={editingTier.restrict_modifications ? 'yes' : 'no'}
                            onChange={(e) => setEditingTier({...editingTier, restrict_modifications: e.target.value === 'yes'})}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-[10px] font-black uppercase tracking-widest text-zinc-400 outline-none transition-all"
                          >
                            <option value="no">UNRESTRICTED_ACCESS</option>
                            <option value="yes">STRICT_LOCKDOWN</option>
                          </select>
                      </div>

                      <div className="space-y-4">
                         <div className="flex items-center justify-between px-2">
                           <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Group Architecture</span>
                           <div className="w-2 h-2 rounded-full bg-neon-purple animate-pulse" />
                         </div>
                         <select 
                            value={editingTier.has_groups ? 'yes' : 'no'}
                            onChange={(e) => setEditingTier({...editingTier, has_groups: e.target.value === 'yes'})}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-[10px] font-black uppercase tracking-widest text-zinc-400 outline-none transition-all"
                          >
                            <option value="yes">MODULE_ENABLED</option>
                            <option value="no">MODULE_LOCKED</option>
                          </select>
                      </div>

                      <div className="space-y-4">
                         <div className="flex items-center justify-between px-2">
                           <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Mission Pipeline</span>
                           <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                         </div>
                         <select 
                            value={editingTier.has_missions ? 'yes' : 'no'}
                            onChange={(e) => setEditingTier({...editingTier, has_missions: e.target.value === 'yes'})}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-[10px] font-black uppercase tracking-widest text-zinc-400 outline-none transition-all"
                          >
                            <option value="yes">PIPELINE_ACTIVE</option>
                            <option value="no">PIPELINE_INACTIVE</option>
                          </select>
                      </div>
                   </div>
                </div>

                <div className="pt-10 flex gap-6">
                  <button 
                    type="button"
                    onClick={() => setEditingTier(null)}
                    className="flex-1 px-8 h-18 bg-white/5 text-zinc-500 rounded-3xl font-black uppercase text-[10px] tracking-[0.3em] hover:bg-white/10 hover:text-white transition-all border border-white/10 italic"
                  >
                    {t('tier_abort_changes')}
                  </button>
                  <button 
                    disabled={isSaving}
                    type="submit"
                    className="flex-1 px-8 h-18 bg-neon-flow text-white rounded-3xl font-black uppercase text-[10px] tracking-[0.3em] hover:scale-[1.02] transition-all flex items-center justify-center gap-4 shadow-[0_0_50px_rgba(147,51,234,0.3)] italic"
                  >
                    {isSaving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                    {editingTier.id ? t('tier_commit_protocol') : t('tier_deploy_protocol')}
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

