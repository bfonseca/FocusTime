
import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Activity, Cpu, HardDrive, Clock, Database, RefreshCw, 
  AlertCircle, Shield, Users, Target, BarChart2, X, Download,
  Layers, UserCheck, Briefcase, PlayCircle, Globe, Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';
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
        <p className="text-zinc-500 font-mono text-xs uppercase tracking-widest">A carregar BI de Infraestrutura...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header Dinâmico */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-wrap gap-4 items-center justify-between font-mono text-[10px] text-zinc-400">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <span className="flex items-center gap-2 text-zinc-300">
             <Shield className="w-3 h-3 text-emerald-400" />
             {metrics?.statusLine.nodeVersion}
          </span>
          <span className="flex items-center gap-2">
             <Globe className="w-3 h-3" />
             {metrics?.statusLine.os}
          </span>
          <span className="flex items-center gap-2">
             <HardDrive className="w-3 h-3" />
             Disco: <span className="text-white">{metrics?.statusLine.disk.used}</span> / {metrics?.statusLine.disk.total}
          </span>
          <span className="flex items-center gap-2">
             <Layers className="w-3 h-3" />
             RAM: <span className="text-white">{metrics?.statusLine.ram.used}</span> / {metrics?.statusLine.ram.total}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="uppercase tracking-widest">Live Engine</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 flex flex-col gap-4">
          <UsageBlock 
            title="Indivíduos" 
            icon={<UserCheck className="text-blue-400" />}
            stats={[
              { label: "Registados / Sessão", value: `${metrics?.usage.individuals.registered} / ${metrics?.usage.individuals.activeSessions}` },
              { label: "Timers Ativos", value: metrics?.usage.individuals.activeTimers || 0 }
            ]}
          />
          <UsageBlock 
            title="Empresas" 
            icon={<Briefcase className="text-emerald-400" />}
            stats={[
              { label: "Registados / Sessão", value: `${metrics?.usage.companies.registered} / ${metrics?.usage.companies.activeSessions}` },
              { label: "Timers Solo Ativos", value: metrics?.usage.companies.activeSoloTimers || 0 },
              { label: "Grupos Solo Ativos", value: metrics?.usage.companies.activeSoloGroups || 0 },
              { label: "Participantes (Solo)", value: metrics?.usage.companies.activeSoloParticipants || 0 }
            ]}
          />
          <UsageBlock 
            title="Missões" 
            icon={<Target className="text-orange-400" />}
            stats={[
              { label: "Criadas / Ativas", value: `${metrics?.usage.missions.created} / ${metrics?.usage.missions.active}` },
              { label: "Grupos em Missão / Ativos", value: `${metrics?.usage.missions.groups} / ${metrics?.usage.missions.groups}` },
              { label: "Participantes em Missão", value: metrics?.usage.missions.participants || 0 }
            ]}
          />
          <div className="mt-auto bg-emerald-500 rounded-3xl p-6 text-black">
             <p className="text-[10px] font-black uppercase tracking-widest opacity-60 mb-1">Acumulado Global</p>
             <h3 className="text-3xl font-black italic">{metrics?.usage.accumulated.totalTime}</h3>
          </div>
        </div>

        <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4 h-fit">
          <TechCard 
            id="heap"
            icon={<Cpu className="text-blue-400" />} 
            label="Heap Memory" 
            value={metrics?.memory.heapUsed || '...'} 
            subtitle={`${metrics?.memory.heapTotal} / ${metrics?.memory.heapLimit}`}
            onClick={() => setSelectedMetric({ id: 'heap', label: 'Heap Memory (MB)', color: '#60A5FA' })}
          />
          <TechCard 
            id="cpu"
            icon={<Activity className="text-red-400" />} 
            label="Process CPU" 
            value={metrics?.cpuPercent || '...'} 
            subtitle="Current process load"
            onClick={() => setSelectedMetric({ id: 'cpu', label: 'CPU Usage (%)', color: '#F87171' })}
          />
          <TechCard 
            id="dbLatency"
            icon={<Database className="text-yellow-400" />} 
            label="DB Latency" 
            value={metrics?.dbLatency || '...'} 
            subtitle="SQL response time"
            onClick={() => setSelectedMetric({ id: 'dbLatency', label: 'DB Latency (ms)', color: '#FACC15' })}
          />
          <TechCard 
            id="requests"
            icon={<RefreshCw className="text-blue-400" />} 
            label="Requests" 
            value={(metrics?.totalRequests || 0).toLocaleString()} 
            subtitle="Current session traffic"
            onClick={() => setSelectedMetric({ id: 'requests', label: 'Total Requests', color: '#60A5FA' })}
          />
           <TechCard 
            id="lag"
            icon={<Clock className="text-orange-400" />} 
            label="Loop Lag" 
            value={metrics?.eventLoopLag || '...'} 
            subtitle="Event loop delay"
            onClick={() => setSelectedMetric({ id: 'lag', label: 'Event Loop Lag (ms)', color: '#FB923C' })}
          />
          <TechCard 
            id="uptime"
            icon={<Zap className={cn("transition-colors", metrics?.uptime ? "text-emerald-400" : "text-zinc-600")} />} 
            label="SLA Presence" 
            value={metrics?.uptime || '...'} 
            subtitle="Historical engine stability"
            onClick={() => setSelectedMetric({ id: 'uptime', label: 'Engine Heartbeat (SLA)', color: '#10B981' })}
          />
        </div>
      </div>

      <AnimatePresence>
        {selectedMetric && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedMetric(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-5xl bg-zinc-950 border border-zinc-800 rounded-[40px] overflow-hidden shadow-2xl"
            >
              <div className="p-10">
                <div className="flex justify-between items-center mb-10">
                  <div>
                    <h3 className="text-2xl font-black text-white italic uppercase tracking-tighter">{selectedMetric.label}</h3>
                    <p className="text-zinc-500 text-sm font-medium">Histórico adaptativo de evolução temporal</p>
                  </div>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => exportData('csv')}
                      className="p-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-zinc-400 hover:text-white transition-colors flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
                    >
                      <Download size={16} /> CSV
                    </button>
                    <button 
                      onClick={() => exportData('json')}
                      className="p-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-zinc-400 hover:text-white transition-colors flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
                    >
                      <Download size={16} /> JSON
                    </button>
                    <button 
                      onClick={() => setSelectedMetric(null)}
                      className="w-12 h-12 bg-white text-black rounded-2xl flex items-center justify-center hover:bg-zinc-200 transition-colors"
                    >
                      <X size={20} />
                    </button>
                  </div>
                </div>

                <div className="h-[400px] w-full">
                  {selectedMetric.id === 'uptime' ? (
                    <HeartbeatGrid history={history} />
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={history.filter(p => (p as any)[selectedMetric.id] !== undefined)}>
                        <defs>
                          <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={selectedMetric.color} stopOpacity={0.3}/>
                            <stop offset="95%" stopColor={selectedMetric.color} stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#18181b" />
                        <XAxis 
                          dataKey="time" 
                          stroke="#71717a" 
                          fontSize={10} 
                          tickLine={false} 
                          axisLine={false} 
                          style={{ fontFamily: 'monospace' }}
                        />
                        <YAxis 
                          stroke="#71717a" 
                          fontSize={10} 
                          tickLine={false} 
                          axisLine={false} 
                          style={{ fontFamily: 'monospace' }}
                        />
                        <RechartsTooltip 
                          contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', borderRadius: '16px' }}
                          itemStyle={{ color: selectedMetric.color, fontWeight: 'bold' }}
                        />
                        <Area 
                          type="monotone" 
                          dataKey={selectedMetric.id} 
                          stroke={selectedMetric.color} 
                          strokeWidth={3}
                          fillOpacity={1} 
                          fill="url(#colorValue)" 
                          animationDuration={1000}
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
  <div className="bg-zinc-900/40 border border-zinc-800 rounded-3xl p-6">
    <div className="flex items-center gap-3 mb-6">
      <div className="w-8 h-8 bg-zinc-900 rounded-xl flex items-center justify-center font-bold">
        {icon}
      </div>
      <h4 className="text-sm font-black uppercase tracking-widest text-white">{title}</h4>
    </div>
    <div className="space-y-4">
      {stats.map((s, idx) => (
        <div key={idx} className="flex justify-between items-center text-[11px]">
          <span className="text-zinc-500 font-medium">{s.label}</span>
          <span className="text-white font-black">{s.value}</span>
        </div>
      ))}
    </div>
  </div>
);

const TechCard = ({ id, icon, label, value, subtitle, onClick }: { id: string, icon: React.ReactNode, label: string, value: string, subtitle: string, onClick: (() => void) | null }) => (
  <motion.div 
    whileHover={onClick ? { y: -5 } : {}}
    onClick={() => onClick?.()}
    className={cn(
      "bg-zinc-900/50 border border-zinc-800 p-8 rounded-[32px] transition-all duration-300 group relative overflow-hidden",
      onClick ? "cursor-pointer hover:border-emerald-500/30" : "opacity-80"
    )}
  >
    <div className="flex items-center justify-between mb-8">
      <div className="w-12 h-12 rounded-2xl bg-zinc-800 flex items-center justify-center group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <BarChart2 className="w-4 h-4 text-zinc-700 opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
    <p className="text-zinc-500 text-[10px] font-black uppercase tracking-widest mb-1">{label}</p>
    <h3 className="text-3xl font-black text-white mb-2 italic tracking-tighter">{value}</h3>
    <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-tight">{subtitle}</p>
  </motion.div>
);
