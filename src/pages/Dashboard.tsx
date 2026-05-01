
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LayoutDashboard, Clock, Users, Plus, Settings, ChevronRight, BarChart3, ShieldCheck, Shield, Target, Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/utils';
import { MissionsList } from '../components/MissionsList';
import { ParticipantsManager } from '../components/ParticipantsManager';
import { GroupsManager } from '../components/GroupsManager';
import { UserNav } from '../components/UserNav';
import { FeatureGate } from '../components/FeatureGate';
import { EditableText } from '../components/EditableText';
import { getTierLimits } from '../types/tiers';

import { MainLayout } from '../components/MainLayout';

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dbType, setDbType] = React.useState('...');
  const { t } = useI18n();

  React.useEffect(() => {
    fetch('/api/system/status')
      .then(res => res.json())
      .then(data => setDbType(data.dbType))
      .catch(() => setDbType('UNKNOWN'));
  }, [user, navigate]);

  return (
    <MainLayout>
      <div className="space-y-12 pb-12" id="dashboard-viewport">
        {/* System Status Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6" id="dashboard-header">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.4em] text-neon-blue mb-2 block">
              <EditableText tKey="sys_status_operational" />
            </span>
            <h1 className="text-4xl lg:text-5xl font-black italic uppercase tracking-tighter leading-none">
              <EditableText tKey="welcome_prefix" /> <span className="text-neon-flow">{user?.fullName?.split(' ')[0] || <EditableText tKey="user_default" />}</span>
            </h1>
            <p className="text-[#94a3b8] font-medium text-sm mt-3 max-w-md">
              <EditableText tKey="dash_efficiency_msg" params={{ efficiency: '98.4%' }} />
            </p>
          </div>
          
          <div className="flex items-center gap-3 bg-black/40 border border-white/5 p-4 rounded-xl backdrop-blur-md" id="telemetry-compact">
            <div className="flex flex-col items-end">
              <span className="text-[9px] font-mono text-[#94a3b8] uppercase tracking-widest"><EditableText tKey="latency" /></span>
              <span className="text-sm font-mono font-bold text-neon-emerald"><EditableText tKey="dash_latency_val" /></span>
            </div>
            <div className="w-px h-8 bg-white/10 mx-2" />
            <div className="flex flex-col items-end">
              <span className="text-[9px] font-mono text-[#94a3b8] uppercase tracking-widest"><EditableText tKey="node_id" /></span>
              <span className="text-sm font-mono font-bold text-white uppercase italic">{dbType}</span>
            </div>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="dashboard-main-grid">
          {/* Mission Control Card */}
          <div className="lg:col-span-8 flow-card flex flex-col justify-between min-h-[420px] relative overflow-hidden group shadow-2xl shadow-purple-500/5 group" id="mission-control-card">
            {/* Decorative background grid */}
            <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:20px_20px]" />
            
            <div className="relative z-10 flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="node-online animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-neon-blue"><EditableText tKey="active_sprint" /></span>
                </div>
                <h2 className="text-3xl lg:text-4xl font-black italic uppercase tracking-tight">
                  <EditableText tKey="dash_active_mission_name" />
                </h2>
              </div>
              <button className="p-3 bg-white/5 border border-white/10 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-all shadow-lg active:scale-95 ignore-edit">
                <Settings size={18} />
              </button>
            </div>
            
            <div className="flex-1 flex items-center justify-center py-12 relative">
              <div className="relative w-64 h-64 lg:w-72 lg:h-72">
                 {/* Gauge Background */}
                 <svg className="w-full h-full transform -rotate-90">
                   <circle cx="50%" cy="50%" r="45%" stroke="currentColor" strokeWidth="2" fill="transparent" className="text-white/5" />
                   <circle cx="50%" cy="50%" r="45%" stroke="currentColor" strokeWidth="6" fill="transparent" className="text-neon-flow opacity-20" strokeDasharray="100 0" strokeLinecap="round" />
                   <circle cx="50%" cy="50%" r="45%" stroke="currentColor" strokeWidth="6" fill="transparent" className="text-neon-flow" strokeDasharray="240 1000" strokeLinecap="round" />
                 </svg>
                 
                 <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[10px] font-mono font-black uppercase tracking-[0.5em] text-[#94a3b8] mb-2"><EditableText tKey="time_remaining" /></span>
                    <span className="text-6xl lg:text-7xl font-mono font-black tabular-nums tracking-tighter text-white">24:59</span>
                    <div className="mt-4 flex items-center gap-4">
                      <button className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center bg-white/5 hover:bg-white/20 transition-all ignore-edit">
                         <Clock size={16} />
                      </button>
                      <button className="w-14 h-14 rounded-full bg-neon-flow flex items-center justify-center shadow-xl shadow-purple-500/20 hover:scale-110 active:scale-95 transition-all ignore-edit">
                         <Plus size={24} className="text-white" />
                      </button>
                      <button className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center bg-white/5 hover:bg-white/20 transition-all ignore-edit">
                         <Settings size={16} />
                      </button>
                    </div>
                 </div>
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between pt-6 border-t border-white/5">
              <div className="flex -space-x-3">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="w-8 h-8 rounded-full border-2 border-[#0d0d0d] bg-zinc-800 overflow-hidden shadow-lg">
                    <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=p${i}`} alt="User" />
                  </div>
                ))}
                <div className="w-8 h-8 rounded-full border-2 border-[#0d0d0d] bg-zinc-900 flex items-center justify-center text-[10px] font-bold text-[#94a3b8] shadow-lg">
                  +4
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold text-[#94a3b8] uppercase tracking-widest"><EditableText tKey="cohesion_index" />:</span>
                <span className="text-xs font-mono font-black text-neon-emerald"><EditableText tKey="dash_cohesion_val" /></span>
              </div>
            </div>
          </div>

          {/* Side Metrics Columns */}
          <div className="lg:col-span-4 flex flex-col gap-8" id="dashboard-side-metrics">
            <div className="flow-card flex-1 flex flex-col">
              <div className="flex items-center justify-between mb-6">
                <div className="w-10 h-10 bg-indigo-500/10 rounded-lg flex items-center justify-center text-indigo-500">
                   <Target size={20} />
                </div>
                <span className="text-[10px] font-bold italic text-[#94a3b8] uppercase tracking-widest"><EditableText tKey="daily_target" /></span>
              </div>
              <p className="text-[10px] uppercase font-black tracking-widest text-[#94a3b8] mb-1"><EditableText tKey="xp_accumulated" /></p>
              <h3 className="text-4xl font-mono font-black italic tabular-nums leading-none mb-4"><EditableText tKey="dash_xp_val" /></h3>
              <div className="mt-auto">
                <div className="flex justify-between text-[8px] font-black uppercase tracking-widest mb-2">
                  <span className="text-zinc-500"><EditableText tKey="dash_tier_level" /></span>
                  <span className="text-white">82%</span>
                </div>
                <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden border border-white/5">
                  <div className="h-full w-[82%] bg-gradient-to-r from-neon-blue to-neon-purple shadow-[0_0_10px_#6366f1]" />
                </div>
              </div>
            </div>

            <div className="flow-card flex-1 flex flex-col">
              <div className="flex items-center justify-between mb-6">
                <div className="w-10 h-10 bg-emerald-500/10 rounded-lg flex items-center justify-center text-neon-emerald">
                  <Activity size={20} />
                </div>
                <span className="text-[10px] font-bold italic text-[#94a3b8] uppercase tracking-widest"><EditableText tKey="sync_rate" /></span>
              </div>
              <p className="text-[10px] uppercase font-black tracking-widest text-[#94a3b8] mb-1"><EditableText tKey="flow_efficiency" /></p>
              <h3 className="text-4xl font-mono font-black italic tabular-nums leading-none mb-4">
                <EditableText tKey="dash_efficiency_val" />
              </h3>
              <div className="mt-auto h-16 w-full flex items-end gap-1 overflow-hidden" id="mini-sparkline">
                {[4, 7, 5, 8, 3, 9, 6, 12, 15, 10, 8, 14, 18, 11, 7, 13].map((h, i) => (
                  <div 
                    key={i} 
                    className="flex-1 bg-neon-emerald/30 border-t border-neon-emerald/50 rounded-t-sm" 
                    style={{ height: `${h * 5}%` }} 
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Lower Grid Sections */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8" id="dashboard-lower-sections">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black italic uppercase tracking-tighter"><EditableText tKey="cluster_nodes" /></h3>
              <button onClick={() => navigate('/dashboard')} className="text-[10px] font-black uppercase tracking-widest text-neon-blue hover:underline ignore-edit">
                <EditableText tKey="view_all_short" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flow-card p-5 group cursor-pointer hover:border-neon-blue/30 transition-all ignore-edit">
                <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-white/5 flex items-center justify-center mb-3 text-zinc-500 group-hover:text-neon-blue transition-colors">
                   <Users size={16} />
                </div>
                <p className="text-xs font-black uppercase italic tracking-tighter mb-1"><EditableText tKey="dash_group_design_ops" /></p>
                <span className="text-[9px] font-mono text-neon-emerald font-bold uppercase tracking-widest">
                  <EditableText tKey="dash_group_status_online" params={{ count: 12 }} />
                </span>
              </div>
              <div className="flow-card p-5 group cursor-pointer hover:border-neon-blue/30 transition-all ignore-edit">
                <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-white/5 flex items-center justify-center mb-3 text-zinc-500 group-hover:text-neon-blue transition-colors">
                   <LayoutDashboard size={16} />
                </div>
                <p className="text-xs font-black uppercase italic tracking-tighter mb-1"><EditableText tKey="dash_group_core_dev" /></p>
                <span className="text-[9px] font-mono text-neon-emerald font-bold uppercase tracking-widest">
                   <EditableText tKey="dash_group_status_online" params={{ count: 8 }} />
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black italic uppercase tracking-tighter"><EditableText tKey="sys_logs" /></h3>
            </div>
            <div className="flow-card p-4 min-h-[140px] font-mono text-[10px] text-[#94a3b8] space-y-1 terminal-stream overflow-y-auto bg-black/40" id="dashboard-mini-logs">
              <p className="text-neon-emerald">[{new Date().toISOString().split('T')[1].split('.')[0]}] [SYSTEM_NODE_01] &gt; AUTH_SYNCHRONIZED</p>
              <p>[{new Date().toISOString().split('T')[1].split('.')[0]}] [SENSOR_U1] &gt; HEART_RATE_STABLE: 72BPM</p>
              <p>[{new Date().toISOString().split('T')[1].split('.')[0]}] [SYNC_ENGINE] &gt; LATENCY_CORRECTION: -12ms</p>
              <p className="text-neon-amber font-bold">[{new Date().toISOString().split('T')[1].split('.')[0]}] [SECURITY] &gt; SCRUBBING_IN_PROGRESS...</p>
              <p className="opacity-40 animate-pulse">[{new Date().toISOString().split('T')[1].split('.')[0]}] [WIFI_NODE] &gt; BEACON_PULSE_SENT</p>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}

