
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Terminal, RefreshCw, ChevronLeft, AlertCircle, Info, AlertTriangle, Copy, Check } from 'lucide-react';
import { Link } from 'react-router-dom';

type LogEntry = {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  details?: any;
};

export const AdminLogs = () => {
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
      case 'error': return 'text-red-400 bg-red-500/10 border-red-500/20';
      case 'warn': return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
      default: return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
    }
  };

  const [expandedLog, setExpandedLog] = useState<number | null>(null);

  const toggleLog = (idx: number) => {
    setExpandedLog(expandedLog === idx ? null : idx);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white">Registos do Sistema</h2>
          <p className="text-zinc-500 text-sm">Histórico de eventos e erros em tempo real</p>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyLogs}
            className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg hover:bg-zinc-800 transition-all text-[10px] font-bold uppercase tracking-wider text-zinc-400"
          >
            {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copiado' : 'Copiar Logs'}
          </button>
          
          <button 
            onClick={fetchLogs}
            className={`p-2 bg-zinc-900 border border-zinc-800 rounded-lg hover:bg-zinc-800 transition-colors ${loading ? 'animate-spin' : ''}`}
          >
            <RefreshCw className="w-5 h-5 text-zinc-400" />
          </button>
        </div>
      </div>

      <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex border-b border-zinc-800 p-2 gap-2 overflow-x-auto">
          {(['all', 'info', 'warn', 'error'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${filter === f ? 'bg-primary text-black' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50'}`}
            >
              {f === 'all' ? 'Tudo' : f}
            </button>
          ))}
        </div>

        <div className="p-4 font-mono text-[11px] max-h-[500px] overflow-y-auto space-y-1">
          {loading && logs.length === 0 ? (
            <div className="py-12 text-center text-zinc-600 italic">A carregar registos...</div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-12 text-center text-zinc-600 italic">Nenhum registo encontrado.</div>
          ) : (
            filteredLogs.map((log, idx) => (
              <div key={idx}>
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  onClick={() => log.details && toggleLog(idx)}
                  className={`flex gap-4 group hover:bg-zinc-800/30 -mx-2 px-2 py-1.5 cursor-pointer rounded-lg transition-all ${expandedLog === idx ? 'bg-zinc-800/50 border-l-2 border-primary' : ''}`}
                >
                  <span className="text-zinc-600 shrink-0 select-none w-16">{new Date(log.timestamp).toLocaleTimeString()}</span>
                  <div className={`shrink-0 h-fit px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${getLevelColor(log.level)}`}>
                    {log.level}
                  </div>
                  <div className="flex-1 min-w-0">
                    <pre className="whitespace-pre-wrap break-all text-zinc-300 group-hover:text-white transition-colors leading-relaxed">{log.message}</pre>
                  </div>
                  {log.details && (
                    <ChevronLeft className={`w-3 h-3 text-zinc-600 self-center transition-transform ${expandedLog === idx ? '-rotate-90' : '-rotate-180'}`} />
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
                      <div className="ml-24 mr-2 mb-4 mt-2 p-3 bg-black/50 border border-zinc-800 rounded-xl">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Detalhes Técnicos / Payload</span>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              navigator.clipboard.writeText(JSON.stringify(log.details, null, 2));
                            }}
                            className="text-[9px] text-primary hover:underline font-bold"
                          >
                            Copiar JSON
                          </button>
                        </div>
                        <pre className="text-[10px] text-zinc-400 overflow-x-auto p-2 bg-zinc-950/50 rounded-lg border border-zinc-900">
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

export default AdminLogs;
