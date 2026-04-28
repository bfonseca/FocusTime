
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Target, Users, Play, ChevronRight, Loader2, Plus, BarChart2, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { FeatureGate } from './FeatureGate';
import { useAuth } from '../context/AuthContext';
import { TIER_LIMITS, UserType, UserTier } from '../types/tiers';
import { cn } from '../lib/utils';

export function MissionsList({ openCreateFromExternal, setOpenCreateFromExternal }: { openCreateFromExternal?: boolean, setOpenCreateFromExternal?: (v: boolean) => void }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const [missions, setMissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingMission, setEditingMission] = useState<any | null>(null);

  const userType = (user?.userType as UserType) || UserType.INDIVIDUAL;
  const userTier = (user?.tier as UserTier) || UserTier.GRATUITO;
  const limits = TIER_LIMITS[userType][userTier];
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold uppercase italic">{t('sidebar_missions') || "Missões"}</h2>
        <button 
          onClick={() => setIsCreating(true)} 
          disabled={atMissionLimit}
          className={cn(
            "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
            atMissionLimit 
              ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" 
              : "bg-white text-black hover:scale-105 active:scale-95"
          )}
        >
          {atMissionLimit ? <Lock size={14} /> : <Plus size={14} />}
          {t('dash_new_mission') || "Criar Missão"}
          {atMissionLimit && <span className="ml-1 opacity-50">({missions.length}/{limits.maxMissions})</span>}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {missions.map((mission) => (
          <MissionCard 
            key={mission.id} 
            mission={mission} 
            onEdit={() => setEditingMission(mission)}
            onDelete={() => handleDeleteMission(mission.id)}
          />
        ))}
        {missions.length === 0 && (
          <div className="col-span-full p-12 border-2 border-dashed border-zinc-800 rounded-[40px] flex flex-col items-center justify-center text-center opacity-40">
             <Target size={48} className="mb-4 text-zinc-700" />
             <p className="font-black uppercase tracking-widest text-xs text-zinc-500 italic">Nenhuma Missão Pro/Empresa Ativa</p>
          </div>
        )}
      </div>

      {/* Create/Edit Mission Modal */}
      {(isCreating || editingMission) && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/90 backdrop-blur-md" onClick={handleClose} />
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-[40px] p-10 overflow-hidden"
          >
            <h3 className="text-2xl font-black uppercase italic tracking-tight mb-2">
              {editingMission ? (t('edit') || 'Editar Protocolo') : (t('dash_new_mission') || 'Novo Protocolo')}
            </h3>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-8">Definição de Parâmetros de Performance em Massa</p>

            {createError && (
              <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-2xl text-red-500 text-xs font-bold uppercase tracking-widest mb-8">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateMission} className="space-y-6">
              <div className="form-group">
                <label className="form-label">{t('mission_name') || "Nome da Missão"}</label>
                <input 
                  required
                  type="text"
                  value={newMission.name}
                  onChange={e => setNewMission({...newMission, name: e.target.value})}
                  className="form-input !px-6 !py-4 !bg-zinc-900 !border-zinc-800 !text-white !rounded-[20px]"
                  placeholder="EX: TREINO OPERACIONAL ALPHA"
                />
              </div>
              <div className="form-group">
                <label className="form-label">{t('mission_desc') || "Descrição"}</label>
                <textarea 
                  value={newMission.description}
                  onChange={e => setNewMission({...newMission, description: e.target.value})}
                  className="form-textarea !px-6 !py-4 !bg-zinc-900 !border-zinc-800 !text-white !rounded-[20px] !min-h-[100px]"
                  placeholder="Detalhes da operação..."
                />
              </div>
              <div className="form-group">
                <label className="form-label">{t('mission_password') || "Password de Acesso"}</label>
                <input 
                  required={!editingMission}
                  type="password"
                  value={newMission.password}
                  onChange={e => setNewMission({...newMission, password: e.target.value})}
                  className="form-input !px-6 !py-4 !bg-zinc-900 !border-zinc-800 !text-white !rounded-[20px]"
                  placeholder={editingMission ? "Deixar em branco para manter atual" : "••••••••"}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">{t('duration_label') || "Duração"} (HH:MM:SS)</label>
                  <input 
                    type="text"
                    value={durationInput}
                    onChange={handleDurationChange}
                    placeholder="00:00:00"
                    className="form-input !px-6 !py-4 !bg-zinc-900 !border-zinc-800 !text-white !rounded-[20px]"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">{t('clock_mode') || "Modo do Relógio"}</label>
                  <div className="flex bg-zinc-900 p-1 rounded-2xl border border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setNewMission({...newMission, is_timer: true})}
                      className={`flex-1 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${newMission.is_timer ? 'bg-white text-black shadow-lg' : 'text-zinc-500'}`}
                    >
                      {t('timer') || "Temporiz."}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewMission({...newMission, is_timer: false})}
                      className={`flex-1 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${!newMission.is_timer ? 'bg-white text-black shadow-lg' : 'text-zinc-500'}`}
                    >
                      {t('stopwatch') || "Cronomet."}
                    </button>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">{t('duration_mode') || "Distribuição de Tempo"}</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewMission({...newMission, duration_mode: 'SAME_AS_MISSION'})}
                    className={`p-4 border rounded-[20px] text-left transition-all ${newMission.duration_mode === 'SAME_AS_MISSION' ? 'bg-white border-white' : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:border-zinc-700'}`}
                  >
                    <div className={`text-[9px] font-black uppercase tracking-widest mb-1 ${newMission.duration_mode === 'SAME_AS_MISSION' ? 'text-black' : 'text-white'}`}>{t('duration_total') || "Total da Missão"}</div>
                    <div className={`text-[8px] font-bold ${newMission.duration_mode === 'SAME_AS_MISSION' ? 'text-zinc-500' : 'text-zinc-600'}`}>{t('duration_total_desc')}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMission({...newMission, duration_mode: 'SPLIT_EQUAL'})}
                    className={`p-4 border rounded-[20px] text-left transition-all ${newMission.duration_mode === 'SPLIT_EQUAL' ? 'bg-white border-white' : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:border-zinc-700'}`}
                  >
                    <div className={`text-[9px] font-black uppercase tracking-widest mb-1 ${newMission.duration_mode === 'SPLIT_EQUAL' ? 'text-black' : 'text-white'}`}>{t('duration_split') || "Partes Iguais"}</div>
                    <div className={`text-[8px] font-bold ${newMission.duration_mode === 'SPLIT_EQUAL' ? 'text-zinc-500' : 'text-zinc-600'}`}>{t('duration_split_desc')}</div>
                  </button>
                </div>
              </div>
              <div className="pt-4 flex gap-4">
                <button 
                  type="button" 
                  onClick={handleClose}
                  className="flex-1 py-4 bg-zinc-900 text-white rounded-[20px] font-black uppercase text-[10px] tracking-widest border border-zinc-800 hover:bg-zinc-800 transition-colors"
                >
                  {t('cancel') || "Cancelar"}
                </button>
                <button 
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-4 bg-white text-black rounded-[20px] font-black uppercase text-[10px] tracking-widest hover:scale-105 transition-all flex items-center justify-center gap-2"
                >
                  {isSaving ? <Loader2 className="animate-spin" size={14} /> : <Play size={14} fill="black" />}
                  {editingMission ? (t('save') || 'Guardar Missão') : (t('launch') || 'Lançar Missão')}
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
      whileHover={{ y: -5 }}
      className="bg-white border border-border-subtle rounded-[32px] p-8 shadow-sm hover:shadow-xl hover:shadow-black/5 transition-all group"
    >
      <div className="flex justify-between items-start mb-6">
        <div className="w-12 h-12 bg-zinc-50 rounded-2xl flex items-center justify-center text-black">
          <Target size={24} />
        </div>
        <div className="flex gap-2">
          <FeatureGate feature="unlimitedEdits" showBadge={false}>
            <button 
              onClick={(e) => { e.stopPropagation(); onEdit(); }}
              className="w-8 h-8 bg-zinc-100 rounded-lg flex items-center justify-center hover:bg-zinc-200 transition-colors"
            >
              <ChevronRight size={14} className="rotate-90 md:rotate-0" />
            </button>
          </FeatureGate>
          <FeatureGate feature="canDelete" showBadge={false}>
            <button 
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="w-8 h-8 bg-zinc-100 rounded-lg flex items-center justify-center hover:bg-red-50 hover:text-red-600 transition-colors"
            >
              <XIcon size={14} />
            </button>
          </FeatureGate>
          <div className="bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-md">
            {mission.status}
          </div>
        </div>
      </div>

      <h3 className="font-black text-xl mb-2 line-clamp-1">{mission.name}</h3>
      <p className="text-text-secondary text-sm font-medium mb-8 line-clamp-2">{mission.description}</p>

      <div className="flex items-center gap-6 mb-8">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold uppercase text-text-secondary tracking-widest">{t('sidebar_groups') || "Equipas"}</span>
          <span className="font-bold">--</span>
        </div>
        <div className="w-px h-6 bg-border-subtle" />
        <div className="flex flex-col">
          <span className="text-[10px] font-bold uppercase text-text-secondary tracking-widest">{t('duration_label') || "Duração"}</span>
          <span className="font-bold">{Math.floor(mission.timer_value / 60)} min</span>
        </div>
      </div>

      <div className="flex gap-2">
        <button className="flex-1 py-3 bg-black text-white rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 group-hover:bg-zinc-800 transition-colors">
          <Play size={14} className="fill-current" /> {t('launch') || "Começar"}
        </button>
        <button className="w-12 h-12 bg-zinc-100 rounded-2xl flex items-center justify-center hover:bg-zinc-200 transition-colors">
          <BarChart2 size={18} />
        </button>
      </div>
    </motion.div>
  );
};

const XIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);
