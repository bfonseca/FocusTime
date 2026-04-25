
import React from 'react';
import { motion } from 'motion/react';
import { LayoutDashboard, Clock, Users, Plus, Settings, LogOut, ChevronRight, BarChart3, ShieldCheck, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../lib/i18n';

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

  const groups = [
    { id: '1', name: 'Treino Hiit', participants: 4, status: 'Active' },
    { id: '2', name: 'Aula Pilates', participants: 8, status: 'Scheduled' },
  ];

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border-subtle bg-bg-secondary flex flex-col p-6">
        <div className="flex items-center gap-3 mb-10 px-2">
          <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center font-bold text-white">FT</div>
          <span className="font-bold text-xl tracking-tight uppercase">FocusTime</span>
        </div>

        <nav className="flex-1 space-y-1">
          <SidebarItem icon={<LayoutDashboard size={18} />} label={t('sidebar_home')} active />
          <SidebarItem icon={<Users size={18} />} label={t('sidebar_groups')} />
          <SidebarItem icon={<BarChart3 size={18} />} label={t('sidebar_reports')} />
          <SidebarItem icon={<ShieldCheck size={18} />} label={t('sidebar_subscription')} />
          <SidebarItem icon={<Settings size={18} />} label={t('sidebar_settings')} onClick={() => navigate('/profile')} />
          {(user?.role === 'SUPERADMIN' || user?.role === 'ADMIN') && (
            <SidebarItem 
              icon={<Shield size={18} />} 
              label="Admin Panel" 
              onClick={() => navigate('/admin-panel')}
            />
          )}
        </nav>

        {/* TIER STATUS CARD (From Theme) */}
        <div className="mt-8 p-4 bg-black rounded-xl text-white">
          <div className="flex justify-between items-start mb-3">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">{t('current_plan')}</p>
              <p className="text-sm font-bold text-[#D1FF00]">{user?.userType} {user?.tier}</p>
            </div>
            <span className="bg-white/10 text-[10px] px-2 py-0.5 rounded uppercase font-bold">{t('active_status')}</span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-[11px]">
              <span className="text-white/60">{t('sidebar_groups')}</span>
              <span>2 / 5</span>
            </div>
            <div className="w-full bg-white/10 h-1 rounded-full overflow-hidden">
              <div className="bg-[#D1FF00] w-[40%] h-full"></div>
            </div>
            <p className="text-[9px] text-white/40 italic">{t('unlimited_editions')}</p>
          </div>
        </div>

        <button 
          onClick={logout}
          className="mt-8 flex items-center gap-3 px-4 py-3 text-text-secondary hover:text-text-primary transition-colors text-sm font-medium"
        >
          <LogOut size={18} />
          <span>{t('logout')}</span>
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-12 overflow-y-auto">
        <header className="flex justify-between items-end mb-12">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2 text-text-primary">{t('greet')}, {user?.fullName}</h1>
            <p className="text-text-secondary font-medium">{t('dash_subtitle')}</p>
          </div>
          <button 
            onClick={() => {}} 
            className="flex items-center gap-2 bg-black hover:bg-zinc-800 text-white px-6 py-3 rounded-xl font-semibold transition-all active:scale-95 shadow-sm text-sm"
          >
            <Plus size={20} />
            {t('new_group')}
          </button>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <StatCard icon={<Users className="text-blue-500" />} label={t('active_parts')} value="12" />
          <StatCard icon={<Clock className="text-emerald-500" />} label={t('total_time')} value="142h" />
          <StatCard icon={<LayoutDashboard className="text-indigo-500" />} label={t('monthly_sessions')} value="24" />
        </div>

        {/* Groups List */}
        <section>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-sm font-bold uppercase tracking-widest text-text-secondary">{t('recent_groups')}</h2>
            <button className="text-xs text-black font-bold hover:underline">{t('view_all')}</button>
          </div>

          <div className="grid gap-4">
            {groups.map((group, i) => (
              <motion.div 
                key={group.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                onClick={() => navigate(`/group/${group.id}`)}
                className="group flex items-center justify-between p-5 bg-bg-secondary border border-border-subtle rounded-xl hover:shadow-md transition-all cursor-pointer"
              >
                <div className="flex items-center gap-5">
                  <div className="w-12 h-12 bg-bg-primary rounded-lg flex items-center justify-center text-text-secondary group-hover:bg-black group-hover:text-white transition-colors">
                    <Users size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold mb-0.5">{group.name}</h3>
                    <div className="flex items-center gap-3 text-xs text-text-secondary">
                      <span className="flex items-center gap-1 font-medium">{group.participants} pessoas</span>
                      <span className="w-1 h-1 rounded-full bg-border-subtle" />
                      <span className="text-emerald-600 font-bold uppercase tracking-wider">{group.status}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <span className="text-[10px] text-text-secondary font-mono bg-bg-primary px-2 py-1 rounded">TR-{group.id}829</span>
                  <div className="w-8 h-8 rounded-full border border-border-subtle flex items-center justify-center group-hover:border-black group-hover:bg-black group-hover:text-white transition-all">
                    <ChevronRight size={16} />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </section>
      </main>
      
      {/* Fixed Status indicator from theme */}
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

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
