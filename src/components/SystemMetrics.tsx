
import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Activity, Cpu, HardDrive, Clock, Database, RefreshCw, 
  AlertCircle, Shield, Users, Target, BarChart2, X, Download,
  Layers, UserCheck, Briefcase, PlayCircle, Globe, Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';
import { useI18n } from '../lib/i18n';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
  ResponsiveContainer, AreaChart, Area 
} from 'recharts';

interface UsageMetric {
  individuals: { registered: number; activeSessions: number; activeTimers: number };
  companies: { registered: number; activeSessions: number; activeSoloTimers: number; activeSoloGroups: number; activeSoloParticipants: number };
  missions: { created: number; active: number; groups: number; participants: number };
  accumulated: { totalTime: string };
}

interface Metrics {
  statusLine: {
    nodeVersion: string;
    os: string;
    disk: { used: string; total: string };
    ram: { used: string; total: string };
  };
  memory: {
    rss: string;
    heapUsed: string;
    heapTotal: string;
    heapLimit: string;
  };
  usage: UsageMetric;
  uptime: string;
  cpuPercent: string;
  dbLatency: string;
  eventLoopLag: string;
  totalRequests: number;
}

interface HistoryPoint {
  time: string;
  timestamp: number;
  heap?: number;
  cpu?: number;
  dbLatency?: number;
  requests?: number;
  lag?: number;
  heartbeat?: number;
}

