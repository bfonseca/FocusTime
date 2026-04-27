
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Pause, RotateCcw, Users, Target, Layout, 
  ChevronLeft, PlayCircle, Clock, Zap, Info
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Timer } from '../components/Timer';

export const Demo = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'individual' | 'group' | 'mission'>('individual');
  
  return (
    <div className="min-h-screen bg-bg-primary text-text-primary font-sans">
      {/* Top Navigation */}
      <header className="h-20 lg:h-24 bg-white/80 backdrop-blur-md border-b border-border-subtle sticky top-0 z-50 px-6 lg:px-12 flex items-center justify-between">
        <div className="flex items-center gap-8">
           <button 
             onClick={() => navigate('/login')}
             className="w-10 h-10 border border-zinc-200 rounded-xl flex items-center justify-center hover:bg-zinc-50 transition-colors"
           >
             <ChevronLeft size={20} />
           </button>
           <div className="hidden md:flex items-center gap-3">
             <div className="w-8 h-8 bg-black text-white rounded-lg flex items-center justify-center font-bold text-sm">FT</div>
             <span className="font-bold text-xl uppercase italic tracking-tighter">Sandbox Demo</span>
           </div>
        </div>

        <div className="flex p-1 bg-zinc-100 rounded-2xl border border-zinc-200 shadow-inner">
           <TabButton 
             active={activeTab === 'individual'} 
             onClick={() => setActiveTab('individual')}
             icon={<Zap size={14} />}
             label="Individual"
           />
           <TabButton 
             active={activeTab === 'group'} 
             onClick={() => setActiveTab('group')}
             icon={<Users size={14} />}
             label="Grupo"
           />
           <TabButton 
             active={activeTab === 'mission'} 
             onClick={() => setActiveTab('mission')}
             icon={<Target size={14} />}
             label="Missão"
           />
        </div>

        <button 
          onClick={() => navigate('/login')}
          className="hidden md:flex px-6 py-2.5 bg-black text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:scale-105 transition-transform"
        >
          Criar Conta Grátis
        </button>
      </header>

      <main className="p-6 lg:p-20 max-w-7xl mx-auto">
        <AnimatePresence mode="wait">
          {activeTab === 'individual' && <IndividualDemo key="ind" />}
          {activeTab === 'group' && <GroupDemo key="grp" />}
          {activeTab === 'mission' && <MissionDemo key="mis" />}
        </AnimatePresence>
      </main>
    </div>
  );
};

const TabButton = ({ active, onClick, icon, label }: any) => (
  <button 
    onClick={onClick}
    className={`
      flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all
      ${active ? 'bg-white text-black shadow-sm' : 'text-zinc-400 hover:text-zinc-600'}
    `}
  >
    {icon}
    {label}
  </button>
);

const IndividualDemo = () => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex flex-col items-center justify-center min-h-[50vh]"
    >
      <div className="text-center mb-12">
        <h2 className="text-4xl font-black italic uppercase tracking-tighter mb-4">Foco Individual</h2>
        <p className="text-zinc-500 font-medium max-w-md mx-auto">Testa o motor de precisão iLeve. Interface minimalista com feedback visual de alta frequência.</p>
      </div>
      
      <div className="p-12 bg-white border border-zinc-200 rounded-[40px] shadow-2xl shadow-black/5">
        <Timer 
          id="demo-ind"
          name="O Teu Foco"
          duration={300}
          currentTime={300}
          status="STOPPED"
          isLarge
        />
      </div>
    </motion.div>
  );
};

const GroupDemo = () => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
    >
      <div className="mb-12">
        <h2 className="text-2xl font-black italic uppercase tracking-tighter">Grupo Sincronizado</h2>
        <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest mt-1">2 PARTICIPANTES EM SIMULTÂNEO</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="p-10 bg-zinc-50 border border-zinc-200 rounded-3xl">
          <Timer 
            id="p1"
            name="Participante A"
            duration={120}
            currentTime={45}
            status="RUNNING"
            photoUrl="https://i.pravatar.cc/150?u=a"
          />
        </div>
        <div className="p-10 bg-zinc-50 border border-zinc-200 rounded-3xl">
          <Timer 
            id="p2"
            name="Participante B"
            duration={120}
            currentTime={92}
            status="PAUSED"
            photoUrl="https://i.pravatar.cc/150?u=b"
          />
        </div>
      </div>
    </motion.div>
  );
};

const MissionDemo = () => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
    >
      <div className="mb-12">
        <h2 className="text-2xl font-black italic uppercase tracking-tighter">Missão Estruturada</h2>
        <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest mt-1">2 GRUPOS · 4 PARTICIPANTES · MULTI-TIMER</p>
      </div>

      <div className="space-y-12">
        {/* Grupo 1 */}
        <div className="bg-white border border-zinc-200 rounded-[32px] p-8 shadow-sm">
           <div className="flex items-center gap-3 mb-8">
              <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center text-white">
                <Users size={18} />
              </div>
              <h3 className="font-black italic uppercase tracking-widest">Esquadrão Alpha</h3>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Timer id="m1" name="Líder 1" duration={600} currentTime={580} status="RUNNING" />
              <Timer id="m2" name="Suporte 1" duration={600} currentTime={540} status="RUNNING" />
           </div>
        </div>

        {/* Grupo 2 */}
        <div className="bg-white border border-zinc-200 rounded-[32px] p-8 shadow-sm">
           <div className="flex items-center gap-3 mb-8">
              <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-white">
                <Users size={18} />
              </div>
              <h3 className="font-black italic uppercase tracking-widest">Equipa Beta</h3>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Timer id="m3" name="Líder 2" duration={600} currentTime={600} status="STOPPED" />
              <Timer id="m4" name="Suporte 2" duration={600} currentTime={600} status="STOPPED" />
           </div>
        </div>
      </div>
    </motion.div>
  );
};
