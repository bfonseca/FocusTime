
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LayoutDashboard, Clock, Users, Plus, Settings, ChevronRight, BarChart3, ShieldCheck, Shield, Target } from 'lucide-react';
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

export function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [dbType, setDbType] = React.useState('...');
  const [isCreatingMission, setIsCreatingMission] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<'home' | 'missions' | 'participants' | 'groups' | 'reports' | 'subscription'>('home');

  const limits = getTierLimits(user?.userType, user?.tier, user?.tier_info);

  React.useEffect(() => {
    fetch('/api/system/status')
      .then(res => res.json())
      .then(data => setDbType(data.dbType))
      .catch(() => setDbType('UNKNOWN'));
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-abyss text-white flex flex-col md:flex-row font-sans overflow-hidden">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex w-72 flex-col bg-abyss border-r border-white/5 p-8 h-screen sticky top-0">
        <div className="flex items-center gap-3 mb-16 cursor-pointer" onClick={() => navigate('/')}>
          <div className="w-10 h-10 bg-neon-flow rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(147,51,234,0.3)]">
             <LayoutDashboard size={20} className="text-white" />
          </div>
          <div>
            <h1 className="font-black text-xl tracking-tighter leading-none italic uppercase">iLeve</h1>
            <span className="text-[8px] font-black uppercase tracking-[0.2em] text-zinc-500">Deep Work Mode</span>
          </div>
        </div>

        <nav className="flex-1 space-y-2">
          <SidebarItem 
            icon={<LayoutDashboard size={18} />} 
            label="DASH" 
            active={activeTab === 'home'} 
            onClick={() => setActiveTab('home')}
          />
          <SidebarItem 
            icon={<Target size={18} />} 
            label="LOGS" 
            active={activeTab === 'missions'}
            onClick={() => setActiveTab('missions')} 
          />
          <SidebarItem 
            icon={<BarChart3 size={18} />} 
            label="MONITOR" 
            active={activeTab === 'reports'}
            onClick={() => setActiveTab('reports')} 
          />
          <SidebarItem 
            icon={<Users size={18} />} 
            label="NODES" 
            active={activeTab === 'participants'}
            onClick={() => setActiveTab('participants')}
          />
          <SidebarItem 
            icon={<Settings size={18} />} 
            label="SET" 
            active={activeTab === 'subscription'}
            onClick={() => setActiveTab('subscription')} 
          />
        </nav>

        <button className="btn-mission w-full mt-auto">
          Start Flow
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 lg:p-12 overflow-y-auto pb-24 md:pb-12">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="heading-premium lg:text-3xl">
              Welcome back, {user?.fullName || 'Victor'}
            </h1>
            <p className="text-zinc-500 font-medium text-sm">
              Ready to enter your deep work session? Your focus score is up 12% today.
            </p>
          </div>
          <div className="flex items-center gap-4">
             <div className="hidden md:flex items-center gap-3 bg-zinc-900/50 px-4 py-2 rounded-full border border-white/5">
                <Shield size={14} className="text-neon-emerald" />
                <span className="text-[10px] font-black uppercase tracking-widest">Flowing</span>
                <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-neon-emerald">
                  <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Victor" alt="Avatar" />
                </div>
             </div>
             <button className="btn-mission" onClick={() => setIsCreatingMission(true)}>
               <Plus size={18} /> New Mission
             </button>
          </div>
        </header>

        {/* Content Tabs */}
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.02 }}
              className="space-y-12"
            >
              {/* Feature Hero Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Current Sprint */}
                <div className="lg:col-span-8 glass-card relative overflow-hidden flex flex-col justify-between min-h-[400px]">
                  <div className="relative z-10">
                    <span className="text-[10px] font-black uppercase tracking-[0.3em] text-neon-blue mb-2 block">Current Sprint</span>
                    <h2 className="heading-premium text-4xl lg:text-5xl">Design System Refresh</h2>
                  </div>
                  
                  <div className="flex-1 flex items-center justify-center py-8">
                    <div className="relative w-48 h-48">
                       <svg className="w-full h-full transform -rotate-90">
                         <circle cx="96" cy="96" r="88" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-zinc-900" />
                         <circle cx="96" cy="96" r="88" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-neon-blue" strokeDasharray={552} strokeDashoffset={200} strokeLinecap="round" />
                       </svg>
                       <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-4xl font-black tabular-nums">42:15</span>
                          <span className="text-[8px] font-black uppercase tracking-widest text-zinc-500">Remaining</span>
                       </div>
                    </div>
                  </div>

                  <button className="absolute top-8 right-8 w-12 h-12 glass-surface rounded-full flex items-center justify-center group hover:bg-white transition-all">
                    <div className="w-0 h-0 border-t-[6px] border-t-transparent border-l-[10px] border-l-white border-b-[6px] border-b-transparent ml-1 group-hover:border-l-black" />
                  </button>
                </div>

                {/* Side Stats */}
                <div className="lg:col-span-4 flex flex-col gap-6">
                  <div className="glass-card flex-1">
                    <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center mb-6">
                      <Clock className="text-amber-500" size={24} />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-1">Daily Streak</span>
                    <h3 className="text-3xl font-black">15 Days</h3>
                    <div className="mt-4 h-1 w-full bg-zinc-900 rounded-full overflow-hidden">
                      <div className="h-full w-2/3 bg-amber-500" />
                    </div>
                  </div>

                  <div className="glass-card flex-1">
                    <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center mb-6 text-indigo-500">
                      <LayoutDashboard size={24} />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-1">Flow Efficiency</span>
                    <h3 className="text-3xl font-black">88%</h3>
                    <div className="mt-2 flex items-center gap-1 text-[10px] text-neon-emerald font-bold">
                       <Plus size={10} /> 5% from last week
                    </div>
                  </div>
                </div>
              </div>

              {/* Missions Section */}
              <div>
                <header className="flex items-center justify-between mb-8">
                  <h2 className="heading-premium text-2xl uppercase italic tracking-tighter">Missões Ativas</h2>
                  <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-white/5">
                    {['Active', 'Ready', 'Done'].map(tab => (
                      <button key={tab} className={cn("px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all", tab === 'Active' ? "bg-zinc-800 text-white shadow-lg" : "text-zinc-500")}>
                        {tab}
                      </button>
                    ))}
                  </div>
                </header>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <MissionSmallCard title="Refactor Landing Page" tag="UI Design" time="2h left" participants={['https://api.dicebear.com/7.x/avataaars/svg?seed=A', 'https://api.dicebear.com/7.x/avataaars/svg?seed=B']} />
                  <MissionSmallCard title="API Authentication" tag="Backend" time="Tomorrow" participants={['https://api.dicebear.com/7.x/avataaars/svg?seed=C']} />
                  <div className="border-2 border-dashed border-white/5 rounded-[32px] flex flex-col items-center justify-center p-8 group cursor-pointer hover:bg-white/5 transition-all" onClick={() => setActiveTab('missions')}>
                     <div className="w-12 h-12 bg-zinc-900 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                        <Plus size={24} className="text-zinc-500" />
                     </div>
                     <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Add New Mission</span>
                  </div>
                </div>
              </div>

              {/* Groups Section */}
              <div>
                 <h2 className="heading-premium text-2xl mb-8 uppercase italic tracking-tighter">Clusters Operacionais</h2>
                 <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <GroupCard icon={<Plus size={20} className="text-white" />} title="Design Ops" activeCount={8} color="bg-blue-500" />
                    <GroupCard icon={<LayoutDashboard size={20} className="text-white" />} title="Dev Core" activeCount={12} color="bg-orange-500" />
                    <GroupCard icon={<BarChart3 size={20} className="text-white" />} title="Growth" activeCount={4} color="bg-emerald-500" />
                    <div className="border-2 border-dashed border-white/5 rounded-[24px] p-6 flex flex-col items-center justify-center opacity-30 cursor-pointer" onClick={() => setActiveTab('groups')}>
                       <Users size={20} />
                       <span className="text-[10px] font-black uppercase tracking-widest mt-2">Join New</span>
                    </div>
                 </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'missions' && (
            <motion.div key="missions" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
               <MissionsList />
            </motion.div>
          )}

          {activeTab === 'participants' && (
            <motion.div key="participants" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
               <ParticipantsManager />
            </motion.div>
          )}

          {activeTab === 'groups' && (
            <motion.div key="groups" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
               <GroupsManager />
            </motion.div>
          )}

          {activeTab === 'reports' && (
             <motion.div key="reports" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="py-32 flex flex-col items-center justify-center opacity-40 text-center">
                <BarChart3 size={64} strokeWidth={1} className="mb-6 text-neon-blue" />
                <h2 className="text-2xl font-black italic uppercase tracking-widest">Nerve_Metrics_Beta</h2>
                <p className="text-zinc-500 mt-2">Personal telemetry synchronization pending next patch.</p>
             </motion.div>
          )}

          {activeTab === 'subscription' && (
             <motion.div key="subscription" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-10 glass-card">
                <div className="flex items-center gap-4 mb-10">
                   <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10">
                      <ShieldCheck size={32} className="text-neon-emerald" />
                   </div>
                   <div>
                      <h2 className="text-2xl font-black uppercase tracking-tighter italic">Identity Management</h2>
                      <p className="text-zinc-500 text-sm">Configure your deep work credentials and network preferences.</p>
                   </div>
                </div>
                <div className="space-y-4">
                   <div className="p-6 bg-zinc-900/30 rounded-2xl border border-white/5 flex items-center justify-between">
                       <span className="heading-caps text-zinc-400">Current Tier</span>
                       <span className="px-4 py-1.5 bg-neon-flow rounded-lg text-xs font-black uppercase tracking-widest text-white">{user?.tier || 'Pro'}</span>
                   </div>
                </div>
             </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Nav - Mobile */}
      <nav className="md:hidden bottom-nav-bar">
        <MobileNavItem icon={<LayoutDashboard size={20} />} label="Dash" active={activeTab === 'home'} onClick={() => setActiveTab('home')} />
        <MobileNavItem icon={<BarChart3 size={20} />} label="Logs" active={activeTab === 'reports'} onClick={() => setActiveTab('reports')} />
        <div className="central-mission-btn shadow-[0_0_20px_rgba(59,130,246,0.5)]">
           <LayoutDashboard size={24} />
        </div>
        <MobileNavItem icon={<Users size={20} />} label="People" active={activeTab === 'participants'} onClick={() => setActiveTab('participants')} />
        <MobileNavItem icon={<Settings size={20} />} label="Set" active={activeTab === 'subscription'} onClick={() => setActiveTab('subscription')} />
      </nav>
      
      {/* Biometric Scan Line */}
      <div className="scan-line opacity-10" />
    </div>
  );
}

