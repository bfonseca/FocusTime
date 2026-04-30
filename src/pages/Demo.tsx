
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Pause, RotateCcw, Users, Target, Layout, 
  ChevronLeft, PlayCircle, Clock, Zap, Info, Settings2, History, AlertTriangle, Save, X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MainLayout } from '../components/MainLayout';
import { Timer } from '../components/Timer';
import { UserNav } from '../components/UserNav';
import { EditableText } from '../components/EditableText';
import { cn } from '../lib/utils';
import { useI18n } from '../lib/i18n';

interface SandboxConfig {
  name: string;
  description: string;
  duration: number;
  mode: 'TIMER' | 'STOPWATCH';
}

interface LogEntry {
  id: string;
  name: string;
  mode: string;
  timestamp: string;
  finalTime: number;
  duration: number;
}

export const Demo = () => {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'individual' | 'group' | 'mission'>('individual');
  const [showConfig, setShowConfig] = useState(true);
  const [history, setHistory] = useState<LogEntry[]>([]);
  
  const [config, setConfig] = useState<SandboxConfig>({
    name: 'Operação Foco Alpha',
    description: 'Sessão de demonstração iLeve.',
    duration: 60,
    mode: 'TIMER'
  });

  const [groupConfig, setGroupConfig] = useState({
    name: 'Esquadrão Beta',
    description: 'Equipa de intervenção rápida.'
  });

  const [missionConfig, setMissionConfig] = useState({
    name: 'Missão Resgate Delta',
    description: 'Operação de alta prioridade.'
  });

  const handleDurationChange = (val: number) => {
    // Limit to 3 mins (180s)
    const limited = Math.min(Math.max(1, val), 180);
    setConfig(prev => ({ ...prev, duration: limited }));
  };

  const addHistoryEntry = (timerId: string, name: string, finalTime: number, status: string) => {
    if (status === 'STOPPED') {
       const entry: LogEntry = {
         id: timerId + Date.now(),
         name: name,
         mode: config.mode === 'TIMER' ? (t('timer') || 'Temporizador') : (t('stopwatch') || 'Cronómetro'),
         timestamp: new Date().toLocaleTimeString(),
         finalTime: finalTime,
         duration: config.duration
       };
       setHistory(prev => [entry, ...prev].slice(0, 10));
    }
  };

  return (
    <MainLayout>
      <div className="space-y-12 pb-12" id="demo-viewport">
        {/* System Status Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6" id="demo-header">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.4em] text-neon-blue mb-2 block">
              Sandbox_Protocol: Active
            </span>
            <h1 className="text-4xl lg:text-5xl font-black italic uppercase tracking-tighter leading-none">
              Demo_<span className="text-neon-flow">Sandbox</span>
            </h1>
            <p className="text-[#94a3b8] font-medium text-sm mt-3 max-w-md">
              Experimental environment for neural sync testing. Configuration parameters are local to this session.
            </p>
          </div>
          
          <div className="flex p-1 bg-black/40 border border-white/10 rounded-xl backdrop-blur-md">
             <TabButton 
               active={activeTab === 'individual'} 
               onClick={() => setActiveTab('individual')}
               icon={<Zap size={14} />}
               label={t('individual') || "Individual"}
             />
             <TabButton 
               active={activeTab === 'group'} 
               onClick={() => setActiveTab('group')}
               icon={<Users size={14} />}
               label={t('sidebar_groups') || "Grupo"}
             />
             <TabButton 
               active={activeTab === 'mission'} 
               onClick={() => setActiveTab('mission')}
               icon={<Target size={14} />}
               label={t('sidebar_missions') || "Missão"}
             />
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-12">
          {/* Main Sandbox */}
          <div className="flex-1 min-w-0">
             <AnimatePresence>
               {config.duration >= 180 && (
                 <motion.div 
                   initial={{ opacity: 0, height: 0 }}
                   animate={{ opacity: 1, height: 'auto' }}
                   exit={{ opacity: 0, height: 0 }}
                   className="mb-8 p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-center gap-4 text-amber-500 text-[10px] font-black uppercase tracking-widest overflow-hidden"
                 >
                    <AlertTriangle size={20} className="shrink-0" />
                    <EditableText tKey="demo_limit_notice" />
                 </motion.div>
               )}
             </AnimatePresence>

             <AnimatePresence mode="wait">
               <motion.div
                 key={activeTab}
                 initial={{ opacity: 0, y: 15 }}
                 animate={{ opacity: 1, y: 0 }}
                 exit={{ opacity: 0, y: -15 }}
               >
                 {activeTab === 'individual' && <IndividualDemo config={config} onStop={addHistoryEntry} />}
                 {activeTab === 'group' && <GroupDemo config={config} onStop={addHistoryEntry} groupConfig={groupConfig} />}
                 {activeTab === 'mission' && <MissionDemo config={config} onStop={addHistoryEntry} missionConfig={missionConfig} />}
               </motion.div>
             </AnimatePresence>

             {/* Simulated History */}
             {history.length > 0 && (
               <section className="mt-20 pt-10 border-t border-white/5">
                  <div className="flex items-center gap-2 mb-8">
                     <History size={18} className="text-zinc-600" />
                     <h3 className="font-black italic uppercase tracking-widest text-[10px] text-zinc-400">{t('demo_history') || "Registos da Sessão (Simulado)"}</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     {history.map(entry => (
                       <div key={entry.id} className="flow-card !p-5 flex justify-between items-center group hover:border-white/20">
                          <div className="flex flex-col">
                             <span className="text-[9px] font-mono font-black uppercase text-zinc-600 tracking-widest mb-1 italic">{entry.timestamp}</span>
                             <span className="font-black text-sm uppercase italic tracking-tight text-white">{entry.name}</span>
                          </div>
                          <div className="text-right">
                             <span className="text-[10px] font-mono font-bold uppercase text-neon-blue block tracking-widest leading-none mb-1">{entry.mode}</span>
                             <span className="font-mono font-bold text-xs text-white">{entry.finalTime}s / {entry.duration}s</span>
                          </div>
                       </div>
                     ))}
                  </div>
               </section>
             )}
          </div>

          {/* Configuration Panel */}
          <aside className="w-full lg:w-96 shrink-0" id="sandbox-config-panel">
            <div className="flow-card bg-black/40 border-white/5 p-8 sticky top-24">
              <div className="flex items-center justify-between mb-10">
                 <EditableText tKey="sandbox_params" as="h3" className="text-lg font-black uppercase italic tracking-tighter text-white" />
                 <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-zinc-600">
                   <Settings2 size={16} />
                 </div>
              </div>

              <div className="space-y-8">
                 {/* Individual Config */}
                 <div className="space-y-4">
                    <div className="flex items-center justify-between">
                       <h4 className="text-[9px] font-black uppercase text-neon-flow tracking-widest px-2 py-0.5 border border-neon-flow/30 rounded-full w-fit italic">Individual_Node</h4>
                       <span className="text-[10px] font-mono font-bold text-zinc-600 uppercase tracking-widest">DRIVE_ALPHA</span>
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] px-1 italic">Protocol_Name</label>
                       <input 
                         type="text" 
                         value={config.name}
                         onChange={(e) => setConfig({...config, name: e.target.value})}
                         className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-zinc-700 font-mono text-xs focus:border-neon-blue outline-none transition-all shadow-inner"
                       />
                    </div>
                  </div>

                  {/* Settings Grid */}
                  <div className="space-y-6 pt-6 border-t border-white/5">
                    <div className="flex items-center justify-between">
                       <label className="text-[10px] font-black uppercase text-[#94a3b8] tracking-widest px-1 italic">{t('duration_label') || "Duração"} (SEG)</label>
                       <span className="text-[9px] font-mono font-black text-white">MAX_180</span>
                    </div>
                    <div className="flex items-center gap-4">
                       <input 
                         type="range" 
                         min="1" 
                         max="180" 
                         value={config.duration}
                         onChange={(e) => handleDurationChange(parseInt(e.target.value))}
                         className="flex-1 accent-neon-flow h-1 bg-white/5 rounded-full appearance-none cursor-pointer"
                       />
                       <span className="font-mono text-xs font-black text-white min-w-[30px]">{config.duration}s</span>
                    </div>
                  </div>

                  <div className="space-y-2 pt-6 border-t border-white/5">
                    <label className="text-[10px] font-black uppercase text-[#94a3b8] tracking-widest px-1 italic">{t('clock_mode') || "OPERATIONAL_MODE"}</label>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-black border border-white/5 rounded-xl">
                       <button 
                         onClick={() => setConfig({...config, mode: 'TIMER'})}
                         className={cn(
                           "py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest transition-all",
                           config.mode === 'TIMER' ? "bg-white/10 text-white shadow-lg" : "text-zinc-600 hover:text-zinc-400"
                         )}
                       >
                         {t('timer') || "Timer"}
                       </button>
                       <button 
                         onClick={() => setConfig({...config, mode: 'STOPWATCH'})}
                         className={cn(
                           "py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest transition-all",
                           config.mode === 'STOPWATCH' ? "bg-white/10 text-white shadow-lg" : "text-zinc-600 hover:text-zinc-400"
                         )}
                       >
                         {t('stopwatch') || "Stopwatch"}
                       </button>
                    </div>
                  </div>

                  <div className="mt-12 bg-neon-flow/5 p-6 rounded-3xl border border-neon-flow/10 text-white relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:rotate-12 transition-transform">
                      <Save size={64} />
                    </div>
                    <h4 className="text-[10px] font-black uppercase tracking-widest mb-2 italic flex items-center gap-2 text-white">
                       <Info size={14} className="text-neon-flow" /> {t('demo_save_notice') || "System_Notice"}
                    </h4>
                    <p className="text-[10px] font-medium leading-relaxed text-[#94a3b8]">Saved data is local to this session. Establish a neural connection (Sign Up) to sync across all nodes and unlock premium protocols.</p>
                  </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </MainLayout>
  );
};

