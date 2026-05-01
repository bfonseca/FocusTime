
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Target, Users, Play, ChevronRight, Loader2, Plus, BarChart2, Lock, Edit2, X, Download } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { FeatureGate } from './FeatureGate';
import { useAuth } from '../context/AuthContext';
import { getTierLimits } from '../types/tiers';
import { cn } from '../lib/utils';

export function MissionsList({ openCreateFromExternal, setOpenCreateFromExternal }: { openCreateFromExternal?: boolean, setOpenCreateFromExternal?: (v: boolean) => void }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const [missions, setMissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingMission, setEditingMission] = useState<any | null>(null);

  const limits = getTierLimits(user?.userType, user?.tier, user?.tier_info);
  const atMissionLimit = missions.length >= limits.maxMissions && !['ADMIN', 'SUPERADMIN'].includes(user?.role || '');

  useEffect(() => {
    if (openCreateFromExternal && !atMissionLimit) {
      setIsCreating(true);
    }
  }, [openCreateFromExternal, atMissionLimit]);

  const handleClose = () => {
    setIsCreating(false);
    setEditingMission(null);
    if (setOpenCreateFromExternal) setOpenCreateFromExternal(false);
  };
  const [newMission, setNewMission] = useState({ 
    name: '', 
    description: '', 
    timer_value: 600, 
    password: '',
    is_timer: true,
    duration_mode: 'SAME_AS_MISSION' 
  });
  const [durationInput, setDurationInput] = useState('00:10:00');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (editingMission) {
      setNewMission({
        name: editingMission.name || '',
        description: editingMission.description || '',
        timer_value: editingMission.timer_value || 600,
        password: editingMission.password || '',
        is_timer: editingMission.is_timer !== false,
        duration_mode: editingMission.duration_mode || 'SAME_AS_MISSION'
      });
      // Convert seconds to HH:mm:ss
      const hours = Math.floor(editingMission.timer_value / 3600);
      const minutes = Math.floor((editingMission.timer_value % 3600) / 60);
      const seconds = editingMission.timer_value % 60;
      setDurationInput(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
    } else {
      setNewMission({ 
        name: '', 
        description: '', 
        timer_value: 600, 
        password: '',
        is_timer: true,
        duration_mode: 'SAME_AS_MISSION'
      });
      setDurationInput('00:10:00');
    }
  }, [editingMission]);

  const handleDurationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setDurationInput(val);
    
    // Parse HH:mm:ss to seconds
    const parts = val.split(':');
    if (parts.length === 3) {
      const h = parseInt(parts[0]) || 0;
      const m = parseInt(parts[1]) || 0;
      const s = parseInt(parts[2]) || 0;
      setNewMission(prev => ({ ...prev, timer_value: (h * 3600) + (m * 60) + s }));
    }
  };

  useEffect(() => {
    fetchMissions();
  }, []);

  const fetchMissions = async () => {
    try {
      const res = await fetch('/api/missions');
      if (res.ok) {
        const data = await res.json();
        setMissions(data);
      }
    } catch (err) {
      console.error('Failed to fetch missions', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateMission = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setCreateError(null);
    try {
      const isEdit = !!editingMission;
      const url = isEdit ? `/api/missions/${editingMission.id}` : '/api/missions';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('focustime_token')}`
        },
        body: JSON.stringify(newMission)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao processar missão');
      
      handleClose();
      fetchMissions();
    } catch (err: any) {
      setCreateError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteMission = async (id: string) => {
    if (!confirm(t('confirm_delete') || 'Tem a certeza que deseja eliminar esta missão?')) return;
    
    try {
      const res = await fetch(`/api/missions/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('focustime_token')}`
        }
      });
      if (res.ok) {
        fetchMissions();
      }
    } catch (err) {
      console.error('Failed to delete mission', err);
    }
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-text-secondary" /></div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between pb-4 border-b border-white/5">
        <div>
          <h2 className="text-2xl font-black uppercase italic tracking-[0.2em] text-white underline decoration-neon-blue decoration-2 underline-offset-8">
            {t('sidebar_missions')}
          </h2>
          <p className="text-[10px] font-black text-zinc-600 uppercase tracking-[0.3em] mt-4 italic">
            {t('missions_nodes_operacionais', { count: missions.length })}
          </p>
        </div>
        <button 
          onClick={() => setIsCreating(true)} 
          disabled={atMissionLimit}
          className={cn(
            "px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] transition-all flex items-center gap-3 italic border",
            atMissionLimit 
              ? "bg-white/5 text-zinc-700 border-white/5 cursor-not-allowed" 
              : "bg-neon-flow text-white border-white/10 shadow-[0_0_20px_rgba(147,51,234,0.3)] hover:scale-105"
          )}
        >
          {atMissionLimit ? <Lock size={16} /> : <Plus size={16} />}
          {t('missions_launch_protocol')}
          {atMissionLimit && <span className="ml-1 opacity-50">({missions.length}/{limits.maxMissions})</span>}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {missions.map((mission) => (
          <MissionCard 
            key={mission.id} 
            mission={mission} 
            onEdit={() => setEditingMission(mission)}
            onDelete={() => handleDeleteMission(mission.id)}
          />
        ))}
        {missions.length === 0 && (
          <div className="col-span-full py-32 glass-card border-2 border-dashed border-white/5 flex flex-col items-center justify-center text-center opacity-40 hover:opacity-60 transition-opacity bg-white/[0.02]">
             <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
                <Target size={40} className="text-zinc-700" />
             </div>
             <p className="font-black uppercase tracking-[0.4em] text-[10px] text-zinc-600 italic leading-loose">
               {t('missions_empty_title')}<br/>
               {t('missions_empty_desc')}
             </p>
          </div>
        )}
      </div>

      {/* Create/Edit Mission Modal */}
      {(isCreating || editingMission) && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-6 bg-abyss/80 backdrop-blur-2xl italic">
          <div className="absolute inset-0" onClick={handleClose} />
          <motion.div 
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            className="relative w-full max-w-xl glass-surface border border-white/10 rounded-[48px] p-12 overflow-hidden shadow-[0_0_80px_rgba(0,0,0,0.5)]"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-neon-flow opacity-10 blur-[80px]" />
            
            <h3 className="text-3xl font-black uppercase tracking-[0.1em] mb-3 italic text-white underline decoration-neon-blue decoration-4 underline-offset-4">
              {editingMission ? t('missions_recalibrate') : t('missions_new_protocol')}
            </h3>
            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] mb-12 italic">{t('missions_mass_params')}</p>

            {createError && (
              <div className="p-5 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-500 text-[10px] font-black uppercase tracking-widest mb-10 italic animate-shake">
                SYSTEM_ERR: {createError}
              </div>
            )}

            <form onSubmit={handleCreateMission} className="space-y-8">
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">{t('missions_codename_label')}</label>
                <input 
                  required
                  type="text"
                  value={newMission.name}
                  onChange={e => setNewMission({...newMission, name: e.target.value})}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-sm font-black text-white italic outline-none focus:border-neon-blue transition-all"
                  placeholder="EX: PROTOCOLO ALPHA ONE"
                />
              </div>
              
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">{t('missions_desc_vector')}</label>
                <textarea 
                  value={newMission.description}
                  onChange={e => setNewMission({...newMission, description: e.target.value})}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-sm font-black text-zinc-400 italic outline-none focus:border-neon-blue transition-all min-h-[120px] resize-none"
                  placeholder={t('mission_desc')}
                />
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">{t('missions_encryption_key')}</label>
                <input 
                  required={!editingMission}
                  type="password"
                  value={newMission.password}
                  onChange={e => setNewMission({...newMission, password: e.target.value})}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-sm font-mono text-neon-purple outline-none focus:border-neon-purple transition-all"
                  placeholder={editingMission ? t('blog_draft') : "••••••••"}
                />
              </div>

              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">{t('missions_nominal_time')}</label>
                  <input 
                    type="text"
                    value={durationInput}
                    onChange={handleDurationChange}
                    className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-sm font-black text-neon-emerald italic outline-none focus:border-neon-emerald transition-all text-center"
                    placeholder="00:00:00"
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">{t('missions_flow_mode')}</label>
                  <div className="flex bg-black/40 p-1.5 rounded-2xl border border-white/10 h-[64px]">
                    <button
                      type="button"
                      onClick={() => setNewMission({...newMission, is_timer: true})}
                      className={`flex-1 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all italic ${newMission.is_timer ? 'bg-white text-black shadow-[0_0_15px_rgba(255,255,255,0.2)]' : 'text-zinc-600 hover:text-white'}`}
                    >
                      {t('missions_label_countdown')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewMission({...newMission, is_timer: false})}
                      className={`flex-1 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all italic ${!newMission.is_timer ? 'bg-white text-black shadow-[0_0_15px_rgba(255,255,255,0.2)]' : 'text-zinc-600 hover:text-white'}`}
                    >
                      {t('missions_label_countup')}
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-8 flex gap-6">
                <button 
                  type="button" 
                  onClick={handleClose}
                  className="flex-1 py-5 bg-white/5 text-zinc-600 rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] border border-white/5 hover:text-white transition-all italic hover:bg-white/10"
                >
                  {t('missions_cancel')}
                </button>
                <button 
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-5 bg-neon-flow text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] hover:scale-[1.02] active:scale-95 disabled:opacity-50 shadow-[0_0_40px_rgba(147,51,234,0.3)] transition-all italic border border-white/10 flex items-center justify-center gap-3"
                >
                  {isSaving ? <Loader2 className="animate-spin" size={16} /> : <Play size={16} fill="currentColor" />}
                  {editingMission ? t('missions_sync') : t('missions_initialize')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

const MissionCard: React.FC<{ mission: any, onEdit: () => void, onDelete: () => void }> = ({ mission, onEdit, onDelete }) => {
  const navigate = useNavigate();
  const { t } = useI18n();
  return (
    <motion.div 
      whileHover={{ y: -8, scale: 1.02 }}
      className="glass-card border border-white/5 p-8 relative overflow-hidden flex flex-col group transition-all hover:border-white/20"
    >
      {/* Dynamic Background Glow */}
      <div className="absolute -right-10 -top-10 w-40 h-40 bg-neon-blue/5 blur-[50px] rounded-full group-hover:bg-neon-blue/10 transition-all duration-500" />
      
      <div className="flex justify-between items-start mb-10 relative z-10">
        <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center text-neon-blue border border-white/10 shadow-inner group-hover:scale-110 transition-transform">
          <Target size={28} />
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-2">
            <FeatureGate feature="unlimitedEdits" showBadge={false}>
              <button 
                onClick={(e) => { e.stopPropagation(); onEdit(); }}
                className="w-10 h-10 bg-white/5 border border-white/5 rounded-xl flex items-center justify-center text-zinc-600 hover:text-white hover:bg-white/10 transition-all"
              >
                <Edit2 size={16} />
              </button>
            </FeatureGate>
            <FeatureGate feature="canDelete" showBadge={false}>
              <button 
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                className="w-10 h-10 bg-white/5 border border-white/5 rounded-xl flex items-center justify-center text-zinc-600 hover:text-red-500 hover:bg-red-500/10 transition-all"
              >
                <XIcon size={16} />
              </button>
            </FeatureGate>
          </div>
          <div className="bg-neon-emerald/10 text-neon-emerald text-[8px] font-black uppercase tracking-[0.3em] px-3 py-1.5 rounded-full border border-neon-emerald/20 animate-pulse italic">
            {mission.status || 'OPERACIONAL'}
          </div>
        </div>
      </div>

      <h3 className="font-black text-2xl mb-3 text-white italic tracking-tight line-clamp-1 group-hover:text-neon-blue transition-colors uppercase">{mission.name}</h3>
      <p className="text-zinc-600 text-[10px] font-black uppercase tracking-[0.1em] mb-10 line-clamp-2 italic leading-relaxed">{mission.description}</p>

      <div className="grid grid-cols-2 gap-8 mb-10 pt-8 border-t border-white/5 mt-auto">
        <div className="flex flex-col">
          <span className="text-[10px] font-black text-zinc-600 uppercase tracking-[0.2em] mb-2 italic">{t('missions_nodes_link')}</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-white italic">--</span>
            <div className="w-2 h-2 rounded-full bg-neon-blue animate-pulse" />
          </div>
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] font-black text-zinc-600 uppercase tracking-[0.2em] mb-2 italic">{t('missions_nominal_cycle')}</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-white italic">{Math.floor(mission.timer_value / 60)}</span>
            <span className="text-[10px] font-black text-zinc-700 italic">MIN</span>
          </div>
        </div>
      </div>

      <div className="flex gap-4">
        <button className="flex-1 h-14 bg-neon-flow text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] flex items-center justify-center gap-3 shadow-[0_0_20px_rgba(147,51,234,0.3)] hover:scale-105 transition-all italic border border-white/10 group-active:scale-95">
          <Play size={16} fill="currentColor" /> {t('missions_action_init')}
        </button>
        <button className="w-14 h-14 bg-white/5 border border-white/5 rounded-2xl flex items-center justify-center text-zinc-600 hover:text-white hover:bg-white/10 transition-all italic">
          <BarChart2 size={20} />
        </button>
      </div>

      {/* Decorative Matrix Code Fragment */}
      <div className="absolute bottom-4 right-8 font-mono text-[6px] text-white/5 group-hover:text-white/10 transition-colors uppercase select-none pointer-events-none">
        ileve_protocol_active_node_id_8273
      </div>
    </motion.div>
  );
};

const XIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);
