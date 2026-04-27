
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
    <div className="min-h-screen bg-bg-primary text-text-primary flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border-subtle bg-bg-secondary flex flex-col p-6">
        <div className="flex items-center gap-3 mb-10 px-2">
          <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center font-bold text-white">FT</div>
          <span className="font-bold text-xl tracking-tight uppercase italic">FocusTime</span>
        </div>

        <nav className="flex-1 space-y-1">
          <SidebarItem icon={<LayoutDashboard size={18} />} label={t('sidebar_home')} active />
          <SidebarItem icon={<Target size={18} />} label="Missões" onClick={() => {}} />
          <SidebarItem icon={<Users size={18} />} label={t('sidebar_groups')} onClick={() => {}} />
          <SidebarItem icon={<BarChart3 size={18} />} label={t('sidebar_reports')} onClick={() => {}} />
          <SidebarItem icon={<ShieldCheck size={18} />} label={t('sidebar_subscription')} onClick={() => {}} />
        </nav>

        {/* Gamification Stats in Sidebar */}
        <div className="mt-8 p-6 bg-[#D1FF00] rounded-[32px] text-black">
          <div className="flex flex-col">
            <span className="text-[10px] font-black uppercase tracking-widest opacity-50 mb-4">Meus Troféus</span>
            <div className="flex gap-2">
              <div className="w-8 h-8 bg-black/5 rounded-lg flex items-center justify-center">🏆</div>
              <div className="w-8 h-8 bg-black/5 rounded-lg flex items-center justify-center">🥇</div>
              <div className="w-8 h-8 bg-black/5 rounded-lg flex items-center justify-center grayscale">🎯</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-12 overflow-y-auto pt-32">
        <header className="fixed top-0 right-0 left-64 h-24 bg-bg-primary/80 backdrop-blur-md border-b border-border-subtle z-[100] px-12 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div>
              <h1 className="text-xl font-black tracking-tighter text-text-primary italic">Olá, {user?.fullName || 'Utilizador'}</h1>
              <p className="text-[10px] text-text-secondary font-bold uppercase tracking-[0.2em]">{t('dash_subtitle')}</p>
            </div>
          </div>
          <div className="flex items-center gap-8">
            <div className="flex gap-4">
              <button 
                onClick={() => {}} 
                className="flex items-center gap-3 bg-zinc-100 hover:bg-zinc-200 text-black px-6 py-3 rounded-2xl font-black uppercase tracking-widest transition-all active:scale-95 text-[10px]"
              >
                <Plus size={16} />
                Nova Missão
              </button>
            </div>

            <UserNav />
          </div>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <StatCard icon={<Users className="text-blue-500" />} label={t('active_parts')} value="12" />
          <StatCard icon={<Clock className="text-emerald-500" />} label={t('total_time')} value="142h" />
          <StatCard icon={<LayoutDashboard className="text-indigo-500" />} label={t('monthly_sessions')} value="24" />
        </div>

        <MissionsList />

        <div className="mt-16">
          <h2 className="text-xl font-bold tracking-tight uppercase mb-8">Outros Grupos</h2>
          {/* List of groups could go here */}
        </div>
      </main>
      
      {/* Fixed Status indicator */}
      <div className="fixed bottom-4 right-4 bg-white/60 backdrop-blur p-2 rounded-lg border border-border-subtle text-[9px] font-mono text-text-secondary flex gap-4 pointer-events-none uppercase">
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
        "w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all text-sm font-medium",
        active ? "bg-bg-primary text-black" : "text-text-secondary hover:bg-bg-primary hover:text-black"
    )}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: string }) {
  return (
    <div className="p-6 bg-bg-secondary border border-border-subtle rounded-xl shadow-sm">
      <div className="w-9 h-9 bg-bg-primary rounded-lg flex items-center justify-center mb-4">
        {icon}
      </div>
      <div className="text-text-secondary text-xs font-bold uppercase tracking-wider mb-1">{label}</div>
      <div className="text-2xl font-bold tracking-tight">{value}</div>
    </div>
  );
}
