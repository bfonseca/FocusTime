
import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Activity, Cpu, HardDrive, Clock, Database, ChevronLeft, RefreshCw, AlertCircle, Shield } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface Metrics {
  memory: {
    rss: string;
    heapUsed: string;
    heapTotal: string;
    heapLimit: string;
  };
  uptime: string;
  nodeVersion: string;
  platform: string;
  dbStatus: string;
  totalUsers: number;
  pid: number;
  cwd: string;
  execPath: string;
  cpuPercent: string;
  dbLatency: string;
  eventLoopLag: string;
  totalRequests: number;
}

export const SystemMetrics = () => {
  const { token } = useAuth();
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/system-metrics', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Erro ${res.status}: Falha ao obter métricas`);
      }
      const data = await res.json();
      setMetrics(data);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchMetrics();
    }
    const interval = setInterval(() => {
      if (token) fetchMetrics();
    }, 15000);
    return () => clearInterval(interval);
  }, [token]);

  if (loading && !metrics) {
    return (
      <div className="flex items-center justify-center py-20">
        <RefreshCw className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-white">Estado do Sistema</h2>
          <p className="text-zinc-500 text-sm">Monitorização de performance em tempo real</p>
        </div>
        <button 
          onClick={fetchMetrics}
          className={`p-2 bg-zinc-900 border border-zinc-800 rounded-lg hover:bg-zinc-800 transition-colors ${loading ? 'animate-spin' : ''}`}
        >
          <RefreshCw className="w-5 h-5 text-zinc-400" />
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-2xl flex items-center gap-3 text-red-500 text-sm">
          <AlertCircle className="w-5 h-5" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard 
          icon={<Cpu className="text-blue-400" />} 
          label="Heap Usado" 
          value={metrics?.memory.heapUsed || '...'} 
          subtitle={`${metrics?.memory.heapTotal || '...'} / Max: ${metrics?.memory.heapLimit || '...'}`}
        />
        <MetricCard 
          icon={<Activity className="text-red-400" />} 
          label="Uso CPU" 
          value={metrics?.cpuPercent || '...'} 
          subtitle="Carga do processo"
        />
        <MetricCard 
          icon={<Database className="text-yellow-400" />} 
          label="Latência DB" 
          value={metrics?.dbLatency || '...'} 
          subtitle="Tempo de resposta SQL"
        />
        <MetricCard 
          icon={<Clock className="text-orange-400" />} 
          label="Event Loop Lag" 
          value={metrics?.eventLoopLag || '...'} 
          subtitle="Atraso do runtime"
        />
        <MetricCard 
          icon={<RefreshCw className="text-blue-400" />} 
          label="Total Pedidos" 
          value={(metrics?.totalRequests || 0).toLocaleString()} 
          subtitle="Tráfego acumulado"
        />
        <MetricCard 
          icon={<HardDrive className="text-green-400" />} 
          label="Uptime" 
          value={metrics?.uptime || '...'} 
          subtitle="Tempo de atividade"
        />
        <MetricCard 
          icon={<Database className="text-zinc-400" />} 
          label="Base Dados" 
          value={metrics?.dbStatus || '...'} 
          subtitle={`${metrics?.totalUsers || 0} utilizadores`}
        />
        <MetricCard 
          icon={<Shield className="text-purple-400" />} 
          label="Node Version" 
          value={metrics?.nodeVersion || '...'} 
          subtitle={metrics?.platform || '...'}
        />
      </div>

      <div className="bg-zinc-900/30 border border-zinc-800 rounded-3xl p-6">
        <div className="space-y-3 font-mono text-[10px] md:text-xs">
          <div className="flex justify-between py-2 border-b border-zinc-800/50">
            <span className="text-zinc-500">Node Process ID</span>
            <span className="text-white font-bold">{metrics?.pid}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-zinc-800/50">
            <span className="text-zinc-500">Directório de Trabalho (CWD)</span>
            <span className="text-white truncate max-w-[250px]">{metrics?.cwd}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-zinc-500">Caminho Executável</span>
            <span className="text-white truncate max-w-[250px]">{metrics?.execPath}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const MetricCard = ({ icon, label, value, subtitle }: { icon: React.ReactNode, label: string, value: string, subtitle: string }) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-3xl hover:border-primary/30 transition-all duration-300 group"
  >
    <div className="flex items-center justify-between mb-4">
      <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center group-hover:scale-110 transition-transform">
        {icon}
      </div>
    </div>
    <p className="text-zinc-500 text-sm font-medium mb-1 uppercase tracking-wider">{label}</p>
    <h3 className="text-2xl font-black text-white mb-1">{value}</h3>
    <p className="text-xs text-zinc-600 font-medium">{subtitle}</p>
  </motion.div>
);