export const SystemMetrics = () => {
  const { t } = useI18n();
  const { token } = useAuth();
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<{ id: string; label: string; color: string } | null>(null);

  const fetchHistory = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/system-metrics/history', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const points: HistoryPoint[] = data.map((d: any) => ({
          time: new Date(d.time).toLocaleTimeString(),
          timestamp: new Date(d.time).getTime(),
          [d.key === 'db_latency' ? 'dbLatency' : d.key === 'heap_used' ? 'heap' : d.key]: d.value
        }));
        
        // Also fetch short-term high-res history if available
        const resHighRes = await fetch('/api/admin/stats', {
           headers: { 'Authorization': `Bearer ${token}` }
        });
        // We could merge or use high-res for technical cards
        
        setHistory(points);
      }
    } catch (err) {
      console.error("Erro ao carregar histórico:", err);
    }
  };

  const fetchMetrics = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/system-metrics', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      const data: Metrics = await res.json();
      
      setMetrics(data);
      
      const newPoint: HistoryPoint = {
        time: new Date().toLocaleTimeString(),
        timestamp: Date.now(),
        heap: parseInt(data.memory.heapUsed.replace('MB', '')),
        cpu: parseFloat(data.cpuPercent.replace('%', '')),
        dbLatency: parseInt(data.dbLatency.replace('ms', '')),
        requests: data.totalRequests,
        lag: parseInt(data.eventLoopLag.replace('ms', ''))
      };

      setHistory(prev => {
        const combined = [...prev, newPoint];
        // Keep up to 3 days (approx 10,000 points if 30s interval, or just filter by date)
        const threeDaysAgo = Date.now() - (3 * 24 * 60 * 60 * 1000);
        return combined.filter(p => p.timestamp > threeDaysAgo);
      });
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory().then(() => fetchMetrics());
    const interval = setInterval(fetchMetrics, 15000);
    return () => clearInterval(interval);
  }, [token]);

  const exportData = (format: 'csv' | 'json') => {
    if (!selectedMetric || history.length === 0) return;
    
    const dataToExport = history.filter(p => (p as any)[selectedMetric.id] !== undefined);
    const filename = `ileve_metrics_${selectedMetric.id}_${new Date().toISOString().split('T')[0]}`;
    
    let content = '';
    if (format === 'json') {
      content = JSON.stringify(dataToExport, null, 2);
    } else {
      const headers = ['Time', selectedMetric.label];
      const rows = dataToExport.map(p => [`"${p.time}"`, (p as any)[selectedMetric.id]]);
      content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    }

    const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !metrics) {
    return (
      <div className="flex flex-col items-center justify-center py-32 space-y-4">
        <RefreshCw className="w-10 h-10 text-emerald-400 animate-spin" />
        <p className="text-zinc-500 font-mono text-xs uppercase tracking-widest">{t('metrics_loading')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header Dinâmico */}
      <div className="glass-card border border-white/5 rounded-2xl p-4 flex flex-wrap gap-6 items-center justify-between font-mono text-[10px] text-zinc-600 italic">
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <span className="flex items-center gap-2 text-zinc-400 group">
             <Shield className="w-3.5 h-3.5 text-neon-emerald drop-shadow-[0_0_5px_rgba(16,185,129,0.5)]" />
             NODE: <span className="text-white font-black">{metrics?.statusLine.nodeVersion}</span>
          </span>
          <span className="flex items-center gap-2">
             <Globe className="w-3.5 h-3.5 text-neon-blue" />
             OS: <span className="text-white font-black">{metrics?.statusLine.os}</span>
          </span>
          <span className="flex items-center gap-2">
             <HardDrive className="w-3.5 h-3.5 text-neon-purple" />
             DRIVE: <span className="text-white font-black">{metrics?.statusLine.disk.used}</span> <span className="opacity-40">/</span> {metrics?.statusLine.disk.total}
          </span>
          <span className="flex items-center gap-2">
             <Layers className="w-3.5 h-3.5 text-amber-500" />
             SERVER_RAM: <span className="text-white font-black">{metrics?.statusLine.ram.used}</span> <span className="opacity-40">/</span> {metrics?.statusLine.ram.total}
          </span>
        </div>
        <div className="flex items-center gap-3 px-4 py-1.5 bg-neon-emerald/5 border border-neon-emerald/20 rounded-full">
          <div className="w-2 h-2 rounded-full bg-neon-emerald animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
          <span className="uppercase tracking-[0.3em] font-black text-neon-emerald">{t('metrics_engine_stable')}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 flex flex-col gap-6">
          <UsageBlock 
            title={t('metrics_usage_individuals')} 
            icon={<UserCheck className="text-neon-blue" />}
            stats={[
              { label: t('metrics_db_registros'), value: metrics?.usage.individuals.registered || 0 },
              { label: t('metrics_db_sessoes_ativas'), value: metrics?.usage.individuals.activeSessions || 0 },
              { label: t('metrics_db_fluxos_foco'), value: metrics?.usage.individuals.activeTimers || 0 }
            ]}
          />
          <UsageBlock 
            title={t('metrics_usage_companies')} 
            icon={<Briefcase className="text-neon-purple" />}
            stats={[
              { label: t('metrics_db_organizacoes'), value: metrics?.usage.companies.registered || 0 },
              { label: t('metrics_db_admin_online'), value: metrics?.usage.companies.activeSessions || 0 },
              { label: t('metrics_db_timers_solo'), value: metrics?.usage.companies.activeSoloTimers || 0 },
              { label: t('metrics_db_celulas_ativas'), value: metrics?.usage.companies.activeSoloGroups || 0 }
            ]}
          />
          <UsageBlock 
            title={t('metrics_usage_missions')} 
            icon={<Target className="text-amber-500" />}
            stats={[
              { label: t('metrics_db_missoes_totais'), value: metrics?.usage.missions.created || 0 },
              { label: t('metrics_db_missoes_em_curso'), value: metrics?.usage.missions.active || 0 },
              { label: t('metrics_db_grupos_conectados'), value: metrics?.usage.missions.groups || 0 },
              { label: t('metrics_db_nervos_expandidos'), value: metrics?.usage.missions.participants || 0 }
            ]}
          />
          <div className="mt-auto bg-neon-flow rounded-[32px] p-8 text-white relative overflow-hidden shadow-[0_0_40px_rgba(147,51,234,0.4)] border border-white/20">
             <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 blur-[60px] rounded-full" />
             <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-60 mb-2 italic">{t('metrics_global_sync')}</p>
             <h3 className="text-4xl font-black italic tracking-tighter drop-shadow-lg">{metrics?.usage.accumulated.totalTime}</h3>
             
             {/* Decorative lines */}
             <div className="mt-6 flex gap-1 h-1">
                {[...Array(12)].map((_, i) => (
                  <div key={i} className="flex-1 bg-white/20 rounded-full" />
                ))}
             </div>
          </div>
        </div>

        <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6 h-fit">
          <TechCard 
            id="heap"
            icon={<Cpu className="text-neon-blue" />} 
            label={t('metrics_label_ram')} 
            value={metrics?.memory.heapUsed || '...'} 
            subtitle={t('metrics_subtitle_ram')}
            onClick={() => setSelectedMetric({ id: 'heap', label: 'HEAP_MEMORY_SNAPSHOT', color: '#3B82F6' })}
          />
          <TechCard 
            id="cpu"
            icon={<Activity className="text-neon-purple" />} 
            label={t('metrics_label_cpu')} 
            value={metrics?.cpuPercent || '...'} 
            subtitle={t('metrics_subtitle_cpu')}
            onClick={() => setSelectedMetric({ id: 'cpu', label: 'CPU_CORE_TRAFFIC', color: '#9333EA' })}
          />
          <TechCard 
            id="dbLatency"
            icon={<Database className="text-amber-500" />} 
            label={t('metrics_label_db_latency')} 
            value={metrics?.dbLatency || '...'} 
            subtitle={t('metrics_subtitle_db')}
            onClick={() => setSelectedMetric({ id: 'dbLatency', label: 'DB_IO_RESPONSE_LOG', color: '#F59E0B' })}
          />
          <TechCard 
            id="requests"
            icon={<RefreshCw className="text-neon-emerald" />} 
            label={t('metrics_label_traffic')} 
            value={(metrics?.totalRequests || 0).toLocaleString()} 
            subtitle={t('metrics_subtitle_traffic')}
            onClick={() => setSelectedMetric({ id: 'requests', label: 'REQUEST_THROUGHPUT', color: '#10B981' })}
          />
           <TechCard 
            id="lag"
            icon={<Clock className="text-neon-blue" />} 
            label={t('metrics_label_loop_lag')} 
            value={metrics?.eventLoopLag || '...'} 
            subtitle={t('metrics_subtitle_loop')}
            onClick={() => setSelectedMetric({ id: 'lag', label: 'EVENT_LOOP_MATRIZ_LAG', color: '#3B82F6' })}
          />
          <TechCard 
            id="uptime"
            icon={<Zap className={cn("transition-colors", metrics?.uptime ? "text-neon-emerald shadow-[0_0_10px_rgba(16,185,129,0.5)]" : "text-zinc-800")} />} 
            label={t('metrics_label_uptime')} 
            value={metrics?.uptime || '...'} 
            subtitle={t('metrics_subtitle_uptime')}
            onClick={() => setSelectedMetric({ id: 'uptime', label: 'SLA_HEARTBEAT_GRID', color: '#10B981' })}
          />
        </div>
      </div>

      <AnimatePresence>
        {selectedMetric && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-6 md:p-12">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedMetric(null)}
              className="absolute inset-0 bg-abyss/90 backdrop-blur-2xl"
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 30 }}
              className="relative w-full max-w-6xl glass-surface border border-white/10 rounded-[60px] overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.8)]"
            >
              <div className="p-12">
                <div className="flex flex-wrap justify-between items-center mb-12 gap-6">
                  <div>
                    <h3 className="text-3xl font-black text-white italic uppercase tracking-[0.1em] underline decoration-neon-blue decoration-4 underline-offset-8">{selectedMetric.label}</h3>
                    <p className="text-zinc-600 text-[10px] font-black uppercase tracking-[0.2em] mt-6 italic">{t('metrics_thermal_desc')}</p>
                  </div>
                  <div className="flex gap-4">
                    <button 
                      onClick={() => exportData('csv')}
                      className="px-6 py-4 bg-white/5 border border-white/10 rounded-2xl text-zinc-400 hover:text-white transition-all flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.3em] italic"
                    >
                      <Download size={16} className="text-neon-blue" /> EXPORT_CSV
                    </button>
                    <button 
                      onClick={() => exportData('json')}
                      className="px-6 py-4 bg-white/5 border border-white/10 rounded-2xl text-zinc-400 hover:text-white transition-all flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.3em] italic"
                    >
                      <Download size={16} className="text-neon-purple" /> EXPORT_JSON
                    </button>
                    <button 
                      onClick={() => setSelectedMetric(null)}
                      className="w-16 h-16 bg-white text-black rounded-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-xl shadow-white/5"
                    >
                      <X size={24} />
                    </button>
                  </div>
                </div>

                <div className="h-[450px] w-full bg-black/40 border border-white/5 rounded-[40px] p-8 shadow-inner relative">
                   <div className="absolute top-4 left-4 flex gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-neon-blue animate-pulse" />
                      <div className="w-1.5 h-1.5 rounded-full bg-neon-purple animate-pulse delay-150" />
                      <div className="w-1.5 h-1.5 rounded-full bg-neon-emerald animate-pulse delay-300" />
                   </div>
                  
                  {selectedMetric.id === 'uptime' ? (
                    <HeartbeatGrid history={history} />
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={history.filter(p => (p as any)[selectedMetric.id] !== undefined)}>
                        <defs>
                          <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={selectedMetric.color} stopOpacity={0.4}/>
                            <stop offset="95%" stopColor={selectedMetric.color} stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="5 5" vertical={false} stroke="#ffffff10" />
                        <XAxis 
                          dataKey="time" 
                          stroke="#4b5563" 
                          fontSize={10} 
                          tickLine={false} 
                          axisLine={false} 
                          style={{ fontFamily: 'JetBrains Mono', fontWeight: 900 }}
                          tick={{ fill: '#4b5563' }}
                        />
                        <YAxis 
                          stroke="#4b5563" 
                          fontSize={10} 
                          tickLine={false} 
                          axisLine={false} 
                          style={{ fontFamily: 'JetBrains Mono', fontWeight: 900 }}
                          tick={{ fill: '#4b5563' }}
                        />
                        <RechartsTooltip 
                          contentStyle={{ 
                            backgroundColor: 'rgba(5, 5, 5, 0.95)', 
                            borderColor: 'rgba(255, 255, 255, 0.1)', 
                            borderRadius: '16px',
                            backdropFilter: 'blur(12px)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            fontFamily: 'JetBrains Mono',
                            fontSize: '10px'
                          }}
                          itemStyle={{ color: selectedMetric.color, fontWeight: 900, textTransform: 'uppercase' }}
                          cursor={{ stroke: selectedMetric.color, strokeDasharray: '3 3' }}
                        />
                        <Area 
                          type="monotone" 
                          dataKey={selectedMetric.id} 
                          stroke={selectedMetric.color} 
                          strokeWidth={3}
                          fillOpacity={1} 
                          fill="url(#colorValue)" 
                          animationDuration={1500}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const HeartbeatGrid = ({ history }: { history: HistoryPoint[] }) => {
  const [scale, setScale] = useState<'day' | 'week' | 'month'>(() => (localStorage.getItem('metrics_scale') as any) || 'week');
  const [quantity, setQuantity] = useState(() => Number(localStorage.getItem('metrics_quantity')) || 3);
  const [sampleMinutes, setSampleMinutes] = useState(() => Number(localStorage.getItem('metrics_sample')) || 15);
  const [maxSegments, setMaxSegments] = useState(() => Number(localStorage.getItem('metrics_max_segments')) || 374);

  useEffect(() => {
    // Garantir que o valor está dentro dos novos limites se já existir no localStorage
    const saved = Number(localStorage.getItem('metrics_max_segments'));
    if (saved && (saved < 187 || saved > 935)) {
       // será corrigido no próximo render pelo setMaxSegments no corpo do componente ou aqui
    }

    localStorage.setItem('metrics_scale', scale);
    localStorage.setItem('metrics_quantity', String(quantity));
    localStorage.setItem('metrics_sample', String(sampleMinutes));
    localStorage.setItem('metrics_max_segments', String(maxSegments));
  }, [scale, quantity, sampleMinutes, maxSegments]);

  const segments = useMemo(() => {
    let totalMs = 0;
    if (scale === 'day') totalMs = quantity * 24 * 60 * 60 * 1000;
    else if (scale === 'week') totalMs = quantity * 7 * 24 * 60 * 60 * 1000;
    else totalMs = quantity * 30 * 24 * 60 * 60 * 1000;

    const windowSizeMs = sampleMinutes * 60 * 1000;
    let segmentCount = Math.floor(totalMs / windowSizeMs);
    
    // Constraint based on manual slider
    if (segmentCount > maxSegments) {
      segmentCount = maxSegments;
    }
    
    const now = Date.now();
    
    // Sort history by timestamp
    const heartbeats = history
      .filter(p => p.heartbeat !== undefined)
      .sort((a, b) => a.timestamp - b.timestamp);

    const result = [];
    for (let i = 0; i < segmentCount; i++) {
      const segmentEnd = now - (i * windowSizeMs);
      const segmentStart = segmentEnd - windowSizeMs;
      
      const pingsInSegment = heartbeats.filter(h => h.timestamp >= segmentStart && h.timestamp < segmentEnd);
      
      // We expect 1 ping per minute ideally. 
      const expectedPings = Math.max(1, Math.round(sampleMinutes));
      const actualPings = pingsInSegment.length;
      
      let color = '#3f3f46'; // zinc-700
      let label = 'Sem dados registados';

      const downMinutes = Math.max(0, expectedPings - actualPings);
      const downRatio = downMinutes / expectedPings;

      if (actualPings >= expectedPings) {
        color = '#10B981'; // emerald-500
        label = '100% Estabilidade';
      } else if (actualPings === 0) {
        if (segmentEnd < now - 60000) {
           color = '#EF4444'; // red-500
           label = '100% Interrupção';
        }
      } else {
        if (downRatio <= 0.33) {
          color = '#FACC15'; // yellow-400
          label = `Instabilidade ligeira`;
        } else if (downRatio <= 0.66) {
          color = '#FB923C'; // orange-400
          label = `Instabilidade moderada`;
        } else {
          color = '#8B5CF6'; // violet-500
          label = `Instabilidade crítica`;
        }
      }

      result.unshift({ color, label, time: new Date(segmentStart).toLocaleString() });
    }
    return result;
  }, [history, scale, quantity, sampleMinutes, maxSegments]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 flex flex-wrap gap-[2px] content-start overflow-y-auto pr-2 custom-scrollbar">
        {segments.map((seg, idx) => (
          <div 
            key={idx}
            className="w-[3px] h-10 rounded-full transition-all hover:h-12 hover:w-[4px] cursor-help"
            style={{ backgroundColor: seg.color }}
            title={`${seg.time}: ${seg.label}`}
          />
        ))}
      </div>

      {/* Selectors Area */}
      <div className="mt-8 space-y-6 pt-6 border-t border-zinc-900">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Scale Selector */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Escala Temporal</label>
              <span className="text-[10px] font-bold text-white uppercase">{scale === 'day' ? 'Diário' : scale === 'week' ? 'Semanal' : 'Mensal'}</span>
            </div>
            <div className="flex bg-zinc-900 p-1 rounded-xl border border-zinc-800">
              {(['day', 'week', 'month'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setScale(s);
                    if (s === 'day') setQuantity(7);
                    else if (s === 'week') setQuantity(3);
                    else setQuantity(1);
                  }}
                  className={cn(
                    "flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                    scale === s ? "bg-white text-black shadow-lg" : "text-zinc-500 hover:text-white"
                  )}
                >
                  {s === 'day' ? 'Dia' : s === 'week' ? 'Sem' : 'Mês'}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity Selector */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Profundidade</label>
              <span className="text-[10px] font-bold text-white uppercase">{quantity} {scale === 'day' ? 'Dias' : scale === 'week' ? 'Semanas' : 'Meses'}</span>
            </div>
            <input 
              type="range"
              min={1}
              max={scale === 'day' ? 90 : scale === 'week' ? 15 : 3}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-full h-1.5 bg-zinc-900 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            />
          </div>

          {/* Sample Selector */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Amostragem (Min: 15s)</label>
              <span className="text-[10px] font-bold text-white uppercase">
                {sampleMinutes < 1 ? '15s' : sampleMinutes >= 60 ? `${Math.round(sampleMinutes/60)}h` : `${sampleMinutes}m`}
              </span>
            </div>
            <input 
              type="range"
              min={0.25}
              max={1440} // 1 day
              step={sampleMinutes < 1 ? 0.25 : sampleMinutes < 15 ? 1 : sampleMinutes < 60 ? 5 : 15}
              value={sampleMinutes}
              onChange={(e) => setSampleMinutes(Number(e.target.value))}
              className="w-full h-1.5 bg-zinc-900 rounded-lg appearance-none cursor-pointer accent-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.2)]"
            />
          </div>

          {/* Max Blocks Selector */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Nº de Blocos</label>
              <span className="text-[10px] font-bold text-white uppercase">{maxSegments}</span>
            </div>
            <input 
              type="range"
              min={187}
              max={935}
              step={1}
              value={maxSegments}
              onChange={(e) => setMaxSegments(Number(e.target.value))}
              className="w-full h-1.5 bg-zinc-900 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-zinc-500">
          <div className="flex gap-4 flex-wrap">
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500" /> 100% UP</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-yellow-400" /> &lt;33% DOWN</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-orange-400" /> &lt;66% DOWN</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-purple-500" /> &gt;66% DOWN</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500" /> 100% DOWN</span>
          </div>
          <span className="text-zinc-600">Visualizando {segments.length} blocos</span>
        </div>
      </div>
    </div>
  );
};

const UsageBlock = ({ title, icon, stats }: { title: string, icon: React.ReactNode, stats: { label: string, value: string | number }[] }) => (
  <div className="glass-card !p-8 group">
    <div className="flex items-center gap-4 mb-8">
      <div className="w-10 h-10 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10 group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 italic group-hover:text-zinc-400 transition-colors">{title}</h4>
    </div>
    <div className="space-y-5">
      {stats.map((s, idx) => (
        <div key={idx} className="flex justify-between items-center text-[11px] font-mono border-b border-white/[0.03] pb-3 last:border-0 last:pb-0">
          <span className="text-zinc-700 font-black uppercase tracking-widest">{s.label}</span>
          <span className="text-white font-black italic">{s.value}</span>
        </div>
      ))}
    </div>
  </div>
);

const TechCard = ({ id, icon, label, value, subtitle, onClick }: { id: string, icon: React.ReactNode, label: string, value: string, subtitle: string, onClick: (() => void) | null }) => (
  <motion.div 
    whileHover={onClick ? { y: -8, scale: 1.02 } : {}}
    onClick={() => onClick?.()}
    className={cn(
      "glass-card transition-all duration-500 group relative p-10 flex flex-col",
      onClick ? "cursor-pointer hover:border-white/20" : "opacity-60 bg-white/[0.02]"
    )}
  >
    {/* Scanline Effect */}
    <div className="absolute inset-0 bg-scan-line opacity-5 group-hover:opacity-10 transition-opacity" />
    
    <div className="flex items-center justify-between mb-10 relative z-10">
      <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center transition-all group-hover:bg-white/10 group-hover:border-white/20 shadow-inner">
        {icon}
      </div>
      <Activity className="w-5 h-5 text-zinc-800 opacity-20 group-hover:opacity-100 group-hover:text-neon-blue transition-all animate-pulse" />
    </div>
    
    <p className="text-zinc-600 text-[10px] font-black uppercase tracking-[0.3em] mb-2 italic translate-y-0 group-hover:-translate-y-1 transition-transform">{label}</p>
    <div className="flex items-baseline gap-2 mb-3">
       <h3 className="text-4xl font-black text-white italic tracking-tighter group-hover:text-neon-blue transition-colors">
         {value}
       </h3>
    </div>
    <p className="text-[10px] text-zinc-700 font-black uppercase tracking-widest mt-auto italic group-hover:text-zinc-500 transition-colors">{subtitle}</p>
    
    {/* Tech Corner Decoration */}
    <div className="absolute bottom-0 right-0 w-8 h-8 border-r border-b border-white/5 rounded-br-3xl transition-colors group-hover:border-neon-blue/40" />
  </motion.div>
);
