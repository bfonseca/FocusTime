import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Zap, 
  Users, 
  Target, 
  Clock, 
  Layout, 
  Settings2, 
  History, 
  AlertTriangle,
  Info,
  Save
} from 'lucide-react';
import { MainLayout } from '../components/MainLayout';
import { Timer } from '../components/Timer';
import { EditableText } from '../components/EditableText';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/utils';

interface SandboxConfig {
  name: string;
  duration: number;
  mode: 'TIMER' | 'STOPWATCH';
  description: string;
}

export function Demo() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'individual' | 'group' | 'mission'>('individual');
  const [config, setConfig] = useState<SandboxConfig>({
    name: 'PROTO_DEEP_WORK',
    duration: 25,
    mode: 'TIMER',
    description: 'Protocolo de foco individual otimizado para estados de fluxo profundo.'
  });

  const [groupConfig] = useState({
    name: 'SYNC_SQUAD_OMEGA',
    description: 'Sincronização rítmica para equipas de alta performance.'
  });

  const [missionConfig] = useState({
    name: 'OPERATION_VOID_REF',
    description: 'Missão estratégica com objetivos de entrega crítica.'
  });

  const [history, setHistory] = useState<any[]>([]);

  const addHistoryEntry = (id: string, name: string, finalTime: number, status: string) => {
    const newEntry = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      finalTime,
      duration: config.duration,
      mode: config.mode,
      timestamp: new Date().toLocaleTimeString(),
      status
    };
    setHistory([newEntry, ...history].slice(0, 6));
  };

  const handleDurationChange = (val: number) => {
    setConfig({ ...config, duration: val });
  };

  return (
    <MainLayout showSidebar={false}>
      <div className="space-y-12 pb-12" id="demo-viewport">
        {/* Tab Selection Only */}
        <div className="flex justify-center mb-16" id="demo-header">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex p-1.5 bg-zinc-900/20 border border-white/5 rounded-2xl backdrop-blur-md shadow-2xl"
          >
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
               label="Cluster"
             />
             <TabButton 
               active={activeTab === 'mission'} 
               onClick={() => setActiveTab('mission')}
               icon={<Target size={14} />}
               label="Mission"
             />
          </motion.div>
        </div>

        <div className="flex flex-col xl:flex-row gap-12">
          {/* Main Sandbox */}
          <div className="flex-1 min-w-0">
             <AnimatePresence>
               {config.duration >= 180 && (
                 <motion.div 
                   initial={{ opacity: 0, height: 0 }}
                   animate={{ opacity: 1, height: 'auto' }}
                   exit={{ opacity: 0, height: 0 }}
                   className="mb-8 p-4 bg-neon-amber/5 border border-neon-amber/20 rounded-2xl flex items-center gap-4 text-neon-amber text-[9px] font-black uppercase tracking-[0.2em] overflow-hidden backdrop-blur-sm"
                 >
                    <AlertTriangle size={20} className="shrink-0" />
                    <EditableText tKey="demo_limit_notice" />
                 </motion.div>
               )}
             </AnimatePresence>

             <div className="glass-card min-h-[600px] flex flex-col items-center justify-center relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                <div className="absolute inset-0 bg-radial-at-t from-white/5 to-transparent pointer-events-none" />
                
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="w-full flex flex-col items-center"
                  >
                    {activeTab === 'individual' && <IndividualDemo config={config} onStop={addHistoryEntry} />}
                    {activeTab === 'group' && <GroupDemo config={config} onStop={addHistoryEntry} groupConfig={groupConfig} />}
                    {activeTab === 'mission' && <MissionDemo config={config} onStop={addHistoryEntry} missionConfig={missionConfig} />}
                  </motion.div>
                </AnimatePresence>
             </div>

             {/* Simulated History */}
             {history.length > 0 && (
               <section className="mt-20 pt-10 border-t border-white/5">
                  <div className="flex items-center gap-3 mb-10">
                     <div className="w-10 h-10 bg-zinc-900 border border-white/5 rounded-xl flex items-center justify-center text-zinc-500"><History size={18} /></div>
                     <h3 className="font-mono font-black uppercase tracking-[0.3em] text-[10px] text-zinc-600">SYSLOG_HISTORY_STREAM</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                     {history.map(entry => (
                       <div key={entry.id} className="glass-surface !bg-zinc-900/10 !p-5 flex justify-between items-center group hover:bg-zinc-900/30 transition-all border-white/5">
                          <div className="flex flex-col">
                             <span className="text-[9px] font-mono font-black uppercase text-zinc-700 tracking-widest mb-1 italic">[{entry.timestamp}]</span>
                             <span className="font-black text-sm uppercase italic tracking-tight text-zinc-300">{entry.name}</span>
                          </div>
                          <div className="text-right">
                             <span className="text-[10px] font-mono font-bold uppercase text-neon-blue block tracking-[0.2em] leading-none mb-1">{entry.mode}</span>
                             <span className="font-mono text-[11px] font-bold text-white tabular-nums opacity-60">{entry.finalTime}s / {entry.duration}s</span>
                          </div>
                       </div>
                     ))}
                  </div>
               </section>
             )}
          </div>

          {/* Configuration Panel */}
          <aside className="w-full xl:w-96 shrink-0" id="sandbox-config-panel">
            <div className="glass-card bg-abyss/40 border-white/5 p-8 lg:p-10 sticky top-24 shadow-2xl">
              <div className="flex items-center justify-between mb-12">
                 <div>
                   <h3 className="text-xl font-black uppercase italic tracking-tighter text-white leading-none mb-1">Params_Config</h3>
                   <p className="text-[8px] font-mono font-bold text-zinc-600 uppercase tracking-widest italic">Operational_Tuning_Manual</p>
                 </div>
                 <div className="w-10 h-10 rounded-xl bg-neon-blue/10 border border-neon-blue/20 flex items-center justify-center text-neon-blue shadow-[0_0_15px_rgba(59,130,246,0.1)]">
                   <Settings2 size={18} />
                 </div>
              </div>

              <div className="space-y-10">
                 {/* Individual Config */}
                 <div className="space-y-4">
                    <div className="flex items-center justify-between mb-2">
                       <h4 className="text-[8px] font-mono font-black uppercase text-neon-flow tracking-widest px-3 py-1 bg-neon-flow/5 border border-neon-flow/20 rounded-full w-fit italic">CORE_INIT</h4>
                       <span className="text-[9px] font-mono font-bold text-zinc-600 uppercase tracking-widest">_LOCAL_DYN</span>
                    </div>
                    <div className="space-y-4">
                       <div className="space-y-2">
                          <label className="text-[8px] font-black uppercase tracking-[0.3em] text-zinc-500 px-1 italic">Session_Identifier</label>
                          <input 
                            type="text" 
                            value={config.name}
                            onChange={(e) => setConfig({...config, name: e.target.value})}
                            className="w-full bg-zinc-950/50 border border-white/5 rounded-xl px-4 py-3 text-white placeholder:text-zinc-800 font-mono text-xs focus:border-neon-blue outline-none transition-all shadow-inner uppercase tracking-widest"
                          />
                       </div>
                    </div>
                  </div>

                  {/* Settings Grid */}
                  <div className="space-y-6 pt-8 border-t border-white/5">
                    <div className="flex items-center justify-between">
                       <label className="text-[8px] font-black uppercase text-zinc-500 tracking-[0.3em] px-1 italic">Temporal_Drift (SEC)</label>
                       <span className="text-[10px] font-mono font-black text-neon-blue opacity-50">180_MAX</span>
                    </div>
                    <div className="flex items-center gap-6">
                       <input 
                         type="range" 
                         min="1" 
                         max="180" 
                         value={config.duration}
                         onChange={(e) => handleDurationChange(parseInt(e.target.value))}
                         className="flex-1 accent-white h-0.5 bg-white/10 rounded-full appearance-none cursor-pointer"
                       />
                       <span className="font-mono text-base font-black text-white min-w-[45px] tabular-nums">{config.duration}s</span>
                    </div>
                  </div>

                  <div className="space-y-4 pt-8 border-t border-white/5">
                    <label className="text-[8px] font-black uppercase text-zinc-500 tracking-[0.3em] px-1 italic">Operational_Pulse_Mode</label>
                    <div className="grid grid-cols-2 gap-2 p-1.5 bg-zinc-950 border border-white/5 rounded-2xl shadow-inner">
                       <button 
                         onClick={() => setConfig({...config, mode: 'TIMER'})}
                         className={cn(
                           "py-3 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all relative overflow-hidden",
                           config.mode === 'TIMER' ? "bg-white text-black shadow-2xl" : "text-zinc-600 hover:text-zinc-400"
                         )}
                       >
                         {config.mode === 'TIMER' && <motion.div layoutId="mode-bg" className="absolute inset-0 bg-white" />}
                         <span className="relative z-10">Timer_Exec</span>
                       </button>
                       <button 
                         onClick={() => setConfig({...config, mode: 'STOPWATCH'})}
                         className={cn(
                           "py-3 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all relative overflow-hidden",
                           config.mode === 'STOPWATCH' ? "bg-white text-black shadow-2xl" : "text-zinc-600 hover:text-zinc-400"
                         )}
                       >
                         {config.mode === 'STOPWATCH' && <motion.div layoutId="mode-bg" className="absolute inset-0 bg-white" />}
                         <span className="relative z-10">Stopwatch_Run</span>
                       </button>
                    </div>
                  </div>

                  <div className="mt-12 bg-white/[0.02] p-8 rounded-[32px] border border-white/5 text-white relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-[0.02] group-hover:opacity-[0.05] group-hover:rotate-12 transition-all duration-700">
                      <Save size={120} />
                    </div>
                    <div className="flex items-center gap-3 mb-4">
                       <div className="w-8 h-8 rounded-lg bg-neon-purple/10 border border-neon-purple/20 flex items-center justify-center text-neon-purple">
                          <Info size={16} />
                       </div>
                       <h4 className="text-[9px] font-black uppercase tracking-[0.2em] italic text-zinc-100 uppercase">Neural_Link_Status</h4>
                    </div>
                    <p className="text-[10px] font-medium leading-relaxed text-zinc-500">
                      Os dados guardados são locais a esta sessão. Estabeleça uma ligação neural (Sign Up) para sincronizar entre todos os nodes.
                    </p>
                  </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </MainLayout>
  );
}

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
    <div className="flex flex-col items-center justify-center py-20 w-full">
      <div className="text-center mb-16">
        <span className="text-[10px] font-mono font-black uppercase tracking-[0.5em] text-neon-emerald mb-4 block">PROTOCOL_ALPHA</span>
        <h2 className="text-3xl lg:text-6xl font-black italic uppercase tracking-tighter text-white mb-6">{config.name}</h2>
        <p className="text-zinc-500 font-medium max-w-2xl mx-auto text-lg leading-relaxed italic">"{config.description}"</p>
      </div>
      
      <div className="bg-black/40 border border-white/5 p-12 lg:p-20 rounded-[48px] shadow-2xl relative group">
        <div className="absolute inset-0 bg-neon-flow opacity-5 blur-[100px] pointer-events-none group-hover:opacity-10 transition-opacity" />
        <div className="absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-50" />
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
  return (
    <div className="w-full max-w-5xl">
      <div className="mb-20 text-center">
        <span className="text-[10px] font-mono font-black uppercase tracking-[0.5em] text-neon-blue mb-4 block">NEURAL_CLUSTER_v4</span>
        <h2 className="text-3xl lg:text-5xl font-black italic uppercase tracking-tighter text-white mb-4">{groupConfig.name}</h2>
        {groupConfig.description && <p className="text-zinc-500 font-medium italic mb-8">"{groupConfig.description}"</p>}
        <div className="flex items-center justify-center gap-6">
          <div className="flex items-center gap-3 text-[9px] font-mono font-black uppercase tracking-widest text-neon-emerald bg-white/[0.03] border border-white/5 px-6 py-2.5 rounded-full backdrop-blur-sm">
            <Users size={14} />
            <span>NODES_ACTIVE: 05</span>
          </div>
          <div className="flex items-center gap-3 text-[9px] font-mono font-black uppercase tracking-widest text-zinc-500 bg-white/[0.03] border border-white/5 px-6 py-2.5 rounded-full backdrop-blur-sm">
            <Zap size={14} />
            <span>ID: B-ALPHA-01</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="glass-surface !bg-zinc-900/10 !p-10 border-white/5 group hover:bg-zinc-900/20 transition-all rounded-[32px]">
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
        <div className="glass-surface !bg-zinc-900/20 !p-10 border-white/10 group hover:border-white/20 transition-all rounded-[32px]">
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
  return (
    <div className="space-y-16 w-full max-w-5xl">
      <div className="text-center">
        <span className="text-[10px] font-mono font-black uppercase tracking-[0.5em] text-neon-purple mb-4 block">GLOBAL_STRAT_MISSION</span>
        <h2 className="text-3xl lg:text-5xl font-black italic uppercase tracking-tighter text-white mb-4">{missionConfig.name}</h2>
        {missionConfig.description && <p className="text-zinc-500 font-medium italic mb-8">"{missionConfig.description}"</p>}
        <div className="flex items-center justify-center gap-6">
          <div className="flex items-center gap-3 text-[9px] font-mono font-black uppercase tracking-widest text-white bg-white/[0.03] border border-white/5 px-6 py-2.5 rounded-full backdrop-blur-sm">
            <Clock size={14} className="text-neon-purple" />
            <span>SYNC_MODE: {config.mode === 'TIMER' ? 'T-MINUS' : 'L-START'}</span>
          </div>
          <div className="flex items-center gap-3 text-[9px] font-mono font-black uppercase tracking-widest text-zinc-500 bg-white/[0.03] border border-white/5 px-6 py-2.5 rounded-full backdrop-blur-sm">
            <Layout size={14} />
            <span>TOPOLOGY: GRID_BETA</span>
          </div>
        </div>
      </div>

      <div className="glass-surface !bg-zinc-950/40 !p-10 lg:!p-16 border-white/5 rounded-[48px] shadow-2xl relative overflow-hidden group">
         <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:rotate-12 transition-transform duration-1000">
            <Target size={200} />
         </div>
         
         <div className="flex items-center gap-3 mb-16 relative z-10">
            <div className="w-12 h-12 bg-white/5 text-neon-flow border border-white/10 rounded-2xl flex items-center justify-center shadow-lg">
              <Target size={24} />
            </div>
            <div>
               <h3 className="text-2xl font-black italic uppercase tracking-tighter text-white leading-none mb-1">Combat_Ops: {missionConfig.name}</h3>
               <p className="text-[10px] font-mono font-bold text-zinc-600 uppercase tracking-widest">Neural_Deployment_Sector_07</p>
            </div>
         </div>
         <div className="grid grid-cols-1 md:grid-cols-2 gap-10 relative z-10">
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