const TabButton = ({ active, onClick, icon, label }: any) => (
  <button 
    onClick={onClick}
    className={cn(
      "flex items-center gap-2 px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
      active ? "bg-white/10 text-white" : "text-zinc-600 hover:text-zinc-400"
    )}
  >
    {icon}
    {label}
  </button>
);

const IndividualDemo = ({ config, onStop }: { config: SandboxConfig, onStop: any }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh]">
      <div className="text-center mb-16">
        <span className="text-[10px] font-mono font-black uppercase tracking-[0.4em] text-neon-emerald mb-3 block">Protoclo_Alpha</span>
        <h2 className="text-3xl lg:text-5xl font-black italic uppercase tracking-tighter text-white mb-4">{config.name}</h2>
        <p className="text-[#94a3b8] font-medium max-w-2xl mx-auto text-lg leading-relaxed">{config.description}</p>
      </div>
      
      <div className="flow-card !p-12 lg:!p-16 !rounded-[32px] shadow-2xl shadow-purple-500/5 relative group border-white/10">
        <div className="absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-neon-flow to-transparent opacity-50" />
        <Timer 
          id="demo-ind"
          name={config.name}
          duration={config.duration}
          currentTime={config.mode === 'TIMER' ? config.duration : 0}
          status="STOPPED"
          isLarge
          mode={config.mode}
          onUpdate={(data) => {
             if (data.status === 'STOPPED') onStop('demo-ind', config.name, data.currentTime, data.status);
          }}
        />
      </div>
    </div>
  );
};

