
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, Plus, Search, Mail, Phone, Briefcase, 
  Trash2, Edit2, Check, X, Camera, MoreVertical,
  CheckSquare, Square, Loader2, Lock
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { getTierLimits } from '../types/tiers';

interface Participant {
  id: string;
  name: string;
  photo_url: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  joined_at: string;
}

export function ParticipantsManager() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState<Participant | null>(null);

  const limits = getTierLimits(user?.userType, user?.tier, user?.tier_info);
  const atParticipantLimit = participants.length >= limits.maxParticipants && !['ADMIN', 'SUPERADMIN'].includes(user?.role || '');
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    photo_url: '',
    role: '',
    email: '',
    phone: ''
  });

  useEffect(() => {
    fetchParticipants();
  }, []);

  const fetchParticipants = async () => {
    try {
      const res = await fetch('/api/participants', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('focustime_token')}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setParticipants(data);
      }
    } catch (err) {
      console.error('Failed to fetch participants', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;

    try {
      const method = editingParticipant ? 'PUT' : 'POST';
      const url = editingParticipant ? `/api/participants/${editingParticipant.id}` : '/api/participants';
      
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('focustime_token')}`
        },
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        fetchParticipants();
        closeModal();
      }
    } catch (err) {
      console.error('Failed to save participant', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('confirm_delete') || 'Tem a certeza?')) return;
    try {
      const res = await fetch(`/api/participants/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('focustime_token')}`
        }
      });
      if (res.ok) fetchParticipants();
    } catch (err) {
      console.error('Failed to delete', err);
    }
  };

  const handleDeleteBatch = async (all: boolean = false) => {
    const confirmMsg = all ? t('confirm_delete_all') : t('confirm_delete_selected');
    if (!confirm(confirmMsg || 'Tem a certeza?')) return;

    try {
      const res = await fetch('/api/participants/delete-batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('focustime_token')}`
        },
        body: JSON.stringify({
          ids: all ? [] : Array.from(selectedIds),
          all
        })
      });

      if (res.ok) {
        fetchParticipants();
        setSelectedIds(new Set());
      }
    } catch (err) {
      console.error('Failed to delete batch', err);
    }
  };

  const openModal = (participant: Participant | null = null) => {
    if (participant) {
      setEditingParticipant(participant);
      setFormData({
        name: participant.name,
        photo_url: participant.photo_url || '',
        role: participant.role || '',
        email: participant.email || '',
        phone: participant.phone || ''
      });
    } else {
      setEditingParticipant(null);
      setFormData({ name: '', photo_url: '', role: '', email: '', phone: '' });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingParticipant(null);
  };

  const toggleSelection = (id: string) => {
    const newSelection = new Set(selectedIds);
    if (newSelection.has(id)) newSelection.delete(id);
    else newSelection.add(id);
    setSelectedIds(newSelection);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredParticipants.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredParticipants.map(p => p.id)));
    }
  };

  const filteredParticipants = participants.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.role?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) return <div className="flex justify-center p-20"><Loader2 className="animate-spin text-zinc-500" /></div>;


  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-white/5">
        <div className="relative flex-1 max-w-md group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600 group-focus-within:text-neon-blue transition-colors" size={18} />
          <input 
            type="text"
            placeholder={t('participants_list_nodes')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-4 bg-black/40 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white outline-none focus:border-neon-blue transition-all italic placeholder:text-zinc-700"
          />
        </div>

        <div className="flex items-center gap-3">
          {selectedIds.size > 0 && (
            <motion.button
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              onClick={() => handleDeleteBatch(false)}
              className="px-5 py-4 bg-red-500/10 text-red-500 border border-red-500/20 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-3 hover:bg-red-500/20 transition-all italic"
            >
              <Trash2 size={16} />
              {t('participants_purge_selected')} ({selectedIds.size})
            </motion.button>
          )}
          
          {participants.length > 0 && (
            <button 
              onClick={() => handleDeleteBatch(true)}
              className="px-5 py-4 text-zinc-600 hover:text-red-500 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all italic"
            >
              {t('participants_purge_all')}
            </button>
          )}

          <button 
            onClick={() => openModal()}
            disabled={atParticipantLimit}
            className={cn(
              "px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] flex items-center gap-3 transition-all active:scale-95 italic border",
              atParticipantLimit
                ? "bg-white/5 text-zinc-700 border-white/5 cursor-not-allowed"
                : "bg-neon-flow text-white border-white/10 shadow-[0_0_20px_rgba(147,51,234,0.3)] hover:scale-105"
            )}
          >
            {atParticipantLimit ? <Lock size={18} /> : <Plus size={18} />}
            {t('participants_new_node')}
            {atParticipantLimit && <span className="ml-1 opacity-50">({participants.length}/{limits.maxParticipants})</span>}
          </button>
        </div>
      </div>

      {/* Stats & Select All */}
      {filteredParticipants.length > 0 && (
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-6">
            <button 
              onClick={toggleSelectAll}
              className="flex items-center gap-3 text-[9px] font-black uppercase tracking-[0.3em] text-zinc-600 hover:text-neon-blue transition-colors italic"
            >
              <div className={cn(
                "w-4 h-4 rounded border flex items-center justify-center transition-all",
                selectedIds.size === filteredParticipants.length ? "bg-neon-blue border-neon-blue text-black" : "border-white/20 bg-white/5"
              )}>
                {selectedIds.size === filteredParticipants.length ? <Check size={12} /> : null}
              </div>
              {selectedIds.size === filteredParticipants.length ? t('participants_unselect_all') : t('participants_select_all')}
            </button>
            <div className="w-1.5 h-1.5 rounded-full bg-zinc-800" />
            <span className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-600 italic">
              {t('participants_total_nodes')}: <span className="text-white">{filteredParticipants.length}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-neon-emerald animate-pulse">
            <div className="w-1 h-1 rounded-full bg-neon-emerald" />
            <span className="text-[8px] font-black uppercase tracking-[0.4em] italic">Network Secure</span>
          </div>
        </div>
      )}

      {/* Participants Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredParticipants.map(participant => (
          <motion.div
            layout
            key={participant.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className={cn(
              "p-8 glass-card border group transition-all relative overflow-hidden flex flex-col",
              selectedIds.has(participant.id) ? "border-neon-blue bg-neon-blue/5" : "border-white/5 hover:border-white/20"
            )}
          >
             {/* Scanline Effect on hover */}
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

            {/* Selection Checkbox */}
            <div 
              className="absolute top-6 right-6 z-10 cursor-pointer"
              onClick={() => toggleSelection(participant.id)}
            >
              {selectedIds.has(participant.id) ? (
                <div className="w-6 h-6 bg-neon-blue rounded-lg flex items-center justify-center text-black shadow-[0_0_15px_rgba(59,130,246,0.5)]">
                  <Check size={14} />
                </div>
              ) : (
                <div className="w-6 h-6 bg-white/5 border border-white/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all hover:border-white/40" />
              )}
            </div>

            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 bg-white/10 rounded-3xl mb-6 overflow-hidden flex items-center justify-center relative border border-white/10 shadow-inner group-hover:scale-110 transition-transform duration-500">
                {participant.photo_url ? (
                  <img src={participant.photo_url} alt={participant.name} className="w-full h-full object-cover" />
                ) : (
                  <Users size={32} className="text-zinc-600" />
                )}
                {/* Aura shadow when selected */}
                {selectedIds.has(participant.id) && <div className="absolute inset-0 bg-neon-blue/20 animate-pulse" />}
              </div>

              <h3 className="font-black text-lg mb-2 text-white italic tracking-tight">{participant.name}</h3>
              {participant.role && (
                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neon-purple italic mb-6 shadow-inner px-3 py-1 bg-white/5 rounded-full border border-white/5">{participant.role}</p>
              )}

              <div className="space-y-3 w-full pt-6 border-t border-white/5 mt-auto">
                {participant.email && (
                  <div className="flex items-center gap-3 text-[10px] text-zinc-500 justify-center font-medium italic group-hover:text-zinc-300 transition-colors">
                    <Mail size={12} className="shrink-0 text-neon-blue" />
                    <span className="truncate">{participant.email}</span>
                  </div>
                )}
                {participant.phone && (
                  <div className="flex items-center gap-3 text-[10px] text-zinc-500 justify-center font-medium italic group-hover:text-zinc-300 transition-colors">
                    <Phone size={12} className="shrink-0 text-neon-purple" />
                    <span>{participant.phone}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 mt-8 opacity-0 group-hover:opacity-100 transition-all transform group-hover:translate-y-0 translate-y-4">
                <button 
                  onClick={() => openModal(participant)}
                  className="p-3 bg-white/5 hover:bg-white/10 rounded-xl transition-all border border-white/10 text-zinc-500 hover:text-white"
                >
                  <Edit2 size={16} />
                </button>
                <button 
                  onClick={() => handleDelete(participant.id)}
                  className="p-3 bg-white/5 hover:bg-red-500/10 rounded-xl transition-all border border-white/10 text-zinc-500 hover:text-red-500"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </motion.div>
        ))}

        {filteredParticipants.length === 0 && (
          <div className="col-span-full py-32 glass-card border-2 border-dashed border-white/5 flex flex-col items-center justify-center text-zinc-700 bg-white/[0.02]">
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
               <Users size={40} className="opacity-20" />
            </div>
            <p className="font-black uppercase tracking-[0.4em] text-[10px] italic leading-loose text-center">
              {t('participants_empty_title')}<br/>
              {t('participants_empty_desc')}
            </p>
          </div>
        )}
      </div>

      {/* Modal Form */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-6 lg:p-12 overflow-hidden">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-abyss/80 backdrop-blur-2xl"
              onClick={closeModal}
            />
            
            <motion.div
              layoutId="modal"
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="relative w-full max-w-2xl glass-surface border border-white/10 rounded-[48px] shadow-[0_0_100px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col"
            >
              <div className="p-12 border-b border-white/5 flex justify-between items-center bg-white/5">
                <div className="flex items-center gap-6">
                  <div className="w-16 h-16 bg-black/40 border border-white/10 rounded-3xl flex items-center justify-center text-neon-blue shadow-inner">
                    {editingParticipant ? <Edit2 size={28} /> : <Plus size={28} />}
                  </div>
                  <div>
                    <h2 className="text-3xl font-black uppercase tracking-[0.1em] text-white italic underline decoration-neon-blue decoration-4 underline-offset-4">
                       {editingParticipant ? t('participants_rearrange') : t('participants_expand_network')}
                    </h2>
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] italic mt-3">{t('participants_sync_desc')}</p>
                  </div>
                </div>
                <button onClick={closeModal} className="w-14 h-14 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl flex items-center justify-center text-zinc-600 hover:text-white transition-all group">
                  <X size={24} className="group-hover:rotate-90 transition-transform duration-300" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-12 space-y-10 bg-black/20 overflow-y-auto custom-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">{t('participants_label_name')}*</label>
                    <input 
                      required
                      type="text" 
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-sm font-black text-white italic outline-none focus:border-neon-blue transition-all"
                      placeholder="Ex: João Silva"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">{t('participants_label_role')}</label>
                    <input 
                      type="text" 
                      value={formData.role}
                      onChange={e => setFormData({...formData, role: e.target.value})}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-sm font-black text-neon-purple italic outline-none focus:border-neon-purple transition-all"
                      placeholder="Ex: Designer UX Operacional"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">{t('participants_label_avatar')}</label>
                  <div className="flex gap-6">
                    <div className="w-20 h-20 bg-black/60 rounded-3xl border-2 border-dashed border-white/5 flex items-center justify-center text-zinc-800 shrink-0 overflow-hidden shadow-inner">
                      {formData.photo_url ? <img src={formData.photo_url} className="w-full h-full object-cover" /> : <Camera size={28} />}
                    </div>
                    <input 
                      type="url" 
                      value={formData.photo_url}
                      onChange={e => setFormData({...formData, photo_url: e.target.value})}
                      className="flex-1 bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-[10px] font-mono text-zinc-500 outline-none focus:border-white/20 transition-all italic"
                      placeholder="https://cloud.storage/path/to/identity_scan.png"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">{t('participants_label_email')}</label>
                    <input 
                      type="email" 
                      value={formData.email}
                      onChange={e => setFormData({...formData, email: e.target.value})}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-sm font-medium text-zinc-400 italic outline-none focus:border-white/30 transition-all"
                      placeholder="identidade@ileve.io"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">{t('participants_label_phone')}</label>
                    <input 
                      type="tel" 
                      value={formData.phone}
                      onChange={e => setFormData({...formData, phone: e.target.value})}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-sm font-medium text-zinc-400 italic outline-none focus:border-white/30 transition-all"
                      placeholder="+351 912 345 678"
                    />
                  </div>
                </div>

                <div className="pt-10 flex gap-6">
                  <button 
                    type="button" 
                    onClick={closeModal}
                    className="flex-1 h-18 bg-white/5 text-zinc-500 rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] border border-white/5 hover:text-white hover:bg-white/10 transition-all italic"
                  >
                    {t('participants_abort')}
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 h-18 bg-neon-flow text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] shadow-[0_0_50px_rgba(147,51,234,0.3)] hover:scale-[1.02] active:scale-95 transition-all italic border border-white/10"
                  >
                    {t('participants_confirm')}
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

