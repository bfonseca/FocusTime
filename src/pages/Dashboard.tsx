
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LayoutDashboard, Clock, Users, Plus, Settings, ChevronRight, BarChart3, ShieldCheck, Shield, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/utils';
import { MissionsList } from '../components/MissionsList';
import { UserNav } from '../components/UserNav';

export function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [dbType, setDbType] = React.useState('...');
  const [isCreatingMission, setIsCreatingMission] = React.useState(false);

  React.useEffect(() => {
    if ((user?.role === 'SUPERADMIN' || user?.role === 'ADMIN') && window.location.pathname === '/dashboard') {
      navigate('/admin-panel');
    }
    
    fetch('/api/system/status')
      .then(res => res.json())
      .then(data => setDbType(data.dbType))
      .catch(() => setDbType('UNKNOWN'));
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col lg:flex-row font-sans">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-zinc-900 bg-zinc-950 flex flex-col p-6 h-auto lg:h-screen lg:sticky lg:top-0">
        <div className="flex items-center gap-3 mb-10 px-2 lg:px-0">
          <div className="w-8 h-8 bg-white text-black rounded-lg flex items-center justify-center font-bold">FT</div>
          <span className="font-bold text-xl tracking-tight uppercase italic">FocusTime</span>
        </div>

        <nav className="flex-1 space-y-1 overflow-x-auto lg:overflow-visible flex lg:flex-col gap-2 lg:gap-1 pb-4 lg:pb-0 scrollbar-hide shrink-0">
          <SidebarItem icon={<LayoutDashboard size={18} />} label={t('sidebar_home')} active />
          <SidebarItem icon={<Target size={18} />} label={t('sidebar_missions')} onClick={() => {}} />
          <SidebarItem icon={<Users size={18} />} label={t('sidebar_groups')} onClick={() => {}} />
          <SidebarItem icon={<BarChart3 size={18} />} label={t('sidebar_reports')} onClick={() => {}} />
          <SidebarItem icon={<ShieldCheck size={18} />} label={t('sidebar_subscription')} onClick={() => {}} />
        </nav>

        {/* Gamification Stats in Sidebar */}
        <div className="mt-8 p-6 bg-[#D1FF00] rounded-[32px] text-black">
          <div className="flex flex-col">
            <span className="text-[10px] font-black uppercase tracking-widest opacity-50 mb-4">{t('dash_trophies')}</span>
            <div className="flex gap-2">
              <div className="w-8 h-8 bg-black/5 rounded-lg flex items-center justify-center">🏆</div>
              <div className="w-8 h-8 bg-black/5 rounded-lg flex items-center justify-center">🥇</div>
              <div className="w-8 h-8 bg-black/5 rounded-lg flex items-center justify-center grayscale">🎯</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 lg:p-12 overflow-y-auto pt-32 lg:pt-36">
        <header className="fixed top-0 right-0 left-0 lg:left-64 h-24 bg-black/80 backdrop-blur-md border-b border-zinc-900 z-[100] px-6 lg:px-12 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div>
              <h1 className="text-lg lg:text-xl font-black tracking-tighter text-white italic leading-tight">
                {t('dash_welcome', { name: user?.fullName || t('user_default') })}
              </h1>
              <p className="text-[9px] lg:text-[10px] text-zinc-500 font-bold uppercase tracking-[0.2em]">{t('dash_subtitle')}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 lg:gap-8">
            <div className="hidden md:flex gap-4">
              <button 
                onClick={() => setIsCreatingMission(true)} 
                className="flex items-center gap-3 bg-white hover:bg-zinc-200 text-black px-6 py-3 rounded-2xl font-black uppercase tracking-widest transition-all active:scale-95 text-[10px]"
              >
                <Plus size={16} />
                {t('dash_new_mission')}
              </button>
            </div>

            <UserNav />
          </div>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6 mb-12">
          <StatCard icon={<Users className="text-blue-500" />} label={t('active_parts')} value="12" />
          <StatCard icon={<Clock className="text-emerald-500" />} label={t('total_time')} value="142h" />
          <StatCard icon={<LayoutDashboard className="text-indigo-500" />} label={t('monthly_sessions')} value="24" />
        </div>

        <div id="missions-section">
           <MissionsList openCreateFromExternal={isCreatingMission} setOpenCreateFromExternal={setIsCreatingMission} />
        </div>

        <div className="mt-16">
          <h2 className="text-xl font-black uppercase italic tracking-widest mb-8">{t('dash_other_groups')}</h2>
          <div className="p-12 border-2 border-dashed border-zinc-900 rounded-[40px] flex flex-col items-center justify-center text-center opacity-40">
             <Users size={48} className="mb-4 text-zinc-700" />
             <p className="font-black uppercase tracking-widest text-xs text-zinc-500 italic">{t('dash_no_individual_groups')}</p>
          </div>
        </div>
      </main>
      
      {/* Fixed Status indicator */}
      <div className="fixed bottom-4 right-4 bg-zinc-900/60 backdrop-blur p-2 rounded-lg border border-zinc-800 text-[9px] font-mono text-zinc-500 flex gap-4 pointer-events-none uppercase z-50">
        <span>DB: {dbType}</span>
        <span>SRV: AIS-3000</span>
        <span>ENV: PROD-TEST</span>
      </div>
    </div>
  );
}

function SidebarItem({ icon, label, active = false, onClick }: { icon: React.ReactNode, label: string, active?: boolean, onClick?: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 lg:px-3 lg:py-2 rounded-xl lg:rounded-lg transition-all text-sm font-medium shrink-0",
        active ? "bg-white text-black" : "text-zinc-500 hover:bg-zinc-900 hover:text-white"
    )}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: string }) {
  return (
    <div className="p-8 bg-zinc-900/50 border border-zinc-800 rounded-[32px] hover:border-zinc-700 transition-all group">
      <div className="w-10 h-10 bg-zinc-800 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <div className="text-zinc-500 text-[10px] font-black uppercase tracking-widest mb-2 italic">{label}</div>
      <div className="text-3xl font-black tracking-tight tabular-nums">{value}</div>
    </div>
  );
}