const GroupDemo = ({ config, onStop, groupConfig }: { config: SandboxConfig, onStop: any, groupConfig: any }) => {
  const { t } = useI18n();
  return (
    <div>
      <div className="mb-16 text-center">
        <span className="text-[10px] font-mono font-black uppercase tracking-[0.4em] text-neon-blue mb-3 block">Neural_Cluster</span>
        <h2 className="text-3xl lg:text-4xl font-black italic uppercase tracking-tighter text-white mb-2">{groupConfig.name}</h2>
        {groupConfig.description && <p className="text-[#94a3b8] font-medium italic mb-6">{groupConfig.description}</p>}
        <div className="flex items-center justify-center gap-6 mt-4">
          <div className="flex items-center gap-2 text-[10px] font-mono font-black uppercase tracking-widest text-neon-emerald bg-white/5 border border-white/10 px-4 py-2 rounded-lg">
            <Users size={12} />
            <span>{t('sidebar_participants')}: 5</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono font-black uppercase tracking-widest text-[#94a3b8] bg-white/5 border border-white/10 px-4 py-2 rounded-lg">
            <Zap size={12} />
            <span>ID: B-ALPHA-01</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="flow-card !p-10 border-white/5">
          <Timer 
            id="p1"
            name={`${groupConfig.name} - Alpha`}
            duration={config.duration}
            currentTime={config.mode === 'TIMER' ? config.duration : 0}
            status="STOPPED"
            mode={config.mode}
            onUpdate={(data) => {
               if (data.status === 'STOPPED') onStop('p1', `${groupConfig.name} - A`, data.currentTime, data.status);
            }}
          />
        </div>
        <div className="flow-card !p-10 border-white/5 bg-black/60">
          <Timer 
            id="p2"
            name={`${groupConfig.name} - Beta`}
            duration={config.duration}
            currentTime={config.mode === 'TIMER' ? config.duration : 0}
            status="STOPPED"
            mode={config.mode}
            onUpdate={(data) => {
              if (data.status === 'STOPPED') onStop('p2', `${groupConfig.name} - B`, data.currentTime, data.status);
            }}
          />
        </div>
      </div>
    </div>
  );
};

const MissionDemo = ({ config, onStop, missionConfig }: { config: SandboxConfig, onStop: any, missionConfig: any }) => {
  const { t } = useI18n();
  return (
    <div className="space-y-12">
      <div className="text-center">
        <span className="text-[10px] font-mono font-black uppercase tracking-[0.4em] text-neon-purple mb-3 block">Global_Mission</span>
        <h2 className="text-3xl lg:text-4xl font-black italic uppercase tracking-tight text-white mb-2">{missionConfig.name}</h2>
        {missionConfig.description && <p className="text-[#94a3b8] font-medium italic mb-6">{missionConfig.description}</p>}
        <div className="flex items-center justify-center gap-4">
          <div className="flex items-center gap-2 text-[10px] font-mono font-black uppercase tracking-widest text-white bg-white/5 border border-white/10 px-4 py-2 rounded-lg">
            <Clock size={12} />
            <span>{config.mode === 'TIMER' ? (t('timer') || 'Timer') : (t('stopwatch') || 'Stopwatch')}</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono font-black uppercase tracking-widest text-[#94a3b8] bg-white/5 border border-white/10 px-4 py-2 rounded-lg">
            <Layout size={12} />
            <span>SYNC_TOTAL</span>
          </div>
        </div>
      </div>

      <div className="flow-card !p-10 border-white/5 bg-black/40">
         <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 bg-white/5 text-neon-flow border border-white/10 rounded-xl flex items-center justify-center">
              <Target size={20} />
            </div>
            <h3 className="text-xl font-black italic uppercase tracking-tighter text-white">{missionConfig.name}</h3>
         </div>
         <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <Timer 
              id="m1" 
              name={`${missionConfig.name} / Unity 01`} 
              duration={config.duration} 
              currentTime={config.mode === 'TIMER' ? config.duration : 0} 
              status="STOPPED" 
              mode={config.mode}
              onUpdate={(data) => {
                if (data.status === 'STOPPED') onStop('m1', `${missionConfig.name} - 01`, data.currentTime, data.status);
              }}
            />
            <Timer 
              id="m2" 
              name={`${missionConfig.name} / Unity 02`} 
              duration={config.duration} 
              currentTime={config.mode === 'TIMER' ? config.duration : 0} 
              status="STOPPED" 
              mode={config.mode}
              onUpdate={(data) => {
                if (data.status === 'STOPPED') onStop('m2', `${missionConfig.name} - 02`, data.currentTime, data.status);
              }}
            />
         </div>
      </div>
    </div>
  );
};
