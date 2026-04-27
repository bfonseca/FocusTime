
import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Square, SkipForward } from 'lucide-react';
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
                navigator.vibrate([200, 100, 200]);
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

  if (readOnly) {
     return (
        <div className="bg-bg-secondary rounded-xl p-4 border border-border-subtle shadow-sm flex items-center gap-4 min-w-[200px]">
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-bg-primary flex items-center justify-center overflow-hidden text-sm font-bold text-text-primary uppercase border border-border-subtle">
              {photoUrl ? (
                <img src={photoUrl} alt={name} className="w-full h-full object-cover" />
              ) : (
                name.charAt(0)
              )}
            </div>
            {status === 'RUNNING' && <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"></div>}
          </div>
          <div>
            <p className="text-[11px] font-bold text-text-secondary uppercase tracking-tight">{name}</p>
            <p className={cn("text-xl font-mono tracking-tighter tabular-nums", status === 'STOPPED' && "text-text-secondary")}>
              {formatTime(timeLeft)}
            </p>
          </div>
        </div>
     );
  }

  const isFinished = timeLeft === 0;

  return (
    <div className={cn(
      "flex flex-col items-center justify-center transition-all duration-300 relative",
      isLarge ? "bg-transparent text-text-primary" : "bg-bg-secondary border border-border-subtle rounded-3xl p-6 shadow-sm w-48 h-48",
      isFinished && status === 'STOPPED' && isLarge && "animate-pulse"
    )}>
      {isFinished && isLarge && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: [0.1, 0.3, 0.1], scale: [1, 1.2, 1] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="absolute inset-0 bg-red-500 rounded-full blur-[60px] -z-10"
        />
      )}

      {isFinished && isLarge && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-black text-[#D1FF00] px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest mb-4 animate-bounce"
        >
          Cria o teu cronómetro na iLeve
        </motion.div>
      )}
      <span className={cn(
        "font-bold uppercase tracking-[0.2em] mb-4 text-[11px]",
        isLarge ? "text-text-secondary" : "text-text-secondary"
      )}>
        {isLarge ? "My Active Timer" : name}
      </span>
      
      <div className={cn(
        "font-bold tracking-tighter leading-none mb-10 tabular-nums flex items-baseline",
        isLarge ? "text-[140px]" : "text-4xl"
      )}>
        {formatTime(timeLeft).split(':')[0]}
        <span className={cn("opacity-20 mx-1", isLarge ? "text-[100px]" : "text-3xl")}>:</span>
        {formatTime(timeLeft).split(':')[1]}
      </div>

      <div className="flex items-center gap-8">
        <button 
          onClick={handleStop}
          className="w-12 h-12 flex items-center justify-center rounded-full border border-border-subtle hover:bg-red-50 text-red-500 transition-all active:scale-90"
        >
          <Square className="w-5 h-5 fill-current" />
        </button>
        <button 
          onClick={handleToggle}
          className={cn(
            "flex items-center justify-center rounded-full bg-black text-white hover:scale-105 transition-all shadow-xl shadow-black/10 active:scale-95",
            isLarge ? "w-20 h-20" : "w-16 h-16"
          )}
        >
          {status === 'RUNNING' ? <Pause className={isLarge ? "w-8 h-8" : "w-6 h-6"} /> : <Play className={cn(isLarge ? "w-10 h-10 ml-1.5" : "w-7 h-7 ml-1", "fill-current")} />}
        </button>
        <button 
          className="w-12 h-12 flex items-center justify-center rounded-full border border-border-subtle hover:bg-zinc-50 text-text-secondary transition-all active:scale-90"
        >
          <SkipForward className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
