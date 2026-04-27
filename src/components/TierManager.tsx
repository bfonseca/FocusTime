
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, Search, Edit2, Trash2, Copy, Check, X, Shield, 
  Clock, Zap, AlertCircle, Loader2, ChevronRight, Save,
  Users
} from 'lucide-react';
import { cn } from '../lib/utils';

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
        throw new Error(data.error || 'Erro ao guardar tier');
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
    if (!confirm('Deseja realmente remover/desativar este tier?')) return;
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
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="relative flex-1 w-full max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={18} />
          <input 
            type="text"
            placeholder="Procurar tiers..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-white/20 transition-all"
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
          className="px-6 py-3 bg-white text-black rounded-2xl font-black uppercase text-xs tracking-widest flex items-center gap-2 hover:scale-105 transition-transform"
        >
          <Plus size={18} />
          Novo Tier
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-48 bg-zinc-900/50 animate-pulse rounded-[32px] border border-zinc-800" />
          ))
        ) : filteredTiers.map(tier => (
          <motion.div 
            layout
            key={tier.id}
            className={cn(
              "p-8 bg-zinc-950 border rounded-[32px] group transition-all relative overflow-hidden",
              tier.is_active ? "border-zinc-800" : "border-red-900/30 opacity-60"
            )}
          >
            {!tier.is_active && (
              <div className="absolute top-4 right-4 px-2 py-1 bg-red-500 text-[8px] font-black uppercase tracking-widest rounded-lg text-white">
                Desativado
              </div>
            )}
            
            <div className="flex items-start justify-between mb-6">
              <div 
                className="p-4 bg-zinc-900 rounded-2xl group-hover:scale-110 transition-transform border border-zinc-800"
                style={{ borderColor: tier.icon_color + '40' }}
              >
                <Shield style={{ color: tier.icon_color || '#FFFFFF' }} size={24} />
              </div>
              <div className="flex gap-2 text-zinc-500">
                <button 
                  onClick={() => handleDuplicate(tier.id)}
                  className="p-2 hover:bg-white/10 rounded-xl transition-colors hover:text-white"
                  title="Duplicar"
                >
                  <Copy size={16} />
                </button>
                <button 
                  onClick={() => setEditingTier(tier)}
                  className="p-2 hover:bg-white/10 rounded-xl transition-colors hover:text-white"
                  title="Editar"
                >
                  <Edit2 size={16} />
                </button>
                <button 
                  onClick={() => handleDelete(tier.id)}
                  className="p-2 hover:bg-red-500/10 rounded-xl transition-colors hover:text-red-500"
                  title="Remover"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-white uppercase tracking-widest text-sm italic">{tier.name}</h3>
                  <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-zinc-900 text-zinc-500 border border-zinc-800">{tier.account_type}</span>
                </div>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-tighter">{tier.slug}</p>
              </div>
              
              <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                {tier.description || 'Sem descrição definida.'}
              </p>

              <div className="pt-4 border-t border-zinc-900 grid grid-cols-2 gap-2 mt-4 text-zinc-500">
                <div className="flex flex-col">
                  <span className="text-[10px] font-black uppercase">Mensal:</span>
                  <span className="text-[10px] font-black text-white">{tier.price}€</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-black uppercase">Anual:</span>
                  <span className="text-[10px] font-black text-white">{tier.price_yearly}€</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-500">
                  <Clock size={12} />
                  <span className="text-[10px] font-black uppercase">{tier.timer_limit} Timers</span>
                </div>
                <div className={cn("flex items-center gap-2", tier.has_groups ? "text-blue-500" : "text-zinc-700 strike-through")}>
                  <Plus size={12} />
                  <span className="text-[10px] font-black uppercase">{tier.group_limit} Grupos</span>
                </div>
                <div className="flex items-center gap-2 text-amber-500">
                  <Users size={12} />
                  <span className="text-[10px] font-black uppercase">{tier.participant_limit} Users</span>
                </div>
                <div className="flex items-center gap-2 text-primary">
                  <Zap size={12} />
                  <span className="text-[10px] font-black uppercase">
                    limite por mês: {tier.restrict_modifications ? tier.timer_cadence_seconds : 'Sem Limite'}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Editor Modal */}
      <AnimatePresence>
        {editingTier && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/90 backdrop-blur-sm"
              onClick={() => setEditingTier(null)}
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-3xl bg-zinc-950 border border-zinc-800 rounded-[40px] overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 flex justify-between items-center border-b border-zinc-900">
                <div>
                  <h3 className="font-black text-white uppercase tracking-widest text-sm italic">
                    {editingTier.id ? 'Editar Tier' : 'Novo Tier'}
                  </h3>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-1">Configuração de Limites e Permissões Avançadas</p>
                </div>
                <button onClick={() => setEditingTier(null)} className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-8 space-y-8 overflow-y-auto custom-scrollbar">
                {error && (
                  <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-2xl flex items-center gap-3 text-red-500 text-xs font-bold animate-shake">
                    <AlertCircle size={18} />
                    {error}
                  </div>
                )}
                <div className="grid grid-cols-2 md:grid-cols-12 gap-6">
                  <div className="md:col-span-4 space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Nome do Tier</label>
                    <input 
                      required
                      type="text"
                      value={editingTier.name || ''}
                      onChange={(e) => setEditingTier({...editingTier, name: e.target.value})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none"
                    />
                  </div>
                  <div className="md:col-span-4 space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Identificador (SLUG)</label>
                    <input 
                      required
                      type="text"
                      value={editingTier.slug || ''}
                      onChange={(e) => setEditingTier({...editingTier, slug: e.target.value.toUpperCase()})}
                      placeholder="EX: GRATUITO"
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Preço Mensal (€)</label>
                    <input 
                      required
                      type="number"
                      step="0.01"
                      value={editingTier.price ?? 0}
                      onChange={(e) => setEditingTier({...editingTier, price: Number(e.target.value)})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Preço Anual (€)</label>
                    <input 
                      required
                      type="number"
                      step="0.01"
                      value={editingTier.price_yearly ?? 0}
                      onChange={(e) => setEditingTier({...editingTier, price_yearly: Number(e.target.value)})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Tipo de Conta Destino</label>
                    <select 
                      value={editingTier.account_type || 'INDIVIDUAL'}
                      onChange={(e) => setEditingTier({...editingTier, account_type: e.target.value as any})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs outline-none"
                    >
                      <option value="INDIVIDUAL">Individual</option>
                      <option value="COMPANY">Empresa / Business</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Cor do Icon (HEX / CSS)</label>
                    <div className="flex gap-2">
                      <input 
                        type="color"
                        value={editingTier.icon_color || '#FFFFFF'}
                        onChange={(e) => setEditingTier({...editingTier, icon_color: e.target.value})}
                        className="w-12 h-10 bg-zinc-900 border border-zinc-800 rounded-xl cursor-pointer p-1"
                      />
                      <input 
                        type="text"
                        value={editingTier.icon_color || '#FFFFFF'}
                        onChange={(e) => setEditingTier({...editingTier, icon_color: e.target.value})}
                        className="flex-1 px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Descrição Comercial</label>
                  <textarea 
                    value={editingTier.description || ''}
                    onChange={(e) => setEditingTier({...editingTier, description: e.target.value})}
                    rows={2}
                    className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Limite Timers</label>
                    <input 
                      type="number"
                      value={editingTier.timer_limit || 0}
                      onChange={(e) => setEditingTier({...editingTier, timer_limit: Number(e.target.value)})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Limite Grupos</label>
                    <input 
                      type="number"
                      value={editingTier.group_limit || 0}
                      onChange={(e) => setEditingTier({...editingTier, group_limit: Number(e.target.value)})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Limite Users</label>
                    <input 
                      type="number"
                      value={editingTier.participant_limit || 0}
                      onChange={(e) => setEditingTier({...editingTier, participant_limit: Number(e.target.value)})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Limite Missões</label>
                    <input 
                      type="number"
                      value={editingTier.mission_limit || 0}
                      onChange={(e) => setEditingTier({...editingTier, mission_limit: Number(e.target.value)})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-3 space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Cadência de Alterações</label>
                    <input 
                      type="number"
                      value={editingTier.timer_cadence_seconds || 1}
                      onChange={(e) => setEditingTier({...editingTier, timer_cadence_seconds: Number(e.target.value)})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none"
                    />
                    <p className="text-[8px] text-zinc-500 font-bold uppercase italic">Nº de vezes que pode alterar definições</p>
                  </div>
                  <div className="md:col-span-3 space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Restringir Comportamento</label>
                    <select 
                      value={editingTier.restrict_modifications ? 'yes' : 'no'}
                      onChange={(e) => setEditingTier({...editingTier, restrict_modifications: e.target.value === 'yes'})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs outline-none appearance-none font-bold"
                    >
                      <option value="no">Não (Permitir Edição)</option>
                      <option value="yes">Sim (Bloquear Alterações)</option>
                    </select>
                  </div>
                  <div className="md:col-span-3 space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Acesso Grupos</label>
                    <select 
                      value={editingTier.has_groups ? 'yes' : 'no'}
                      onChange={(e) => setEditingTier({...editingTier, has_groups: e.target.value === 'yes'})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs outline-none appearance-none"
                    >
                      <option value="yes">Sim</option>
                      <option value="no">Não</option>
                    </select>
                  </div>
                  <div className="md:col-span-3 space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Acesso Missões</label>
                    <select 
                      value={editingTier.has_missions ? 'yes' : 'no'}
                      onChange={(e) => setEditingTier({...editingTier, has_missions: e.target.value === 'yes'})}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs outline-none appearance-none"
                    >
                      <option value="yes">Sim</option>
                      <option value="no">Não</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Estado de Venda</label>
                  <select 
                    value={editingTier.is_active ? 'active' : 'inactive'}
                    onChange={(e) => setEditingTier({...editingTier, is_active: e.target.value === 'active'})}
                    className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none appearance-none"
                  >
                    <option value="active">Disponível para Atribuição</option>
                    <option value="inactive">Descontinuado (Apenas Legacy)</option>
                  </select>
                </div>

                <div className="pt-2 flex gap-4">
                  <button 
                    type="button"
                    onClick={() => setEditingTier(null)}
                    className="flex-1 px-6 py-4 bg-zinc-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-zinc-800 transition-all border border-zinc-800"
                  >
                    Cancelar
                  </button>
                  <button 
                    disabled={isSaving}
                    type="submit"
                    className="flex-1 px-6 py-4 bg-white text-black rounded-2xl font-black uppercase text-xs tracking-widest hover:scale-105 transition-all flex items-center justify-center gap-2"
                  >
                    {isSaving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                    {editingTier.id ? 'Confirmar Edição' : 'Gerar Novo Tier'}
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

