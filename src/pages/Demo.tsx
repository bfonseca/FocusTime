
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Pause, RotateCcw, Users, Target, Layout, 
  ChevronLeft, PlayCircle, Clock, Zap, Info, Settings2, History, AlertTriangle, Save, X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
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
    <div className="min-h-screen bg-bg-primary text-text-primary font-sans flex flex-col">
      {/* Top Navigation */}
      <header className="h-20 lg:h-24 bg-white/80 backdrop-blur-md border-b border-border-subtle sticky top-0 z-[100] px-6 lg:px-12 flex items-center justify-between">
        <div className="flex items-center gap-4 lg:gap-8">
           <button 
             onClick={() => navigate(-1)}
             className="w-10 h-10 border border-zinc-200 rounded-xl flex items-center justify-center hover:bg-zinc-50 transition-colors"
           >
             <ChevronLeft size={20} />
           </button>
           <div className="hidden md:flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
             <div className="w-8 h-8 bg-black text-white rounded-lg flex items-center justify-center font-bold text-sm">FT</div>
             <span className="font-bold text-xl uppercase italic tracking-tight">{t('demo_sandbox') || "Sandbox Demo"}</span>
           </div>
        </div>

        <div className="flex p-1 bg-zinc-100 rounded-2xl border border-zinc-200 shadow-inner">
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

        <div className="flex items-center gap-4">
           <button 
             onClick={() => setShowConfig(!showConfig)}
             className={cn(
               "w-10 h-10 rounded-xl flex items-center justify-center transition-all border",
               showConfig ? "bg-black text-white border-black" : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
             )}
           >
             <Settings2 size={20} />
           </button>
           <UserNav />
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
        {/* Main Sandbox */}
        <main className="flex-1 p-6 lg:p-12 overflow-y-auto w-full">
           <AnimatePresence>
             {config.duration >= 180 && (
               <motion.div 
                 initial={{ opacity: 0, height: 0 }}
                 animate={{ opacity: 1, height: 'auto' }}
                 exit={{ opacity: 0, height: 0 }}
                 className="max-w-5xl mx-auto mb-8 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-4 text-amber-800 text-xs font-bold uppercase tracking-widest"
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
               className="max-w-5xl mx-auto"
             >
               {activeTab === 'individual' && <IndividualDemo config={config} onStop={addHistoryEntry} />}
               {activeTab === 'group' && <GroupDemo config={config} onStop={addHistoryEntry} groupConfig={groupConfig} />}
               {activeTab === 'mission' && <MissionDemo config={config} onStop={addHistoryEntry} missionConfig={missionConfig} />}
             </motion.div>
           </AnimatePresence>

           {/* Simulated History */}
           {history.length > 0 && (
             <section className="max-w-5xl mx-auto mt-20 pt-10 border-t border-zinc-100">
                <div className="flex items-center gap-2 mb-8">
                   <History size={18} className="text-zinc-400" />
                   <h3 className="font-black italic uppercase tracking-widest text-sm">{t('demo_history') || "Registos da Sessão (Simulado)"}</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   {history.map(entry => (
                     <div key={entry.id} className="p-5 bg-zinc-50 border border-zinc-100 rounded-2xl flex justify-between items-center group hover:border-black hover:bg-white transition-all shadow-sm">
                        <div className="flex flex-col">
                           <span className="text-[9px] font-black uppercase text-zinc-400 tracking-widest mb-1 italic">{entry.timestamp}</span>
                           <span className="font-black text-sm uppercase italic tracking-tight">{entry.name}</span>
                        </div>
                        <div className="text-right">
                           <span className="text-[10px] font-bold uppercase text-zinc-400 block tracking-widest">{entry.mode}</span>
                           <span className="font-bold text-xs">{entry.finalTime}s / {entry.duration}s</span>
                        </div>
                     </div>
                   ))}
                </div>
             </section>
           )}
        </main>

        {/* Configuration Panel (Slide out) */}
        <AnimatePresence>
          {showConfig && (
            <motion.aside 
              initial={{ x: '100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0 }}
              className="fixed lg:relative right-0 top-0 bottom-0 w-full lg:w-80 bg-white border-l border-zinc-200 z-[110] lg:z-10 p-8 shadow-2xl lg:shadow-none overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-10">
                 <EditableText tKey="sandbox_params" as="h3" className="text-lg font-black uppercase italic tracking-tighter" />
                 <button onClick={() => setShowConfig(false)} className="lg:hidden text-zinc-400 focus:outline-none"><X size={24} /></button>
              </div>

              <div className="space-y-8 pb-12">
                 {/* Individual Config */}
                 <div className="space-y-4">
                    <div className="flex items-center justify-between">
                       <h4 className="text-[9px] font-black uppercase text-[#D1FF00] tracking-widest bg-zinc-950 px-3 py-1 rounded-full w-fit">{t('individual') || "Individual"}</h4>
                       <span className="text-[10px] font-bold text-zinc-400">DEMO V1</span>
                    </div>
                    <div className="form-group font-sans">
                       <label className="form-label">{t('demo_individual_name') || "Nome Individual"}</label>
                       <input 
                         type="text" 
                         value={config.name}
                         onChange={(e) => setConfig({...config, name: e.target.value})}
                         className="form-input !bg-zinc-50 !border-zinc-100 !text-black !p-4 !rounded-xl"
                       />
                    </div>
                    <div className="form-group font-sans">
                       <label className="form-label font-sans">Descrição Individual</label>
                       <input 
                         type="text" 
                         value={config.description}
                         onChange={(e) => setConfig({...config, description: e.target.value})}
                         className="form-input !bg-zinc-50 !border-zinc-100 !text-black !p-4 !rounded-xl"
                       />
                    </div>
                  </div>

                  {/* Group Config */}
                 <div className="space-y-4 pt-8 border-t border-zinc-100">
                    <h4 className="text-[9px] font-black uppercase text-zinc-400 tracking-widest">{t('sidebar_groups') || "Grupo"}</h4>
                    <div className="form-group">
                       <label className="form-label">{t('demo_group_name') || "Nome do Grupo"}</label>
                       <input 
                         type="text" 
                         value={groupConfig.name}
                         onChange={(e) => setGroupConfig({...groupConfig, name: e.target.value})}
                         className="form-input !bg-zinc-50 !border-zinc-100 !text-black !p-4 !rounded-xl"
                       />
                    </div>
                    <div className="form-group">
                       <label className="form-label">{t('demo_group_desc') || "Descrição"}</label>
                       <textarea 
                         rows={2}
                         value={groupConfig.description}
                         onChange={(e) => setGroupConfig({...groupConfig, description: e.target.value})}
                         className="form-textarea !bg-zinc-50 !border-zinc-100 !text-black !p-4 !rounded-xl"
                       />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                       <div className="form-group">
                          <label className="form-label">Participantes</label>
                          <input 
                            type="number" 
                            defaultValue={5}
                            className="form-input !bg-zinc-50 !border-zinc-100 !text-black !p-4 !rounded-xl"
                          />
                       </div>
                       <div className="form-group">
                          <label className="form-label">Password</label>
                          <input 
                            type="password" 
                            placeholder="••••"
                            className="form-input !bg-zinc-50 !border-zinc-100 !text-black !p-4 !rounded-xl"
                          />
                       </div>
                    </div>
                 </div>

                 {/* Mission Config */}
                 <div className="space-y-4 pt-8 border-t border-zinc-100">
                    <h4 className="text-[9px] font-black uppercase text-zinc-400 tracking-widest">{t('sidebar_missions') || "Missão"}</h4>
                    <div className="form-group">
                       <label className="form-label">{t('mission_name') || "Nome da Missão"}</label>
                       <input 
                         type="text" 
                         value={missionConfig.name}
                         onChange={(e) => setMissionConfig({...missionConfig, name: e.target.value})}
                         className="form-input !bg-zinc-50 !border-zinc-100 !text-black !p-4 !rounded-xl"
                       />
                    </div>
                    <div className="form-group">
                       <label className="form-label">{t('mission_desc') || "Descrição"}</label>
                       <textarea 
                         rows={2}
                         value={missionConfig.description}
                         onChange={(e) => setMissionConfig({...missionConfig, description: e.target.value})}
                         className="form-textarea !bg-zinc-50 !border-zinc-100 !text-black !p-4 !rounded-xl"
                       />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                       <div className="form-group">
                          <label className="form-label">{t('clock_mode') || "Modo Relógio"}</label>
                          <select className="form-select !bg-zinc-50 !border-zinc-100 !text-black !p-4 !rounded-xl !appearance-auto font-bold">
                             <option>{t('timer') || "Temporizador"}</option>
                             <option>{t('stopwatch') || "Cronómetro"}</option>
                          </select>
                       </div>
                       <div className="form-group">
                          <label className="form-label">{t('duration_mode') || "Distribuição"}</label>
                          <select className="form-select !bg-zinc-50 !border-zinc-100 !text-black !p-4 !rounded-xl !appearance-auto font-mono font-bold">
                             <option>TOTAL</option>
                             <option>DIVIDIDA</option>
                          </select>
                       </div>
                    </div>
                  </div>

                 <div className="space-y-4 pt-8 border-t border-zinc-100">
                    <div className="flex items-center justify-between">
                       <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1">{t('duration_label') || "Duração"} (SEG)</label>
                       <span className="text-[10px] font-black text-black">MAX: 180s</span>
                    </div>
                    <div className="flex items-center gap-4">
                       <input 
                         type="range" 
                         min="1" 
                         max="180" 
                         value={config.duration}
                         onChange={(e) => handleDurationChange(parseInt(e.target.value))}
                         className="flex-1 accent-black h-1 bg-zinc-100 rounded-full appearance-none cursor-pointer"
                       />
                       <span className="font-mono text-xs font-black min-w-[30px]">{config.duration}s</span>
                    </div>
                 </div>

                 <div className="space-y-2 pt-4 border-t border-zinc-100">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1">{t('clock_mode') || "Modo do Relógio Global"}</label>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-100 rounded-xl border border-zinc-200">
                       <button 
                         onClick={() => setConfig({...config, mode: 'TIMER'})}
                         className={cn(
                           "py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all",
                           config.mode === 'TIMER' ? "bg-white text-black shadow-sm" : "text-zinc-500 hover:text-zinc-700"
                         )}
                       >
                         {t('timer') || "Temporizador"}
                       </button>
                       <button 
                         onClick={() => setConfig({...config, mode: 'STOPWATCH'})}
                         className={cn(
                           "py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all",
                           config.mode === 'STOPWATCH' ? "bg-white text-black shadow-sm" : "text-zinc-500 hover:text-zinc-700"
                         )}
                       >
                         {t('stopwatch') || "Cronómetro"}
                       </button>
                    </div>
                 </div>

                 <div className="mt-12 bg-zinc-950 p-6 rounded-3xl text-white">
                    <Save className="text-[#D1FF00] mb-4" size={24} />
                    <h4 className="text-xs font-black uppercase tracking-widest mb-2 italic">{t('demo_save_notice') || "Aviso de Registo"}</h4>
                    <p className="text-[9px] font-medium leading-relaxed opacity-60">Os dados guardados durante a demonstração são locais. Cria uma conta para sincronizar entre dispositivos e aceder a todas as ferramentas premium.</p>
                 </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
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

const IndividualDemo = ({ config, onStop }: { config: SandboxConfig, onStop: any }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh]">
      <div className="text-center mb-16">
        <h2 className="text-5xl lg:text-7xl font-black italic uppercase tracking-tight mb-4">{config.name}</h2>
        <p className="text-zinc-500 font-medium max-w-2xl mx-auto text-lg">{config.description}</p>
      </div>
      
      <div className="p-16 bg-white border border-border-subtle rounded-[60px] shadow-2xl shadow-black/5">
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
        <h2 className="text-4xl font-black italic uppercase tracking-tight mb-2">{groupConfig.name} · Grupo</h2>
        {groupConfig.description && <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest italic mb-4">{groupConfig.description}</p>}
        <div className="flex items-center justify-center gap-6 mt-4">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#D1FF00] bg-black px-4 py-2 rounded-full">
            <Users size={12} />
            <span>{t('sidebar_participants')}: 5</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-zinc-400 bg-zinc-100 px-4 py-2 rounded-full">
            <Zap size={12} />
            <span>ID: B-ALPHA-01</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="p-12 bg-white border border-zinc-100 rounded-[40px] shadow-sm">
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
        <div className="p-12 bg-white border border-zinc-100 rounded-[40px] shadow-sm">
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
    <div>
      <div className="mb-16 text-center">
        <h2 className="text-4xl font-black italic uppercase tracking-tight mb-2">{missionConfig.name} · Missão</h2>
        {missionConfig.description && <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest italic mb-4">{missionConfig.description}</p>}
        <div className="flex items-center justify-center gap-6 mt-4">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white bg-black px-4 py-2 rounded-full">
            <Clock size={12} />
            <span>{config.mode === 'TIMER' ? (t('timer') || 'Temporizador') : (t('stopwatch') || 'Cronómetro')}</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-zinc-400 bg-zinc-100 px-4 py-2 rounded-full">
            <Layout size={12} />
            <span>TOTAL</span>
          </div>
        </div>
      </div>

      <div className="space-y-12">
        <div className="bg-white border border-zinc-100 rounded-[40px] p-10 shadow-sm">
           <div className="flex items-center gap-3 mb-10">
              <div className="w-10 h-10 bg-black text-[#D1FF00] rounded-xl flex items-center justify-center">
                <Target size={20} />
              </div>
              <h3 className="text-xl font-black italic uppercase tracking-widest">{missionConfig.name}</h3>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <Timer 
                id="m1" 
                name={`${missionConfig.name} / Unidade 01`} 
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
                name={`${missionConfig.name} / Unidade 02`} 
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
    </div>
  );
};
