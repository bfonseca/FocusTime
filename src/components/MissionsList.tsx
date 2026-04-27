
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Target, Users, Play, ChevronRight, Loader2, Plus, BarChart2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function MissionsList({ openCreateFromExternal, setOpenCreateFromExternal }: { openCreateFromExternal?: boolean, setOpenCreateFromExternal?: (v: boolean) => void }) {
  const [missions, setMissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingMission, setEditingMission] = useState<any | null>(null);

  useEffect(() => {
    if (openCreateFromExternal) {
      setIsCreating(true);
    }
  }, [openCreateFromExternal]);

  const handleClose = () => {
    setIsCreating(false);
    setEditingMission(null);
    if (setOpenCreateFromExternal) setOpenCreateFromExternal(false);
  };
  const [newMission, setNewMission] = useState({ name: '', description: '', timer_value: 600, password: '' });
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (editingMission) {
      setNewMission({
        name: editingMission.name || '',
        description: editingMission.description || '',
        timer_value: editingMission.timer_value || 600,
        password: editingMission.password || ''
      });
    } else {
      setNewMission({ name: '', description: '', timer_value: 600, password: '' });
    }
  }, [editingMission]);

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

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-text-secondary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight uppercase italic">Missões Estruturadas iLeve</h2>
        <button 
          onClick={() => setIsCreating(true)} 
          className="px-4 py-2 bg-white text-black rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all flex items-center gap-2"
        >
          <Plus size={14} /> Criar Missão
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {missions.map((mission) => (
          <MissionCard 
            key={mission.id} 
            mission={mission} 
            onEdit={() => setEditingMission(mission)}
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
            <h3 className="text-2xl font-black uppercase italic tracking-tighter mb-2">
              {editingMission ? 'Editar Protocolo' : 'Novo Protocolo'}
            </h3>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-8">Definição de Parâmetros de Performance em Massa</p>

            {createError && (
              <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-2xl text-red-500 text-xs font-bold uppercase tracking-widest mb-8">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateMission} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1">Nome da Missão</label>
                <input 
                  required
                  type="text"
                  value={newMission.name}
                  onChange={e => setNewMission({...newMission, name: e.target.value})}
                  className="w-full px-6 py-4 bg-zinc-900 border border-zinc-800 rounded-[20px] outline-none focus:border-white transition-all text-xs font-bold"
                  placeholder="EX: TREINO OPERACIONAL ALPHA"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1">Descrição</label>
                <textarea 
                  value={newMission.description}
                  onChange={e => setNewMission({...newMission, description: e.target.value})}
                  className="w-full px-6 py-4 bg-zinc-900 border border-zinc-800 rounded-[20px] outline-none focus:border-white transition-all text-xs font-bold min-h-[100px] resize-none"
                  placeholder="Detalhes da operação..."
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1">Password de Acesso</label>
                <input 
                  required={!editingMission}
                  type="password"
                  value={newMission.password}
                  onChange={e => setNewMission({...newMission, password: e.target.value})}
                  className="w-full px-6 py-4 bg-zinc-900 border border-zinc-800 rounded-[20px] outline-none focus:border-white transition-all text-xs font-bold"
                  placeholder={editingMission ? "Deixar em branco para manter atual" : "••••••••"}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1">Duração (Segundos)</label>
                  <input 
                    type="number"
                    value={newMission.timer_value}
                    onChange={e => setNewMission({...newMission, timer_value: Number(e.target.value)})}
                    className="w-full px-6 py-4 bg-zinc-900 border border-zinc-800 rounded-[20px] outline-none focus:border-white transition-all text-xs font-bold"
                  />
                </div>
              </div>
              <div className="pt-4 flex gap-4">
                <button 
                  type="button" 
                  onClick={handleClose}
                  className="flex-1 py-4 bg-zinc-900 text-white rounded-[20px] font-black uppercase text-[10px] tracking-widest border border-zinc-800 hover:bg-zinc-800 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-4 bg-white text-black rounded-[20px] font-black uppercase text-[10px] tracking-widest hover:scale-105 transition-all flex items-center justify-center gap-2"
                >
                  {isSaving ? <Loader2 className="animate-spin" size={14} /> : <Play size={14} fill="black" />}
                  {editingMission ? 'Guardar Missão' : 'Lançar Missão'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

const MissionCard: React.FC<{ mission: any, onEdit: () => void }> = ({ mission, onEdit }) => {
  const navigate = useNavigate();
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
          <button 
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className="w-8 h-8 bg-zinc-100 rounded-lg flex items-center justify-center hover:bg-zinc-200 transition-colors"
          >
            <ChevronRight size={14} className="rotate-90 md:rotate-0" />
          </button>
          <div className="bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-md">
            {mission.status}
          </div>
        </div>
      </div>

      <h3 className="font-black text-xl mb-2 tracking-tight">{mission.name}</h3>
      <p className="text-text-secondary text-sm font-medium mb-8 line-clamp-2">{mission.description}</p>

      <div className="flex items-center gap-6 mb-8">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold uppercase text-text-secondary tracking-widest">Equipas</span>
          <span className="font-bold">8</span>
        </div>
        <div className="w-px h-6 bg-border-subtle" />
        <div className="flex flex-col">
          <span className="text-[10px] font-bold uppercase text-text-secondary tracking-widest">Duração</span>
          <span className="font-bold">{Math.floor(mission.timer_value / 60)} min</span>
        </div>
      </div>

      <div className="flex gap-2">
        <button className="flex-1 py-3 bg-black text-white rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 group-hover:bg-zinc-800 transition-colors">
          <Play size={14} className="fill-current" /> Começar
        </button>
        <button className="w-12 h-12 bg-zinc-100 rounded-2xl flex items-center justify-center hover:bg-zinc-200 transition-colors">
          <BarChart2 size={18} />
        </button>
      </div>
    </motion.div>
  );
}
