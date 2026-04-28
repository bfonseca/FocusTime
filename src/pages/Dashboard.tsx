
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
    <div className="min-h-screen bg-black text-white flex flex-col lg:flex-row font-sans">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-zinc-900 bg-zinc-950 flex flex-col p-6 h-auto lg:h-screen lg:sticky lg:top-0">
        <div className="flex items-center gap-3 mb-10 px-2 lg:px-0 cursor-pointer" onClick={() => navigate('/')}>
          <div className="w-8 h-8 bg-white text-black rounded-lg flex items-center justify-center font-bold">FT</div>
          <EditableText tKey="logo_text" className="font-bold text-xl uppercase italic" />
        </div>

        <nav className="flex-1 space-y-1 overflow-x-auto lg:overflow-visible flex lg:flex-col gap-2 lg:gap-1 pb-4 lg:pb-0 scrollbar-hide shrink-0">
          <SidebarItem 
            icon={<LayoutDashboard size={18} />} 
            label={<EditableText tKey="sidebar_home" />} 
            active={activeTab === 'home'} 
            onClick={() => setActiveTab('home')}
          />
          
          <FeatureGate feature="canUseMissions" showBadge={false}>
            <SidebarItem 
              icon={<Target size={18} />} 
              label={<EditableText tKey="sidebar_missions" />} 
              active={activeTab === 'missions'}
              onClick={() => setActiveTab('missions')} 
            />
          </FeatureGate>

          <FeatureGate feature="canUseParticipants" showBadge={false}>
            <SidebarItem 
              icon={<Users size={18} />} 
              label={<EditableText tKey="sidebar_participants" />} 
              active={activeTab === 'participants'}
              onClick={() => setActiveTab('participants')}
            />
          </FeatureGate>

          <FeatureGate feature="canUseGroups" showBadge={false}>
            <SidebarItem 
              icon={<Users size={18} />} 
              label={<EditableText tKey="sidebar_groups" />} 
              active={activeTab === 'groups'}
              onClick={() => setActiveTab('groups')} 
            />
          </FeatureGate>

          <SidebarItem 
            icon={<BarChart3 size={18} />} 
            label={<EditableText tKey="sidebar_reports" />} 
            active={activeTab === 'reports'}
            onClick={() => setActiveTab('reports')} 
          />
          <SidebarItem 
            icon={<ShieldCheck size={18} />} 
            label={<EditableText tKey="sidebar_subscription" />} 
            active={activeTab === 'subscription'}
            onClick={() => setActiveTab('subscription')} 
          />
        </nav>

        {/* Gamification Stats in Sidebar */}
        <div className="mt-8 p-6 bg-[#D1FF00] rounded-[32px] text-black">
          <div className="flex flex-col">
            <span className="text-[10px] font-black uppercase tracking-widest opacity-50 mb-4">
              <EditableText tKey="dash_trophies" />
            </span>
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
              <h1 className="text-sm lg:text-xl font-black tracking-tight text-white italic leading-tight">
                <EditableText tKey="dash_welcome" params={{ name: user?.fullName || t('user_default') }} />
              </h1>
              <EditableText tKey="dash_subtitle" className="heading-caps block" as="p" />
            </div>
          </div>
          <div className="flex items-center gap-4 lg:gap-8">
            <div className="hidden md:flex gap-4">
              <FeatureGate feature="canUseMissions" showBadge={false}>
                <button 
                  onClick={() => setIsCreatingMission(true)} 
                  className="btn-primary !px-6 !py-3 !text-[10px] !shadow-none"
                >
                  <Plus size={16} />
                  <EditableText tKey="dash_new_mission" />
                </button>
              </FeatureGate>
            </div>

            <UserNav />
          </div>
        </header>

        {/* Content Tabs */}
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-12"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
                <StatCard icon={<Users className="text-blue-500" />} label={<EditableText tKey="active_parts" />} value="12" />
                <StatCard icon={<Clock className="text-emerald-500" />} label={<EditableText tKey="total_time" />} value="142h" />
                <StatCard icon={<LayoutDashboard className="text-indigo-500" />} label={<EditableText tKey="monthly_sessions" />} value="24" />
              </div>

              <div id="missions-section">
                <FeatureGate feature="canUseMissions" showBadge={false} className="w-full">
                  <MissionsList openCreateFromExternal={isCreatingMission} setOpenCreateFromExternal={setIsCreatingMission} />
                </FeatureGate>
              </div>

              <div className="mt-16">
                <EditableText tKey="dash_other_groups" as="h2" className="heading-2 !text-xs lg:!text-xl mb-8" />
                <FeatureGate feature="canUseGroups" showBadge={false}>
                  <div className="p-12 border-2 border-dashed border-zinc-900 rounded-[40px] flex flex-col items-center justify-center text-center opacity-40">
                     <Users size={48} className="mb-4 text-zinc-700" />
                     <EditableText tKey="dash_no_individual_groups" as="p" className="heading-caps italic" />
                  </div>
                </FeatureGate>
              </div>
            </motion.div>
          )}

          {activeTab === 'missions' && (
            <motion.div
              key="missions"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <FeatureGate feature="canUseMissions" className="w-full">
                <MissionsList openCreateFromExternal={isCreatingMission} setOpenCreateFromExternal={setIsCreatingMission} />
              </FeatureGate>
            </motion.div>
          )}

          {activeTab === 'participants' && (
            <motion.div
              key="participants"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <FeatureGate feature="canUseParticipants" className="w-full">
                <ParticipantsManager />
              </FeatureGate>
            </motion.div>
          )}

          {activeTab === 'groups' && (
            <motion.div
              key="groups"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <FeatureGate feature="canUseGroups" className="w-full">
                <GroupsManager />
              </FeatureGate>
            </motion.div>
          )}
          
          {(['reports', 'subscription'] as const).includes(activeTab as any) && (
             <motion.div
              key="fallback"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="py-20 flex flex-col items-center justify-center text-zinc-500"
             >
               <Plus size={48} className="mb-4 opacity-10 rotate-45" />
               <p className="font-black uppercase tracking-widest text-xs">{t('coming_soon') || "Em breve"}</p>
             </motion.div>
          )}
        </AnimatePresence>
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

function SidebarItem({ icon, label, active = false, onClick }: { icon: React.ReactNode, label: React.ReactNode, active?: boolean, onClick?: () => void }) {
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

function StatCard({ icon, label, value }: { icon: React.ReactNode, label: React.ReactNode, value: string }) {
  return (
    <div className="p-8 bg-zinc-900/50 border border-zinc-800 rounded-[32px] hover:border-zinc-700 transition-all group">
      <div className="w-10 h-10 bg-zinc-800 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <div className="text-zinc-500 text-[10px] font-black uppercase tracking-widest mb-2 italic">{label}</div>
      <div className="text-3xl font-black tabular-nums">{value}</div>
    </div>
  );
}