function SidebarItem({ icon, label, active = false, onClick }: { icon: React.ReactNode, label: string, active?: boolean, onClick?: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-4 px-6 py-4 rounded-2xl transition-all font-black uppercase italic tracking-widest text-[11px]",
        active ? "bg-white/5 text-neon-blue border border-white/10" : "text-zinc-500 hover:text-white"
    )}>
      {icon}
      <span>{label}</span>
      {active && <div className="ml-auto w-1 h-1 rounded-full bg-neon-blue shadow-[0_0_8px_rgba(59,130,246,1)]" />}
    </button>
  );
}

function MobileNavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button onClick={onClick} className={cn("nav-icon-container", active ? "nav-icon-active" : "text-zinc-500")}>
      {icon}
      <span className="text-[7px]">{label}</span>
    </button>
  );
}

function MissionSmallCard({ title, tag, time, participants }: { title: string, tag: string, time: string, participants: string[] }) {
  return (
    <div className="glass-card hover:border-white/20 transition-all cursor-pointer group">
      <div className="flex items-center justify-between mb-4">
        <span className="px-3 py-1 bg-neon-blue/10 border border-neon-blue/20 rounded-lg text-[8px] font-black uppercase text-neon-blue tracking-widest">{tag}</span>
        <button className="text-zinc-600 hover:text-white"><Plus size={16} className="rotate-45" /></button>
      </div>
      <h3 className="font-black italic text-lg mb-4 group-hover:text-neon-blue transition-colors line-clamp-1">{title}</h3>
      <div className="flex items-center justify-between mt-auto">
        <div className="flex -space-x-2">
          {participants.map((p, i) => (
            <img key={i} src={p} className="w-6 h-6 rounded-full border-2 border-abyss" alt="User" />
          ))}
        </div>
        <div className="flex items-center gap-1.5 text-zinc-500 text-[10px] font-medium">
           <Clock size={12} /> {time}
        </div>
      </div>
    </div>
  );
}

function GroupCard({ icon, title, activeCount, color }: { icon: React.ReactNode, title: string, activeCount: number, color: string }) {
  return (
    <div className="glass-card p-6 flex flex-col items-center justify-center text-center hover:scale-105 transition-all cursor-pointer">
       <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-4 shadow-lg", color)}>
          {icon}
       </div>
       <h3 className="font-black italic uppercase tracking-tight text-sm mb-1">{title}</h3>
       <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">{activeCount} Active</span>
    </div>
  );
}

