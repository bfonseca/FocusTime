
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { Timer } from '../components/Timer';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, User, ArrowLeft, Maximize2, Minimize2, Play, Activity, Smartphone, Zap, 
  Target
} from 'lucide-react';
import { audioEngine } from '../services/AudioEngine';
import { bluetoothService } from '../services/BluetoothService';
import { cn } from '../lib/utils';

export function ParticipantView() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [groupInfo, setGroupInfo] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [myTimerId, setMyTimerId] = useState(sessionStorage.getItem('timer_id'));
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [audioGateActive, setAudioGateActive] = useState(true);
  const [bpm, setBpm] = useState<number | null>(null);
  const [glowColor, setGlowColor] = useState('transparent');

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
        } catch (err) {
          console.error("Erro ao carregar dados do grupo:", err);
        }
      };
      
      fetchGroupData();
    }

    newSocket.on('timer-synced', (data: any) => {
      setParticipants(prev => prev.map(p => 
        p.timerId === data.timerId ? { ...p, currentTime: data.currentTime, status: data.status } : p
      ));

      // Audio Sync Logic
      if (data.status === 'RUNNING') {
        audioEngine.startNoise('brown');
        triggerSensorialFeedback('RUNNING');
      } else if (data.status === 'STOPPED' || data.status === 'PAUSED') {
        audioEngine.stopAll();
      }
    });

    newSocket.on('mission-pulse', (data: any) => {
       triggerSensorialFeedback('PULSE');
    });

    return () => {
      newSocket.disconnect();
      audioEngine.stopAll();
      bluetoothService.disconnect();
    };
  }, [groupId]);

  const triggerSensorialFeedback = (type: string) => {
    if (navigator.vibrate) {
       if (type === 'RUNNING') navigator.vibrate([100, 50, 100]);
       if (type === 'PULSE') navigator.vibrate(50);
    }
    
    if (type === 'RUNNING') {
       setGlowColor('rgba(16, 185, 129, 0.15)');
       setTimeout(() => setGlowColor('transparent'), 1000);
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

  if (!myParticipant) return <div className="text-text-primary p-10 bg-bg-primary h-screen italic font-medium flex items-center justify-center">A sincronizar sessão...</div>;

  return (
    <div 
      className="min-h-screen bg-bg-secondary text-text-primary flex flex-col overflow-y-auto font-sans relative transition-all duration-1000"
      style={{ boxShadow: `inset 0 0 100px ${glowColor}` }}
    >
      {/* Audio Gate Overlay */}
      <AnimatePresence>
        {audioGateActive && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-white flex flex-col items-center justify-center p-6 lg:p-10 text-center"
          >
            <div className="w-20 h-20 lg:w-24 lg:h-24 bg-bg-primary rounded-full flex items-center justify-center mb-8 animate-pulse border border-border-subtle">
              <Play className="w-8 h-8 lg:w-10 lg:h-10 text-black fill-current" />
            </div>
            <h2 className="text-3xl lg:text-4xl font-black text-black mb-4 uppercase tracking-tighter italic">Motor Sensorial iLeve</h2>
            <p className="text-text-secondary max-w-sm mb-12 text-sm lg:text-base font-medium">Ativa o som binaural e o feedback tátil de alta fidelidade para esta missão.</p>
            <button 
              onClick={handleAudioGate}
              className="px-10 py-5 lg:px-12 lg:py-6 bg-black text-white rounded-full font-black uppercase tracking-widest hover:scale-105 transition-transform shadow-2xl shadow-black/10 text-xs lg:text-sm"
            >
              Ativar Experiência
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Header Bar (Theme Style) */}
      <header className="h-20 lg:h-16 border-b border-border-subtle flex flex-col lg:flex-row items-center justify-between px-6 lg:px-8 bg-white/80 backdrop-blur-md sticky top-0 z-10 py-2 lg:py-0 gap-2 lg:gap-0">
        <div className="flex items-center gap-4 lg:gap-6">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
            <span className="font-bold text-xs lg:text-sm tracking-tight text-black text-left">Sessão em Direto: <span className="text-text-secondary font-medium">{groupInfo?.name}</span></span>
          </div>
          <span className="hidden lg:inline text-border-subtle">|</span>
          <div className="text-[10px] lg:text-xs text-text-secondary font-bold uppercase tracking-widest">Grupo: <span className="text-black font-mono font-bold">TR-{groupId?.slice(0,4).toUpperCase()}</span></div>
        </div>
        <div className="flex items-center gap-4">
          <button 
             onClick={() => navigate('/login')}
             className="px-4 py-2 text-[10px] font-black uppercase tracking-widest bg-white border border-border-subtle text-text-primary rounded-full hover:bg-bg-primary transition-all shadow-sm"
          >
             Sair da Sessão
          </button>
          <button 
             onClick={toggleFullscreen}
             className="w-10 h-10 flex items-center justify-center rounded-full bg-black text-white hover:scale-105 transition-all shadow-lg shadow-black/5"
          >
             {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </header>

      {/* Main Focus Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 lg:p-12 relative min-h-[60vh]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(0,0,0,0.03)_0%,transparent_60%)] -z-10" />
        
        <AnimatePresence mode="wait">
          {myParticipant.currentTime === 0 && myParticipant.status !== 'STOPPED' ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[#D1FF00] p-10 rounded-[40px] text-black text-center shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <Target size={120} />
              </div>
              <h2 className="text-4xl font-black italic uppercase tracking-tighter mb-4">Missão Cumprida!</h2>
              <p className="text-sm font-medium mb-8 max-w-xs mx-auto">Conseguiste manter o foco. Partilha a iLeve com a tua equipa e ganha meses extra de Pro.</p>
              <button 
                onClick={() => {}}
                className="w-full bg-black text-white py-4 rounded-2xl font-black uppercase tracking-widest text-xs hover:scale-105 transition-all shadow-xl"
              >
                Convidar Equipa
              </button>
            </motion.div>
          ) : (
            <motion.div
              key={myParticipant.timerId}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center w-full max-w-lg"
            >
              <div className="scale-75 md:scale-100">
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
              
              {/* Block Progress indicator from theme */}
              <div className="mt-8 lg:mt-16 w-64 text-center">
                <div className="flex justify-between text-[10px] font-black uppercase tracking-widest mb-3 text-text-secondary italic">
                  <span>Sessão em Curso</span>
                  <span className="text-black">Progresso Ativo</span>
                </div>
                <div className="flex gap-1.5">
                  <div className={cn("h-2 flex-1 rounded-full", myParticipant.currentTime < myParticipant.duration * 0.8 ? "bg-black" : "bg-bg-primary")}></div>
                  <div className={cn("h-2 flex-1 rounded-full", myParticipant.currentTime < myParticipant.duration * 0.6 ? "bg-black" : "bg-bg-primary")}></div>
                  <div className={cn("h-2 flex-1 rounded-full", myParticipant.currentTime < myParticipant.duration * 0.4 ? "bg-black" : "bg-bg-primary")}></div>
                  <div className={cn("h-2 flex-1 rounded-full", myParticipant.currentTime < myParticipant.duration * 0.2 ? "bg-black" : "bg-bg-primary")}></div>
                  <div className={cn("h-2 flex-1 rounded-full", myParticipant.currentTime === 0 ? "bg-black" : "bg-bg-primary")}></div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Participant Grid (Footer From Theme) */}
      <div className="h-auto min-h-[200px] bg-white border-t border-border-subtle px-6 lg:px-8 py-5">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-text-secondary italic">Participantes Ativos ({participants.length})</h3>
          <div className="flex gap-2">
             <span className="text-[10px] bg-bg-primary px-2.5 py-1 rounded-lg border border-border-subtle font-black uppercase tracking-tighter text-text-secondary">Modo Sequencial</span>
          </div>
        </div>
        
        <div className="flex gap-4 overflow-x-auto pb-6 scrollbar-hide">
          {participants.map(p => (
            <motion.div key={p.timerId} layout className="shrink-0">
              <Timer 
                id={p.timerId}
                name={p.name}
                duration={p.duration}
                currentTime={p.currentTime}
                status={p.status}
                photoUrl={p.photoUrl}
                readOnly
              />
            </motion.div>
          ))}
          
          {/* Invite placeholder from theme */}
          <div className="min-w-[160px] h-[100px] rounded-2xl border-2 border-dashed border-border-subtle flex items-center justify-center hover:border-text-secondary cursor-pointer transition-colors group bg-transparent">
            <div className="flex flex-col items-center gap-1.5">
              <Users size={20} className="text-text-secondary group-hover:text-black" />
              <span className="text-[10px] text-text-secondary font-bold uppercase tracking-wider">Convidar</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
