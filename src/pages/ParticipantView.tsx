
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { Timer } from '../components/Timer';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, User, ArrowLeft, Maximize2, Minimize2, Play, Activity, Smartphone, Zap, 
  Target, Volume2, Music, Waves, Shield, Cpu, Sliders
} from 'lucide-react';
import { audioEngine } from '../services/AudioEngine';
import { bluetoothService } from '../services/BluetoothService';
import { UserNav } from '../components/UserNav';
import { BottomNav } from '../components/BottomNav';
import { MobileHeader } from '../components/MobileHeader';
import { useDeviceType } from '../hooks/useDeviceType';
import { cn } from '../lib/utils';

import { useI18n } from '../lib/i18n';
import { EditableText } from '../components/EditableText';

export function ParticipantView() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const { isMobile } = useDeviceType();
  const { t } = useI18n();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [groupInfo, setGroupInfo] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [myTimerId, setMyTimerId] = useState(sessionStorage.getItem('timer_id'));
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [audioGateActive, setAudioGateActive] = useState(true);
  const [bpm, setBpm] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  
  // Binaural Controls
  const [noiseLevel, setNoiseLevel] = useState(0.5);
  const [alphaWaves, setAlphaWaves] = useState(0.3);

  useEffect(() => {
    const newSocket = io();
    setSocket(newSocket);
    
    if (groupId) {
      newSocket.emit('join-group', { groupId });
      const fetchGroupData = async () => {
        try {
          const res = await fetch(`/api/groups/${groupId}`);
          if (res.ok) {
            const data = await res.json();
            setGroupInfo(data.group);
            setParticipants(data.participants || []);
          }
        } catch (err) { console.error(err); }
      };
      fetchGroupData();
    }

    newSocket.on('timer-synced', (data: any) => {
      setParticipants(prev => prev.map(p => 
        p.timerId === data.timerId ? { ...p, currentTime: data.currentTime, status: data.status } : p
      ));

      if (data.status === 'RUNNING') {
        setIsPaused(false);
        audioEngine.startNoise('brown');
        triggerSensorialFeedback('RUNNING');
      } else if (data.status === 'PAUSED') {
        setIsPaused(true);
        audioEngine.stopAll();
      } else if (data.status === 'STOPPED') {
        setIsPaused(false);
        audioEngine.stopAll();
      }
    });

    return () => {
      newSocket.disconnect();
      audioEngine.stopAll();
      bluetoothService.disconnect();
    };
  }, [groupId]);

  const triggerSensorialFeedback = (type: string) => {
    if (navigator.vibrate) {
       if (type === 'RUNNING') navigator.vibrate([50, 30, 50]);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  };

  const handleAudioGate = async () => {
    await audioEngine.init();
    setAudioGateActive(false);
  };

  const myParticipant = participants.find(p => p.timerId === myTimerId) || participants[0];

  if (!myParticipant) {
    return (
      <div className="min-h-screen bg-transparent flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 border-4 border-neon-blue border-t-transparent rounded-full animate-spin"></div>
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500"><EditableText tKey="participant_syncing_protocol" /></p>
      </div>
    );
  }

  return (
    <div className={cn(
      "min-h-screen bg-transparent text-white flex flex-col font-sans relative transition-all duration-700",
      isPaused && "backdrop-blur-xl"
    )}>
      {/* Background Glow removed to use global fixed background */}

      {/* Global Pause Blur Overlay */}
      <AnimatePresence>
        {isPaused && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] backdrop-blur-[12px] bg-black/40 flex flex-col items-center justify-center"
          >
             <div className="p-8 glass-surface border border-white/10 rounded-[40px] text-center">
                <Target size={48} className="text-neon-purple mx-auto mb-6 animate-pulse" />
                <h2 className="heading-premium text-3xl mb-2 italic"><EditableText tKey="participant_flow_suspended" /></h2>
                <p className="text-[10px] font-black uppercase text-zinc-500 tracking-widest"><EditableText tKey="participant_wait_admin" /></p>
             </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Audio Gate Overlay */}
      <AnimatePresence>
        {audioGateActive && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[1000] bg-black flex flex-col items-center justify-center p-6 text-center select-none"
          >
             {/* Biometric Line Simulation */}
             <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="scan-line" />
             </div>

             <div 
               className="w-32 h-32 bg-white/5 border border-white/10 rounded-[48px] flex items-center justify-center mb-12 group cursor-pointer hover:border-neon-flow transition-all duration-700 relative" 
               onClick={handleAudioGate}
             >
                <div className="absolute inset-0 bg-neon-flow blur-3xl opacity-20 group-hover:opacity-40 transition-opacity" />
                <div className="w-20 h-20 bg-neon-flow rounded-3xl flex items-center justify-center shadow-[0_0_40px_rgba(147,51,234,0.5)] z-10">
                   <Target size={40} className="text-white" />
                </div>
             </div>

             <motion.div
               initial={{ y: 20, opacity: 0 }}
               animate={{ y: 0, opacity: 1 }}
               transition={{ delay: 0.3 }}
             >
               <h2 className="text-5xl font-black italic uppercase tracking-tighter text-white mb-4">Focus_Zone <span className="text-neon-blue">V4.0</span></h2>
               <p className="text-zinc-600 max-w-sm mx-auto mb-16 text-[10px] font-black uppercase tracking-[0.4em] leading-loose italic">
                 <EditableText tKey="participant_gate_desc" />
               </p>
               <button 
                 onClick={handleAudioGate}
                 className="px-16 py-6 bg-white text-black font-black uppercase tracking-[0.4em] italic rounded-2xl hover:scale-105 active:scale-95 transition-all shadow-[0_0_50px_rgba(255,255,255,0.1)] text-lg"
               >
                 <EditableText tKey="participant_gate_action" />
               </button>
             </motion.div>

             {/* Tech ID code at bottom */}
             <div className="absolute bottom-12 font-mono text-[8px] text-zinc-800 uppercase tracking-[0.5em] italic">
               ID_VERIFICATION_STATUS: <span className="text-neon-emerald">PENDING_INPUT</span>
             </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Bar */}
      {isMobile ? (
        <MobileHeader />
      ) : (
        <header className="h-20 lg:h-24 bg-black border-b border-white/5 flex items-center justify-between px-6 lg:px-12 sticky top-0 z-[100] italic">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-4 cursor-pointer" onClick={() => navigate('/')}>
               <div className="w-10 h-10 bg-neon-flow rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(147,51,234,0.3)]">
                  <Target size={18} className="text-white" />
               </div>
               <h1 className="font-black text-2xl tracking-tighter uppercase hidden md:block">iLeve</h1>
            </div>
            
            <div className="h-8 w-px bg-white/5" />
  
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-neon-emerald animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white italic">{groupInfo?.name || t('participant_default_session')}</span>
              </div>
              <span className="text-[8px] font-bold text-zinc-600 uppercase tracking-widest mt-1">VETOR: TR-{groupId?.slice(0,6).toUpperCase()}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="hidden xl:flex items-center gap-4 bg-black/40 px-6 py-3 rounded-2xl border border-white/5">
               <div className="flex gap-1.5 h-4 items-end">
                  {[...Array(8)].map((_, i) => (
                    <motion.div 
                      key={i} 
                      animate={{ height: ['40%', '100%', '60%'] }}
                      transition={{ repeat: Infinity, duration: 1 + Math.random(), delay: i*0.1 }}
                      className="w-1 bg-neon-blue rounded-full opacity-60" 
                    />
                  ))}
               </div>
               <span className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-500 italic"><EditableText tKey="participant_syncing_matrix" /></span>
            </div>
            <UserNav />
            <button 
               onClick={toggleFullscreen}
               className="w-14 h-14 flex items-center justify-center rounded-2xl bg-white/5 border border-white/5 text-zinc-600 hover:text-white transition-all hover:bg-white/10"
            >
               {isFullscreen ? <Minimize2 size={22} /> : <Maximize2 size={22} />}
            </button>
          </div>
        </header>
      )}

      {/* Main Focus Area */}
      <main className={cn(
        "layout-main flex-1 flex flex-col xl:flex-row items-center gap-16 p-8 lg:p-16 relative z-10 italic",
        isMobile ? "pt-24 pb-32" : "h-full pt-0 pb-0"
      )}>
        <div className="flex-1 flex flex-col items-center justify-center relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={myParticipant.timerId}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center w-full"
            >
              <div className="relative group p-4 w-full flex justify-center">
                 {/* Aura de foco rítmica */}
                 <div className={cn(
                   "absolute -inset-40 bg-neon-blue/5 blur-[120px] rounded-full transition-opacity duration-[2000ms] pointer-events-none",
                   myParticipant.status === 'RUNNING' ? "opacity-100 animate-pulse" : "opacity-0"
                 )} />
                 
                 <div className="w-full max-w-[40vw] aspect-square flex items-center justify-center">
                    <Timer 
                      id={myParticipant.timerId}
                      name={myParticipant.name}
                      duration={myParticipant.duration}
                      currentTime={myParticipant.currentTime}
                      status={myParticipant.status}
                      photoUrl={myParticipant.photoUrl}
                      isLarge
                      onUpdate={(data) => {
                         socket?.emit('timer-update', { groupId, missionId: groupInfo?.mission_id, timerId: data.id, currentTime: data.currentTime, status: data.status });
                      }}
                    />
                 </div>
              </div>

              {/* Enhanced Visual Progress */}
              <div className="mt-20 w-full max-w-md">
                <div className="flex justify-between text-[11px] font-black uppercase tracking-[0.4em] mb-6 text-zinc-600 italic">
                  <span className="flex items-center gap-3"><Activity size={14} className="text-neon-blue" /> <EditableText tKey="participant_flow_integrity" /></span>
                  <span className="text-white drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]"><EditableText tKey="participant_status_synced" /></span>
                </div>
                <div className="flex gap-3 h-1.5">
                  {[0.8, 0.6, 0.4, 0.2, 0].map((val, idx) => (
                    <div 
                      key={idx} 
                      className="flex-1 relative"
                    >
                       <div className={cn(
                          "absolute inset-0 rounded-full transition-all duration-[1500ms]", 
                          myParticipant.currentTime <= myParticipant.duration * val ? "bg-neon-flow shadow-[0_0_15px_rgba(147,51,234,0.5)]" : "bg-white/5"
                       )} />
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Sidebar Controls: Sensorial Panel */}
        <aside className="w-full xl:w-96 flex flex-col gap-8 shrink-0">
           <div className="glass-card border border-white/5 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-neon-purple/5 blur-[40px] pointer-events-none" />
              
              <div className="flex items-center gap-5 mb-10">
                 <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10 group-hover:scale-105 transition-transform">
                    <Music size={24} className="text-neon-purple drop-shadow-[0_0_8px_rgba(147,51,234,0.5)]" />
                 </div>
                 <div>
                    <h3 className="text-sm font-black uppercase tracking-[0.3em] italic"><EditableText tKey="participant_sensorial_engine" /></h3>
                    <p className="text-[9px] font-black uppercase text-zinc-700 tracking-[0.4em] mt-2 italic"><EditableText tKey="participant_sensorial_standard" /></p>
                 </div>
              </div>

              <div className="space-y-12">
                 <div className="space-y-5">
                    <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500 italic">
                       <span className="flex items-center gap-3"><Waves size={16} className="text-zinc-700"/> <EditableText tKey="participant_white_noise" /></span>
                       <span className="text-white">{Math.round(noiseLevel * 100)}%</span>
                    </div>
                    <input 
                       type="range" 
                       min="0" max="1" step="0.01" 
                       value={noiseLevel}
                       onChange={(e) => setNoiseLevel(parseFloat(e.target.value))}
                       className="w-full h-1.5 bg-black/40 rounded-full appearance-none cursor-pointer accent-neon-purple hover:accent-white transition-colors"
                    />
                 </div>

                 <div className="space-y-5">
                    <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500 italic">
                       <span className="flex items-center gap-3"><Zap size={16} className="text-zinc-700"/> <EditableText tKey="participant_alpha_waves" /></span>
                       <span className="text-white">{Math.round(alphaWaves * 100)}%</span>
                    </div>
                    <input 
                       type="range" 
                       min="0" max="1" step="0.01" 
                       value={alphaWaves}
                       onChange={(e) => setAlphaWaves(parseFloat(e.target.value))}
                       className="w-full h-1.5 bg-black/40 rounded-full appearance-none cursor-pointer accent-neon-blue hover:accent-white transition-colors"
                    />
                 </div>
              </div>

              <div className="mt-12 pt-8 border-t border-white/5 flex justify-center">
                 <button 
                   onClick={() => navigator.vibrate?.([100, 50, 100])}
                   className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.4em] text-zinc-700 hover:text-white transition-all italic hover:scale-105"
                 >
                    <Smartphone size={16} className="text-neon-emerald" /> <EditableText tKey="participant_sync_haptics" />
                 </button>
              </div>
           </div>

           <div className="glass-card border border-white/5 py-8">
              <h4 className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-600 mb-6 px-2 italic"><EditableText tKey="participant_active_nodes" /></h4>
              <div className="flex -space-x-4 overflow-hidden px-2">
                 {participants.map((p, idx) => (
                    <motion.div 
                      key={p.timerId}
                      layoutId={`avatar-${p.timerId}`}
                      className="w-14 h-14 rounded-2xl border-4 border-black bg-zinc-900 flex items-center justify-center text-sm font-black ring-1 ring-white/10 hover:z-10 transition-all cursor-pointer overflow-hidden group grayscale hover:grayscale-0"
                    >
                       {p.photoUrl ? (
                         <img src={p.photoUrl} className="w-full h-full object-cover" alt="" />
                       ) : (
                         <span className="text-white opacity-40 group-hover:opacity-100">{p.name[0]}</span>
                       )}
                    </motion.div>
                 ))}
                 <button className="w-14 h-14 rounded-2xl border-2 border-dashed border-white/10 flex items-center justify-center hover:border-white/30 transition-all group bg-white/5">
                    <Users size={18} className="text-zinc-700 group-hover:text-white transition-colors" />
                 </button>
              </div>
              <div className="mt-6 px-2">
                 <p className="text-[8px] font-black text-zinc-800 uppercase tracking-[0.5em] italic"><EditableText tKey="participant_cluster_info" /></p>
              </div>
           </div>
        </aside>
      </main>

      {/* Advanced Telemetry Footer */}
      <footer className="px-12 py-8 border-t border-white/5 glass-surface flex flex-wrap gap-x-16 gap-y-6 items-center font-mono text-[10px] uppercase tracking-[0.4em] text-zinc-800 italic relative z-[100] mt-auto">
         <div className="flex items-center gap-3">
            <Shield size={14} className="text-neon-emerald drop-shadow-[0_0_5px_rgba(16,185,129,0.3)]" />
            <span className="text-white/40">Secure_Flow_SLA</span>
         </div>
         <div className="flex items-center gap-3">
            <Zap size={14} className="text-neon-purple" />
            <span className="text-white/40">Latency: <span className="text-white font-black">04ms</span></span>
         </div>
         <div className="flex items-center gap-3">
            <Activity size={14} className="text-neon-blue" />
            <span className="text-white/40">Sync_Metric: <span className="text-white font-black">99.98%</span></span>
         </div>
         <div className="flex items-center gap-3">
            <Cpu size={14} className="text-zinc-700" />
            <span className="text-white/40">Load: <span className="text-white font-black">1.2%</span></span>
         </div>
         <div className="ml-auto flex items-center gap-4 text-white/20 italic">
            <div className="flex gap-1 h-3">
               {[...Array(4)].map((_, i) => <div key={i} className="w-1 bg-white/10 rounded-full animate-pulse" />)}
            </div>
            [SYSTEM_NODE_01_STABLE]
         </div>
      </footer>
      {isMobile && (
        <div className="fixed bottom-0 left-0 right-0 z-[200] pb-[env(safe-area-inset-bottom)] bg-black">
          <BottomNav />
        </div>
      )}
    </div>
  );
}
