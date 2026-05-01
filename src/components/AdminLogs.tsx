
import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Terminal, RefreshCw, ChevronLeft, Copy, Check, Filter, Cpu } from 'lucide-react';
import { cn } from '../lib/utils';
import { useI18n } from '../lib/i18n';

type LogEntry = {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  details?: any;
};

export const AdminLogs = () => {
  const { t } = useI18n();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'info' | 'warn' | 'error'>('all');
  const [copied, setCopied] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('focustime_token');
      const res = await fetch('/api/admin/logs', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
      }
    } catch (err) {
      console.error('Erro ao buscar logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 15000);
    return () => clearInterval(interval);
  }, []);

  const filteredLogs = logs.filter(log => filter === 'all' || log.level === filter);

  const handleCopyLogs = () => {
    const text = filteredLogs.map(log => 
      `[${new Date(log.timestamp).toLocaleTimeString()}] ${log.level.toUpperCase()}: ${log.message}`
    ).join('\n');
    
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'error': return 'text-red-500 border-red-500/20 bg-red-500/10 shadow-[0_0_10px_rgba(239,68,68,0.2)]';
      case 'warn': return 'text-neon-purple border-neon-purple/20 bg-neon-purple/10 shadow-[0_0_10px_rgba(147,51,234,0.2)]';
      default: return 'text-neon-blue border-neon-blue/20 bg-neon-blue/10 shadow-[0_0_10px_rgba(59,130,246,0.2)]';
    }
  };

  const [expandedLog, setExpandedLog] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const toggleLog = (idx: number) => {
    setExpandedLog(expandedLog === idx ? null : idx);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl font-black text-white italic tracking-tighter uppercase">{t('admin_telemetry_title') || 'Nerve Center Telemetry'}</h2>
          <p className="text-[10px] font-black uppercase text-zinc-600 tracking-[0.3em] mt-1">{t('admin_telemetry_subtitle') || 'Real-time System Audit & Execution Logs'}</p>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={handleCopyLogs}
            className="flex items-center gap-3 px-5 py-3 glass-surface border border-white/10 rounded-xl hover:border-white/20 transition-all text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400"
          >
            {copied ? <Check size={14} className="text-neon-emerald" /> : <Copy size={14} />}
            {copied ? (t('copied') || 'Copied') : (t('export_logs') || 'Export Logs')}
          </button>
          
          <button 
            onClick={fetchLogs}
            className={cn(
              "p-3 glass-surface border border-white/10 rounded-xl hover:border-white/20 transition-all",
              loading && "animate-spin text-neon-blue"
            )}
          >
            <RefreshCw size={20} className={loading ? "text-neon-blue" : "text-zinc-500"} />
          </button>
        </div>
      </div>

      <div className="glass-card !p-0 border border-white/5 overflow-hidden">
        <div className="flex items-center gap-2 p-4 border-b border-white/5 bg-white/5">
          <Filter size={14} className="text-zinc-500 ml-2" />
          <div className="flex gap-2">
            {(['all', 'info', 'warn', 'error'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-[0.2em] transition-all",
                  filter === f 
                    ? "bg-white/10 text-white border border-white/20" 
                    : "text-zinc-600 hover:text-zinc-400"
                )}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-3 pr-4">
             <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-neon-emerald animate-pulse" />
                <span className="text-[8px] font-black uppercase text-zinc-600 tracking-widest italic">{t('live_feed_active') || 'Live Feed Active'}</span>
             </div>
          </div>
        </div>

        <div ref={scrollRef} className="p-4 font-mono text-[10px] max-h-[600px] overflow-y-auto space-y-1 custom-scrollbar">
          {loading && logs.length === 0 ? (
            <div className="py-24 text-center">
               <RefreshCw size={32} className="mx-auto mb-4 text-white/10 animate-spin" />
               <p className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-700 italic">{t('accessing_logs') || 'Accessing Encrypted Logs...'}</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-24 text-center">
               <Terminal size={32} className="mx-auto mb-4 text-white/10" />
               <p className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-700 italic">{t('empty_logs') || 'Empty Protocol Stack'}</p>
            </div>
          ) : (
            filteredLogs.map((log, idx) => (
              <div key={idx}>
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  onClick={() => log.details && toggleLog(idx)}
                  className={cn(
                    "flex gap-6 group hover:bg-white/5 -mx-2 px-4 py-2 cursor-pointer rounded-lg transition-all items-start",
                    expandedLog === idx ? "bg-white/5 shadow-inner" : ""
                  )}
                >
                  <span className="text-zinc-700 shrink-0 select-none w-16 font-medium">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                  <div className={cn(
                    "shrink-0 h-fit px-2 py-0.5 rounded border text-[8px] font-black uppercase tracking-widest",
                    getLevelColor(log.level)
                  )}>
                    {log.level}
                  </div>
                  <div className="flex-1 min-w-0">
                    <pre className="whitespace-pre-wrap break-all text-zinc-400 group-hover:text-zinc-200 transition-colors leading-[1.6]">{log.message}</pre>
                  </div>
                  {log.details && (
                    <div className={cn(
                      "mt-1 p-0.5 rounded-md border border-white/5 text-zinc-700 group-hover:text-zinc-400 transition-all",
                      expandedLog === idx && "rotate-90 bg-white/5 text-neon-blue"
                    )}>
                      <ChevronLeft size={12} />
                    </div>
                  )}
                </motion.div>
                
                <AnimatePresence>
                  {expandedLog === idx && log.details && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="ml-24 mr-2 mb-6 mt-2 p-5 bg-black/40 border border-white/5 rounded-2xl shadow-2xl">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2">
                             <Cpu size={12} className="text-neon-blue" />
                             <span className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 italic">Detailed Telemetry Payload</span>
                          </div>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              navigator.clipboard.writeText(JSON.stringify(log.details, null, 2));
                            }}
                            className="text-[9px] text-neon-blue hover:text-white transition-colors font-black uppercase tracking-widest border border-neon-blue/20 px-3 py-1 rounded-md"
                          >
                            Copy JSON
                          </button>
                        </div>
                        <pre className="text-[10px] text-zinc-500 overflow-x-auto p-4 bg-black/60 rounded-xl border border-white/5 leading-relaxed selection:bg-neon-blue/20">
                          {JSON.stringify(log.details, null, 2)}
                        </pre>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
