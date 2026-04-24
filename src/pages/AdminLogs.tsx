
import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Terminal, RefreshCw, ChevronLeft, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';

type LogEntry = {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
};

export const AdminLogs = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'info' | 'warn' | 'error'>('all');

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
    const interval = setInterval(fetchLogs, 10000);
    return () => clearInterval(interval);
  }, []);

  const filteredLogs = logs.filter(log => filter === 'all' || log.level === filter);

  const getLevelIcon = (level: string) => {
    switch (level) {
      case 'error': return <AlertCircle className="w-4 h-4 text-red-500" />;
      case 'warn': return <AlertTriangle className="w-4 h-4 text-amber-500" />;
      default: return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'error': return 'text-red-400 bg-red-500/10 border-red-500/20';
      case 'warn': return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
      default: return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
    }
  };

  return (
    <div className="min-h-screen bg-black text-white p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/admin-panel" className="p-2 hover:bg-zinc-900 rounded-full transition-colors text-zinc-400 hover:text-white">
              <ChevronLeft className="w-6 h-6" />
            </Link>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">System Logs</h1>
              <p className="text-zinc-500">Monitorização em tempo real do backend</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
             <div className="flex bg-zinc-900 p-1 rounded-lg border border-zinc-800">
               {(['all', 'info', 'warn', 'error'] as const).map((f) => (
                 <button
                   key={f}
                   onClick={() => setFilter(f)}
                   className={`px-3 py-1 rounded-md text-xs font-medium uppercase transition-all ${
                     filter === f ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'
                   }`}
                 >
                   {f === 'all' ? 'Tudo' : f}
                 </button>
               ))}
             </div>
             
             <button 
               onClick={fetchLogs}
               className={`p-2 bg-zinc-900 border border-zinc-800 rounded-lg hover:bg-zinc-800 transition-colors ${loading ? 'animate-spin' : ''}`}
             >
               <RefreshCw className="w-4 h-4" />
             </button>
          </div>
        </header>

        <div className="bg-zinc-950 border border-zinc-900 rounded-2xl overflow-hidden font-mono text-sm leading-relaxed shadow-2xl">
          <div className="bg-zinc-900/50 p-4 border-b border-zinc-900 flex items-center gap-2">
            <Terminal className="w-4 h-4 text-zinc-500" />
            <span className="text-zinc-400 uppercase tracking-widest text-[10px]">Output da Consola ({filteredLogs.length} entradas)</span>
          </div>
          
          <div className="h-[600px] overflow-y-auto p-4 space-y-1 scrollbar-thin scrollbar-thumb-zinc-800">
            {filteredLogs.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-2">
                <Terminal className="w-12 h-12 opacity-20" />
                <p>Nenhum log encontrado para o filtro selecionado.</p>
              </div>
            ) : (
              filteredLogs.map((log, idx) => (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  key={idx} 
                  className="flex gap-4 group hover:bg-zinc-900/50 -mx-4 px-4 py-1"
                >
                  <span className="text-zinc-600 shrink-0 select-none">{new Date(log.timestamp).toLocaleTimeString()}</span>
                  <div className={`shrink-0 px-2 py-0.5 rounded border text-[10px] font-bold uppercase transition-colors ${getLevelColor(log.level)}`}>
                    {log.level}
                  </div>
                  <pre className="whitespace-pre-wrap break-all text-zinc-300 group-hover:text-white transition-colors">{log.message}</pre>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminLogs;
