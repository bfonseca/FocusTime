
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
import { TIER_LIMITS, UserTier, UserType } from '../types/tiers';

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

  const userType = (user?.userType as UserType) || UserType.INDIVIDUAL;
  const userTier = (user?.tier as UserTier) || UserTier.GRATUITO;
  const limits = TIER_LIMITS[userType][userTier];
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
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md form-group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
          <input 
            type="text"
            placeholder={t('search') || "Pesquisar..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-input !pl-12 !pr-4 !py-3 !bg-zinc-50 !border-zinc-100 !rounded-2xl"
          />
        </div>

        <div className="flex items-center gap-2">
          {selectedIds.size > 0 && (
            <motion.button
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              onClick={() => handleDeleteBatch(false)}
              className="px-4 py-3 bg-red-50 text-red-600 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-red-100 transition-colors"
            >
              <Trash2 size={14} />
              {t('delete_selected')} ({selectedIds.size})
            </motion.button>
          )}
          
          {participants.length > 0 && (
            <button 
              onClick={() => handleDeleteBatch(true)}
              className="px-4 py-3 text-zinc-400 hover:text-red-600 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-colors"
            >
              {t('delete_all')}
            </button>
          )}

          <button 
            onClick={() => openModal()}
            disabled={atParticipantLimit}
            className={cn(
              "px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all active:scale-95",
              atParticipantLimit
                ? "bg-zinc-100 text-zinc-400 cursor-not-allowed"
                : "bg-black text-white hover:bg-zinc-800"
            )}
          >
            {atParticipantLimit ? <Lock size={16} /> : <Plus size={16} />}
            {t('dash_new_participant')}
            {atParticipantLimit && <span className="ml-1 opacity-50">({participants.length}/{limits.maxParticipants})</span>}
          </button>
        </div>
      </div>

      {/* Stats & Select All */}
      {filteredParticipants.length > 0 && (
        <div className="flex items-center justify-between px-4">
          <div className="flex items-center gap-4">
            <button 
              onClick={toggleSelectAll}
              className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-zinc-500 hover:text-black transition-colors"
            >
              {selectedIds.size === filteredParticipants.length ? <CheckSquare size={16} /> : <Square size={16} />}
              {selectedIds.size === filteredParticipants.length ? t('all_selected') : t('select_all')}
            </button>
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-300">|</span>
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
              {filteredParticipants.length} {t('sidebar_participants')}
            </span>
          </div>
        </div>
      )}

      {/* Participants Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredParticipants.map(participant => (
          <motion.div
            layout
            key={participant.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className={cn(
              "p-6 bg-white border rounded-[32px] group transition-all relative",
              selectedIds.has(participant.id) ? "border-black ring-1 ring-black shadow-lg" : "border-zinc-100 hover:border-zinc-300 shadow-sm"
            )}
          >
            {/* selection overlay clickable area */}
            <div 
              className="absolute top-4 left-4 z-10 cursor-pointer"
              onClick={() => toggleSelection(participant.id)}
            >
              {selectedIds.has(participant.id) ? (
                <div className="w-6 h-6 bg-black rounded-lg flex items-center justify-center text-white">
                  <Check size={14} />
                </div>
              ) : (
                <div className="w-6 h-6 bg-zinc-50 border border-zinc-200 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity" />
              )}
            </div>

            <div className="flex flex-col items-center text-center">
              <div className="w-20 h-20 bg-zinc-100 rounded-3xl mb-4 overflow-hidden flex items-center justify-center relative">
                {participant.photo_url ? (
                  <img src={participant.photo_url} alt={participant.name} className="w-full h-full object-cover" />
                ) : (
                  <Users size={32} className="text-zinc-400" />
                )}
              </div>

              <h3 className="font-black text-lg mb-1">{participant.name}</h3>
              {participant.role && (
                <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-4">{participant.role}</p>
              )}

              <div className="space-y-2 w-full pt-4 border-t border-zinc-50">
                {participant.email && (
                  <div className="flex items-center gap-2 text-xs text-zinc-500 justify-center">
                    <Mail size={12} className="shrink-0" />
                    <span className="truncate">{participant.email}</span>
                  </div>
                )}
                {participant.phone && (
                  <div className="flex items-center gap-2 text-xs text-zinc-500 justify-center">
                    <Phone size={12} className="shrink-0" />
                    <span>{participant.phone}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 mt-6 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => openModal(participant)}
                  className="p-2 bg-zinc-100 hover:bg-black hover:text-white rounded-xl transition-all"
                >
                  <Edit2 size={14} />
                </button>
                <button 
                  onClick={() => handleDelete(participant.id)}
                  className="p-2 bg-zinc-100 hover:bg-red-500 hover:text-white rounded-xl transition-all"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </motion.div>
        ))}

        {filteredParticipants.length === 0 && (
          <div className="col-span-full py-20 bg-zinc-50 rounded-[40px] border-2 border-dashed border-zinc-100 flex flex-col items-center justify-center text-zinc-400">
            <Users size={48} className="mb-4 opacity-20" />
            <p className="font-black uppercase tracking-widest text-xs italic">{t('dash_no_participants')}</p>
          </div>
        )}
      </div>

      {/* Modal Form */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 lg:p-12 overflow-hidden">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-zinc-950/40 backdrop-blur-sm"
              onClick={closeModal}
            />
            
            <motion.div
              layoutId="modal"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-xl bg-white rounded-[40px] shadow-2xl overflow-hidden"
            >
              <div className="p-8 lg:p-10">
                <div className="flex items-center justify-between mb-10">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-zinc-950 rounded-2xl flex items-center justify-center text-[#D1FF00]">
                      {editingParticipant ? <Edit2 size={24} /> : <Plus size={24} />}
                    </div>
                    <div>
                      <h2 className="text-2xl font-black">{editingParticipant ? t('edit') : t('dash_new_participant')}</h2>
                      <p className="text-xs font-medium text-zinc-500 uppercase tracking-widest">{t('participant_required')}</p>
                    </div>
                  </div>
                  <button onClick={closeModal} className="w-10 h-10 bg-zinc-50 border border-zinc-100 rounded-xl flex items-center justify-center text-zinc-400 hover:text-black transition-colors">
                    <X size={20} />
                  </button>
                </div>

                <form onSubmit={handleSave} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="form-group">
                      <label className="form-label !text-zinc-400">{t('participant_name')}*</label>
                      <input 
                        required
                        type="text" 
                        value={formData.name}
                        onChange={e => setFormData({...formData, name: e.target.value})}
                        className="form-input !px-5 !py-4 !bg-zinc-50 !border-zinc-100 !rounded-2xl !text-sm !font-bold"
                        placeholder="Ex: João Silva"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label !text-zinc-400">{t('participant_role')}</label>
                      <input 
                        type="text" 
                        value={formData.role}
                        onChange={e => setFormData({...formData, role: e.target.value})}
                        className="form-input !px-5 !py-4 !bg-zinc-50 !border-zinc-100 !rounded-2xl !text-sm !font-bold"
                        placeholder="Ex: Designer UX"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label !text-zinc-400">{t('participant_photo')} (URL)</label>
                    <div className="flex gap-4">
                      <div className="w-14 h-14 bg-zinc-50 rounded-2xl border-2 border-dashed border-zinc-200 flex items-center justify-center text-zinc-300 shrink-0 overflow-hidden">
                        {formData.photo_url ? <img src={formData.photo_url} className="w-full h-full object-cover" /> : <Camera size={20} />}
                      </div>
                      <input 
                        type="url" 
                        value={formData.photo_url}
                        onChange={e => setFormData({...formData, photo_url: e.target.value})}
                        className="form-input !flex-1 !px-5 !py-4 !bg-zinc-50 !border-zinc-100 !rounded-2xl !text-sm !font-bold"
                        placeholder="https://..."
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="form-group">
                      <label className="form-label !text-zinc-400">{t('participant_email')}</label>
                      <input 
                        type="email" 
                        value={formData.email}
                        onChange={e => setFormData({...formData, email: e.target.value})}
                        className="form-input !px-5 !py-4 !bg-zinc-50 !border-zinc-100 !rounded-2xl !text-sm !font-bold"
                        placeholder="exemplo@email.com"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label !text-zinc-400">{t('participant_phone')}</label>
                      <input 
                        type="tel" 
                        value={formData.phone}
                        onChange={e => setFormData({...formData, phone: e.target.value})}
                        className="form-input !px-5 !py-4 !bg-zinc-50 !border-zinc-100 !rounded-2xl !text-sm !font-bold"
                        placeholder="+351 912 345 678"
                      />
                    </div>
                  </div>

                  <div className="pt-6 flex gap-4">
                    <button 
                      type="button" 
                      onClick={closeModal}
                      className="flex-1 py-4 bg-zinc-100 text-black rounded-2xl text-[10px] font-black uppercase tracking-widest"
                    >
                      {t('cancel')}
                    </button>
                    <button 
                      type="submit"
                      className="flex-1 py-4 bg-black text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-black/20 hover:scale-[1.02] transition-all"
                    >
                      {t('save_participant')}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
