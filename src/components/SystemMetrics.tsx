
import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Activity, Cpu, HardDrive, Clock, Database, ChevronLeft, RefreshCw, AlertCircle } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface Metrics {
  memory: {
    rss: string;
    heapUsed: string;
    heapTotal: string;
  };
  uptime: string;
  nodeVersion: string;
  platform: string;
  dbStatus: string;
  totalUsers: number;
}

export const SystemMetrics = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/system-metrics', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (!res.ok) throw new Error('Falha ao obter métricas');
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
    if (user?.role !== 'SUPERADMIN' && user?.role !== 'ADMIN') {
      navigate('/dashboard');
      return;
    }
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30000); // 30s auto refresh
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-black text-zinc-100 p-6 md:p-12 font-sans selection:bg-primary selection:text-black">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/admin-panel" className="p-2 hover:bg-zinc-900 rounded-full transition-colors text-zinc-400 hover:text-white">
              <ChevronLeft className="w-6 h-6" />
            </Link>
            <div>
              <h1 className="text-3xl font-black tracking-tight text-white flex items-center gap-3">
                <Activity className="text-primary" />
                Monitorização do Sistema
              </h1>
              <p className="text-zinc-500 font-medium">Saúde e desempenho em tempo real</p>
            </div>
          </div>
          
          <button 
            onClick={fetchMetrics}
            className={`p-2 bg-zinc-900 border border-zinc-800 rounded-lg hover:bg-zinc-800 transition-colors ${loading ? 'animate-spin' : ''}`}
          >
            <RefreshCw className="w-5 h-5 text-zinc-400" />
          </button>
        </header>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-2xl flex items-center gap-3 text-red-500 text-sm">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <MetricCard 
            icon={<Cpu className="text-blue-400" />} 
            label="Memória Heap" 
            value={metrics?.memory.heapUsed || '...'} 
            subtitle={`Total: ${metrics?.memory.heapTotal || '...'}`}
          />
          <MetricCard 
            icon={<HardDrive className="text-purple-400" />} 
            label="Plataforma" 
            value={metrics?.platform || '...'} 
            subtitle={`Node ${metrics?.nodeVersion || '...'}`}
          />
          <MetricCard 
            icon={<Clock className="text-green-400" />} 
            label="Uptime" 
            value={metrics?.uptime || '...'} 
            subtitle="Tempo desde o último restart"
          />
          <MetricCard 
            icon={<Database className="text-yellow-400" />} 
            label="Base de Dados" 
            value={metrics?.dbStatus || '...'} 
            subtitle={`${metrics?.totalUsers || 0} utilizadores registados`}
          />
        </div>

        <div className="bg-zinc-900/30 border border-zinc-800 rounded-3xl p-8">
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
            <Activity className="text-primary w-5 h-5" />
            Process Management
          </h2>
          <div className="space-y-4 font-mono text-sm">
            <div className="flex justify-between py-2 border-b border-zinc-800/50">
              <span className="text-zinc-500">Node Process ID</span>
              <span className="text-white font-bold">{process.pid}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-zinc-800/50">
              <span className="text-zinc-500">CWD</span>
              <span className="text-white">{process.cwd()}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-zinc-500">Exec Path</span>
              <span className="text-white truncate max-w-[300px]">{process.execPath}</span>
            </div>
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
