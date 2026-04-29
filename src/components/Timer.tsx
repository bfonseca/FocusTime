
import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Square, SkipForward, Clock, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface TimerProps {
  id: string;
  name: string;
  duration: number; // in seconds
  currentTime: number;
  status: 'RUNNING' | 'PAUSED' | 'STOPPED';
  photoUrl?: string;
  isLarge?: boolean;
  onUpdate?: (data: { id: string, currentTime: number, status: string }) => void;
  readOnly?: boolean;
  mode?: 'TIMER' | 'STOPWATCH';
}

export function Timer({ id, name, duration, currentTime: initialTime, status: initialStatus, photoUrl, isLarge = false, onUpdate, readOnly = false, mode = 'TIMER' }: TimerProps) {
  const [timeLeft, setTimeLeft] = useState(initialTime);
  const [status, setStatus] = useState(initialStatus);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setTimeLeft(initialTime);
    setStatus(initialStatus);
  }, [initialStatus, initialTime]);

  useEffect(() => {
    if (status === 'RUNNING') {
      intervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (mode === 'TIMER') {
            if (prev <= 0) {
              clearInterval(intervalRef.current!);
              setStatus('STOPPED');
              onUpdate?.({ id, currentTime: 0, status: 'STOPPED' });
              
              if ('navigator' in window && navigator.vibrate) {
                navigator.vibrate([100, 50, 100, 50, 200]);
              }
              return 0;
            }
            const next = prev - 1;
            if (next % 5 === 0) {
               onUpdate?.({ id, currentTime: next, status: 'RUNNING' });
            }
            return next;
          } else {
            // STOPWATCH mode
            if (prev >= duration && duration > 0) {
               clearInterval(intervalRef.current!);
               setStatus('STOPPED');
               onUpdate?.({ id, currentTime: duration, status: 'STOPPED' });
               return duration;
            }
            const next = prev + 1;
            if (next % 5 === 0) {
              onUpdate?.({ id, currentTime: next, status: 'RUNNING' });
            }
            return next;
          }
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [status, id, onUpdate, mode, duration]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleToggle = () => {
    if (readOnly) return;
    const nextStatus = status === 'RUNNING' ? 'PAUSED' : 'RUNNING';
    setStatus(nextStatus);
    onUpdate?.({ id, currentTime: timeLeft, status: nextStatus });
  };

  const handleStop = () => {
    if (readOnly) return;
    setStatus('STOPPED');
    setTimeLeft(duration);
    onUpdate?.({ id, currentTime: duration, status: 'STOPPED' });
  };

  // Critical State Feedback
  const isLastTenSeconds = status === 'RUNNING' && timeLeft <= 10 && timeLeft > 0;
  const isFinished = timeLeft === 0 && status === 'STOPPED';

  if (readOnly) {
     return (
        <div className="glass-card !p-4 !rounded-2xl border border-white/5 flex items-center gap-5 min-w-[240px] group transition-all hover:border-white/20">
          <div className="relative">
            <div className="w-14 h-14 rounded-2xl bg-black/40 flex items-center justify-center overflow-hidden border border-white/10 group-hover:scale-105 transition-transform">
              {photoUrl ? (
                <img src={photoUrl} alt={name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-xl font-black text-white italic">{name.charAt(0)}</span>
              )}
            </div>
            {status === 'RUNNING' && (
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-neon-emerald border-2 border-abyss rounded-full shadow-[0_0_10px_rgba(16,185,129,0.5)] animate-pulse"></div>
            )}
          </div>
          <div className="flex flex-col">
            <p className="text-[10px] font-black text-zinc-600 uppercase tracking-[0.2em] italic mb-1 group-hover:text-zinc-400 transition-colors line-clamp-1">{name}</p>
            <p className={cn(
              "text-2xl font-mono font-black tracking-tighter italic tabular-nums leading-none",
              status === 'STOPPED' ? "text-zinc-700" : "text-white"
            )}>
              {formatTime(timeLeft)}
            </p>
          </div>
        </div>
     );
  }

  return (
    <div className={cn(
      "flex flex-col items-center justify-center transition-all duration-700 relative",
      isLarge ? "w-full max-w-4xl mx-auto" : "glass-card w-64 h-64 border border-white/5 p-8",
      isLastTenSeconds && "scale-[1.02]"
    )}>
      {/* Background Pulse for Last 10 Seconds */}
      <AnimatePresence>
        {isLastTenSeconds && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.1, 0.3, 0.1] }}
            exit={{ opacity: 0 }}
            transition={{ repeat: Infinity, duration: 1 }}
            className="absolute inset-0 bg-red-500/10 blur-[100px] z-[-1]"
          />
        )}
      </AnimatePresence>

      <div className="relative z-10 flex flex-col items-center">
        <span className={cn(
          "font-black uppercase tracking-[0.4em] mb-8 text-[11px] italic",
          isLarge ? "text-zinc-600 underline decoration-neon-blue/30 underline-offset-8" : "text-zinc-500"
        )}>
          {isLarge ? "MATRIX_OPERATION_ACTIVE" : name}
        </span>
        
        <div className={cn(
          "font-mono font-black tracking-tighter leading-none mb-12 flex items-baseline italic group select-none",
          isLarge ? "text-[160px] text-white" : "text-5xl text-white",
          status === 'PAUSED' && "blur-sm transition-all duration-500 grayscale opacity-40",
          isLastTenSeconds && "text-red-500 drop-shadow-[0_0_20px_rgba(239,68,68,0.4)]"
        )}>
          {formatTime(timeLeft).split(':')[0]}
          <motion.span 
            animate={status === 'RUNNING' ? { opacity: [1, 0.2, 1] } : {}}
            transition={{ repeat: Infinity, duration: 2 }}
            className={cn("mx-2", isLarge ? "text-[120px] opacity-20" : "text-4xl opacity-20")}
          >
            :
          </motion.span>
          {formatTime(timeLeft).split(':')[1]}
        </div>

        <div className="flex items-center gap-12">
          <button 
            onClick={handleStop}
            className="w-14 h-14 flex items-center justify-center rounded-2xl border border-white/5 bg-white/5 text-zinc-600 hover:text-red-500 hover:bg-red-500/10 hover:border-red-500/20 transition-all active:scale-90"
          >
            <Square className="w-6 h-6 fill-current" />
          </button>
          
          <button 
            onClick={handleToggle}
            className={cn(
              "flex items-center justify-center rounded-3xl bg-white text-black transition-all shadow-[0_0_60px_rgba(255,255,255,0.1)] active:scale-95 group relative",
              isLarge ? "w-24 h-24" : "w-20 h-20"
            )}
          >
            {status === 'RUNNING' ? (
              <Pause size={isLarge ? 32 : 28} fill="black" />
            ) : (
              <Play size={isLarge ? 40 : 32} fill="black" className={cn(isLarge ? "ml-2" : "ml-1.5")} />
            )}
            
            {/* Glow ring */}
            <div className="absolute inset-0 rounded-3xl ring-2 ring-white/20 scale-110 group-hover:scale-125 transition-transform duration-500" />
          </button>
          
          <button 
            className="w-14 h-14 flex items-center justify-center rounded-2xl border border-white/5 bg-white/5 text-zinc-600 hover:text-white hover:bg-white/10 transition-all active:scale-90"
          >
            <SkipForward className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* Decorative Technical UI elements */}
      {isLarge && (
        <div className="absolute bottom-[-100px] flex items-center gap-12 text-[10px] font-black uppercase tracking-[0.5em] text-zinc-800 italic">
          <div className="flex items-center gap-4">
             <Zap size={14} className="text-neon-emerald" />
             <span>SLA_STABLE</span>
          </div>
          <div className="w-px h-4 bg-zinc-800" />
          <div className="flex items-center gap-4">
             <Clock size={14} className="text-neon-blue" />
             <span>SYNC_REALTIME</span>
          </div>
        </div>
      )}
    </div>
  );
}
