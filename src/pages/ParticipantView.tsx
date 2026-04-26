
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { Timer } from '../components/Timer';
import { motion, AnimatePresence } from 'motion/react';
import { Users, User, ArrowLeft, Maximize2, Minimize2, Play } from 'lucide-react';
import { audioEngine } from '../services/AudioEngine';
import { bluetoothService } from '../services/BluetoothService';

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
      } else if (data.status === 'STOPPED' || data.status === 'PAUSED') {
        audioEngine.stopAll();
      }
    });

    return () => {
      newSocket.disconnect();
      audioEngine.stopAll();
      bluetoothService.disconnect();
    };
  }, [groupId]);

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
    <div className="min-h-screen bg-bg-secondary text-text-primary flex flex-col overflow-hidden font-sans">
      {/* Audio Gate Overlay */}
      <AnimatePresence>
        {audioGateActive && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center p-10 text-center"
          >
            <div className="w-24 h-24 bg-white/10 rounded-full flex items-center justify-center mb-8 animate-pulse">
              <Play className="w-10 h-10 text-white fill-current" />
            </div>
            <h2 className="text-4xl font-black text-white mb-4 uppercase tracking-tighter italic">Motor Sensorial iLeve</h2>
            <p className="text-zinc-500 max-w-sm mb-12 font-medium">Ativa o som binaural e o feedback tátil de alta fidelidade para esta missão.</p>
            <button 
              onClick={handleAudioGate}
              className="px-12 py-6 bg-white text-black rounded-full font-black uppercase tracking-widest hover:scale-105 transition-transform shadow-2xl shadow-white/10"
            >
              Ativar Experiência
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Header Bar (Theme Style) */}
      <header className="h-16 border-b border-border-subtle flex items-center justify-between px-8 bg-white/80 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
            <span className="font-bold text-sm tracking-tight">Sessão em Direto: <span className="text-text-secondary font-medium">{groupInfo?.name}</span></span>
          </div>
          <span className="text-border-subtle">|</span>
          <div className="text-xs text-text-secondary font-bold uppercase tracking-widest">Grupo: <span className="text-black font-mono font-bold">TR-{groupId?.slice(0,4).toUpperCase()}</span></div>
        </div>
        <div className="flex items-center gap-4">
          <button 
             onClick={() => navigate('/dashboard')}
             className="px-4 py-2 text-xs font-bold bg-white border border-border-subtle text-text-primary rounded-full hover:bg-bg-primary transition-all shadow-sm"
          >
             Sair da Sessão
          </button>
          <button 
             onClick={toggleFullscreen}
             className="w-10 h-10 flex items-center justify-center rounded-full bg-black text-white hover:scale-105 transition-all shadow-lg shadow-black/10"
          >
             {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </header>

      {/* Main Focus Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-12 relative">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(0,0,0,0.01)_0%,transparent_60%)] -z-10" />
        
        <AnimatePresence mode="wait">
          <motion.div
            key={myParticipant.timerId}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center"
          >
            <Timer 
              id={myParticipant.timerId}
              name={myParticipant.name}
              duration={myParticipant.duration}
              currentTime={myParticipant.currentTime}
              status={myParticipant.status}
              photoUrl={myParticipant.photoUrl}
              isLarge
              onUpdate={(data) => {
                 socket?.emit('timer-update', { groupId, timerId: data.id, currentTime: data.currentTime, status: data.status });
              }}
            />

            {/* Block Progress indicator from theme */}
            <div className="mt-16 w-64 text-center">
              <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest mb-3 text-text-secondary">
                <span>Bloco 3 / 5</span>
                <span className="text-black">Restante: 02:15</span>
              </div>
              <div className="flex gap-1.5">
                <div className="h-2 flex-1 bg-black rounded-full"></div>
                <div className="h-2 flex-1 bg-black rounded-full"></div>
                <div className="h-2 flex-1 bg-bg-primary rounded-full overflow-hidden">
                   <div className="h-full bg-black w-[45%]"></div>
                </div>
                <div className="h-2 flex-1 bg-bg-primary rounded-full"></div>
                <div className="h-2 flex-1 bg-bg-primary rounded-full"></div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Participant Grid (Footer From Theme) */}
      <div className="h-[200px] bg-bg-primary border-t border-border-subtle px-8 py-5">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-secondary">Participantes Ativos ({participants.length})</h3>
          <div className="flex gap-2">
             <span className="text-[10px] bg-white px-2.5 py-1 rounded-lg border border-border-subtle font-bold uppercase tracking-tight text-text-secondary">Modo Sequencial</span>
          </div>
        </div>
        
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
          {participants.map(p => (
            <motion.div key={p.timerId} layout>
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
          <div className="min-w-[160px] rounded-2xl border-2 border-dashed border-border-subtle flex items-center justify-center hover:border-text-secondary cursor-pointer transition-colors group bg-transparent">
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
