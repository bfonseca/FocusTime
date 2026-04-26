
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Target, Users, Play, ChevronRight, Loader2, Plus, BarChart2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function MissionsList() {
  const [missions, setMissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetch('/api/missions')
      .then(res => res.json())
      .then(data => {
        setMissions(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-text-secondary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight uppercase">Missões Ativas (Empresa/Pro)</h2>
        <button 
          onClick={() => {}} 
          className="text-xs font-bold uppercase tracking-widest text-text-secondary hover:text-black flex items-center gap-1"
        >
          <Plus size={14} /> Criar Missão
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {missions.map((mission) => (
          <MissionCard key={mission.id} mission={mission} />
        ))}
        {missions.length === 0 && (
          <div className="col-span-full p-12 border-2 border-dashed border-border-subtle rounded-[32px] flex flex-col items-center justify-center text-center opacity-40">
             <Target size={40} className="mb-4" />
             <p className="font-bold uppercase tracking-widest text-xs">Nenhuma Missão Criada</p>
          </div>
        )}
      </div>
    </div>
  );
}

const MissionCard: React.FC<{ mission: any }> = ({ mission }) => {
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
        <div className="bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-md">
          {mission.status}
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
