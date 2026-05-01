import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, LayoutDashboard, Settings, Shield, Database, 
  Activity, UserPlus, Mail, Star, Terminal, ChevronLeft, 
  X, Briefcase, User as UserIcon, Clock, HardDrive, Edit3, Trash2,
  AlertCircle, Check, Loader2, Search, ChevronRight, Languages, FileEdit, Target
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { SystemMetrics } from '../components/SystemMetrics';
import { AdminLogs } from '../components/AdminLogs';
import { TierManager } from '../components/TierManager';
import { TranslationManager } from '../components/TranslationManager';
import { UserNav } from '../components/UserNav';
import { cn } from '../lib/utils';
import { EditableText } from '../components/EditableText';
import { EditableImage } from '../components/EditableImage';
import { BlogManager } from '../components/BlogManager';
import { MainLayout } from '../components/MainLayout';

interface AdminStats {
  users: number;
  groups: number;
  timers: number;
  missions: number;
  new: {
    users: number;
    usersItems: string[];
    groups: number;
    groupsItems: string[];
    timers: number;
    timersItems: string[];
    missions: number;
    missionsItems: string[];
  };
}

interface User {
  id: string;
  email: string;
  fullName: string;
  user_type: string;
  tier: string;
  role: string;
  profile_meta: any;
  created_at: string;
}

export function AdminDashboard() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab') as any;
  const [activeTab, setActiveTab] = React.useState<'overview' | 'users' | 'tiers' | 'metrics' | 'localization' | 'blog' | 'settings'>(
    ['overview', 'users', 'tiers', 'metrics', 'localization', 'blog', 'settings'].includes(tabFromUrl) ? tabFromUrl : 'overview'
  );
  
  React.useEffect(() => {
    setSearchParams({ tab: activeTab }, { replace: true });
  }, [activeTab, setSearchParams]);
  const [stats, setStats] = React.useState<AdminStats | null>(null);
  const [users, setUsers] = React.useState<User[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedUserId, setSelectedUserId] = React.useState<string | null>(null);
  const [userDetails, setUserDetails] = React.useState<any>(null);
  const [isUpdatingUser, setIsUpdatingUser] = React.useState(false);
  const [availableTiers, setAvailableTiers] = React.useState<any[]>([]);
  const [userSearch, setUserSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState('ALL');
  const [tierFilter, setTierFilter] = React.useState('ALL');
  const [userToDelete, setUserToDelete] = React.useState<User | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const filteredUsers = React.useMemo(() => {
    if (!users || !Array.isArray(users)) return [];
    return users.filter(u => {
      const email = u.email || '';
      const name = u.fullName || '';
      const matchesSearch = email.toLowerCase().includes(userSearch.toLowerCase()) || 
                           name.toLowerCase().includes(userSearch.toLowerCase());
      const matchesType = typeFilter === 'ALL' || u.user_type === typeFilter;
      const matchesTier = tierFilter === 'ALL' || u.tier === tierFilter;
      return matchesSearch && matchesType && matchesTier;
    });
  }, [users, userSearch, typeFilter, tierFilter]);

  React.useEffect(() => {
    const fetchTiers = async () => {
      try {
        const res = await fetch('/api/admin/tiers', {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('focustime_token')}` }
        });
        if (res.ok) setAvailableTiers(await res.json());
      } catch (err) { console.error(err); }
    };
    fetchTiers();
  }, []);

  React.useEffect(() => {
    if (selectedUserId) {
      fetchUserDetails(selectedUserId);
    } else {
      setUserDetails(null);
    }
  }, [selectedUserId]);

  const fetchUserDetails = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/users/${id}/details`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('focustime_token')}` }
      });
      if (res.ok) setUserDetails(await res.json());
    } catch (err) { console.error(err); }
  };

  React.useEffect(() => {
    if (user?.role !== 'SUPERADMIN' && user?.role !== 'ADMIN') {
      navigate('/dashboard');
      return;
    }

    const fetchData = async () => {
      try {
        const token = localStorage.getItem('focustime_token');
        const lastAccess = localStorage.getItem('last_admin_access') || new Date().toISOString();
        
        const [statsRes, usersRes] = await Promise.all([
          fetch(`/api/admin/stats?since=${encodeURIComponent(lastAccess)}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          }),
          fetch('/api/admin/users', {
            headers: { 'Authorization': `Bearer ${token}` }
          })
        ]);

        if (statsRes.ok && usersRes.ok) {
          const statsData = await statsRes.json();
          const usersData = await usersRes.json();
          setStats(statsData);
          setUsers(usersData);
          
          // Update last access after showing what's new
          localStorage.setItem('last_admin_access', new Date().toISOString());
        }
      } catch (error) {
        console.error("Erro ao carregar dados admin:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, navigate]);

  const handleUpdateUsersList = async (userId: string, updates: any) => {
    try {
      const token = localStorage.getItem('focustime_token');
      const res = await fetch(`/api/admin/users/${userId}/update-role-tier`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || t('admin_err_user_update'));
      }

      // Map updates to snake_case for local state consistency
      const stateUpdates = { ...updates };
      if (updates.userType) {
        stateUpdates.user_type = updates.userType;
        delete stateUpdates.userType;
      }
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, ...stateUpdates } : u));
      if (selectedUserId === userId) fetchUserDetails(userId);
    } catch (error: any) {
      alert(`${t('common_error')}: ${error.message}`);
      console.error("Erro ao atualizar:", error);
    }
  };

  const UserDetailsModal = () => {
    const [localTier, setLocalTier] = React.useState(userDetails?.tier);
    const [localUserType, setLocalUserType] = React.useState(userDetails?.user_type);
    const [localRole, setLocalRole] = React.useState(userDetails?.role);
    const [isSavingLocal, setIsSavingLocal] = React.useState(false);

    if (!userDetails) return null;

    const handleSave = async () => {
      setIsSavingLocal(true);
      await handleUpdateUsersList(userDetails.id, { 
        tier: localTier, 
        userType: localUserType, 
        role: localRole 
      });
      setIsSavingLocal(false);
      setSelectedUserId(null);
    };

    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/90 backdrop-blur-sm"
          onClick={() => setSelectedUserId(null)}
        />
        <motion.div 
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="relative w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-[40px] overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div className="p-8 flex justify-between items-center border-b border-zinc-900">
            <div className="flex items-center gap-4">
              {userDetails.profile?.avatarUrl ? (
                <img src={userDetails.profile.avatarUrl} className="w-16 h-16 rounded-[24px] object-cover ring-2 ring-white/10" alt="" />
              ) : (
                <div className="w-16 h-16 rounded-[24px] bg-zinc-900 flex items-center justify-center text-2xl font-black text-primary">
                  {userDetails.profile?.fullName?.[0] || '?'}
                </div>
              )}
              <div>
                <h3 className="font-black text-white uppercase tracking-widest text-lg italic">{userDetails.profile?.fullName || t('admin_modal_default_user')}</h3>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{userDetails.email}</p>
              </div>
            </div>
            <button onClick={() => setSelectedUserId(null)} className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white">
              <X size={20} />
            </button>
          </div>

          <div className="p-8 overflow-y-auto space-y-8 scrollbar-thin scrollbar-thumb-zinc-800">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-3xl">
                <div className="flex justify-between items-start mb-4">
                  <div className="p-3 bg-zinc-800 rounded-xl">
                    <Clock className="text-emerald-500" size={20} />
                  </div>
                  <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest"><EditableText tKey="admin_modal_capacity" /></span>
                </div>
                <p className="text-3xl font-black text-white tabular-nums">
                  {userDetails.stats?.timers_count} / {userDetails.stats?.timer_limit}
                </p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase mt-1"><EditableText tKey="admin_modal_timers_usage" /></p>
              </div>
              <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-3xl">
                <div className="flex justify-between items-start mb-4">
                  <div className="p-3 bg-zinc-800 rounded-xl">
                    <Briefcase className="text-blue-500" size={20} />
                  </div>
                  <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest"><EditableText tKey="admin_modal_account_type" /></span>
                </div>
                <p className="text-3xl font-black text-white uppercase italic">{userDetails.user_type}</p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase mt-1"><EditableText tKey="admin_modal_access_level" /></p>
              </div>
            </div>

            {/* Form Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="form-group">
                <label className="form-label"><EditableText tKey="admin_modal_plan_tier" /></label>
                <select 
                  value={localTier}
                  onChange={(e) => setLocalTier(e.target.value)}
                  className="form-select !bg-zinc-900 !border-zinc-800 !text-white !rounded-2xl"
                >
                  {availableTiers.map(t => (
                    <option key={t.id} value={t.slug}>{t.name} {!t.is_active && t('admin_disabled_suffix')}</option>
                  ))}
                  {!availableTiers.find(t => t.slug === localTier) && (
                    <option value={localTier}>{localTier} {t('admin_legacy_suffix')}</option>
                  )}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label"><EditableText tKey="admin_modal_entity_type" /></label>
                <select 
                  value={localUserType}
                  onChange={(e) => setLocalUserType(e.target.value)}
                  className="form-select !bg-zinc-900 !border-zinc-800 !text-white !rounded-2xl"
                >
                  <option value="INDIVIDUAL">{t('admin_type_individual_label')}</option>
                  <option value="COMPANY">{t('admin_type_company_label')}</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label"><EditableText tKey="admin_modal_admin_privs" /></label>
                <select 
                  value={localRole}
                  onChange={(e) => setLocalRole(e.target.value)}
                  className="form-select !bg-zinc-900 !border-zinc-800 !text-white !rounded-2xl"
                >
                  <option value="OWNER">{t('admin_role_owner')} ({t('blog_default_author')})</option>
                  <option value="ADMIN">{t('admin_role_admin')}</option>
                  <option value="SUPERADMIN">{t('admin_role_superadmin')}</option>
                </select>
              </div>
            </div>

            <div className="p-6 bg-amber-500/10 border border-amber-500/20 rounded-[32px] flex gap-4">
              <AlertCircle className="text-amber-500 shrink-0" size={20} />
              <div>
                <p className="text-xs font-bold text-amber-500 uppercase tracking-widest mb-1"><EditableText tKey="admin_modal_security_note" /></p>
                <p className="text-[10px] text-amber-500/80 leading-relaxed italic">
                  <EditableText tKey="admin_modal_security_desc" />
                </p>
              </div>
            </div>
          </div>

          <div className="p-8 bg-zinc-900/30 border-t border-zinc-900 flex justify-end">
            <button 
              onClick={handleSave}
              disabled={isSavingLocal}
              className="btn-primary !bg-white !text-black !text-xs !shadow-none"
            >
              {isSavingLocal ? <Loader2 className="animate-spin" size={16} /> : <Check size={16} />}
              <EditableText tKey="admin_modal_done" />
            </button>
          </div>
        </motion.div>
      </div>
    );
  };

  const DeleteConfirmModal = () => {
    if (!userToDelete) return null;

    const handleDelete = async () => {
      setIsDeleting(true);
      try {
        const token = localStorage.getItem('focustime_token');
        const res = await fetch(`/api/admin/users/${userToDelete.id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Erro ao eliminar utilizador');
        }

        setUsers(prev => prev.filter(u => u.id !== userToDelete.id));
        setUserToDelete(null);
      } catch (error: any) {
        alert(error.message);
      } finally {
        setIsDeleting(false);
      }
    };

    return (
      <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/90 backdrop-blur-md"
          onClick={() => setUserToDelete(null)}
        />
        <motion.div 
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-[40px] overflow-hidden p-8 flex flex-col items-center text-center"
        >
          <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mb-6">
            <Trash2 className="text-red-500" size={32} />
          </div>

          <h3 className="text-xl font-black text-white uppercase italic tracking-widest mb-2"><EditableText tKey="admin_delete_title" /></h3>
          <p className="text-zinc-500 text-xs mb-8"><EditableText tKey="admin_delete_desc" /></p>

          <div className="flex flex-col items-center gap-4 mb-10 w-full p-6 bg-zinc-900/50 rounded-3xl border border-zinc-800">
             {userToDelete.profile_meta?.avatarUrl ? (
               <img src={userToDelete.profile_meta.avatarUrl} className="w-20 h-20 rounded-[28px] object-cover ring-4 ring-white/5" alt="" />
             ) : (
               <div className="w-20 h-20 rounded-[28px] bg-zinc-800 flex items-center justify-center text-2xl font-black text-primary italic">
                 {userToDelete.fullName?.[0] || '?'}
               </div>
             )}
             <div>
                <p className="text-lg font-black text-white uppercase italic tracking-widest">{userToDelete.fullName || t('admin_modal_default_user')}</p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">{userToDelete.email}</p>
             </div>
          </div>

          <div className="flex gap-4 w-full">
            <button 
              onClick={() => setUserToDelete(null)}
              className="btn-secondary flex-1 !text-[10px]"
            >
              <EditableText tKey="admin_cancel" />
            </button>
            <button 
              onClick={handleDelete}
              disabled={isDeleting}
              className="btn-primary flex-1 !bg-red-500 !text-white !text-[10px] hover:!bg-red-600"
            >
              {isDeleting ? <Loader2 className="animate-spin" size={14} /> : <Trash2 size={14} />}
              <EditableText tKey="admin_delete_action" />
            </button>
          </div>
        </motion.div>
      </div>
    );
  };

  if (loading) return (
    <div className="min-h-screen bg-transparent flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      <p className="text-zinc-500 font-black uppercase tracking-[0.2em] text-[10px]"><EditableText tKey="admin_authenticating" /></p>
    </div>
  );

  return (
    <MainLayout showSidebar={false}>
      <div className="min-h-screen bg-transparent text-white font-sans selection:bg-neon-blue/30">
        
        {/* Navigation Tabs for Admin */}
        <div className="flex flex-wrap items-center gap-2 mb-12 bg-white/[0.02] p-2 rounded-[24px] border border-white/5 backdrop-blur-sm">
          {[
            { id: 'overview', label: t('admin_tab_overview'), icon: Activity },
            { id: 'users', label: t('admin_tab_users'), icon: Users },
            { id: 'tiers', label: t('admin_tab_tiers'), icon: Star },
            { id: 'blog', label: t('admin_tab_blog'), icon: FileEdit },
            { id: 'localization', label: t('admin_tab_localization'), icon: Languages },
            { id: 'metrics', label: t('admin_tab_metrics'), icon: Database },
            { id: 'settings', label: t('admin_tab_settings'), icon: Settings },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "flex items-center gap-3 px-6 py-3 rounded-xl transition-all group relative overflow-hidden",
                activeTab === tab.id 
                  ? "bg-white/5 text-white shadow-lg border border-white/10" 
                  : "text-zinc-500 hover:text-white hover:bg-white/5"
              )}
            >
              <tab.icon size={16} className={cn("transition-colors", activeTab === tab.id ? "text-neon-blue" : "group-hover:text-white")} />
              <span className="text-[10px] font-black uppercase tracking-[0.2em]">{tab.label}</span>
              {activeTab === tab.id && (
                <motion.div layoutId="activeTabUnder" className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-neon-flow rounded-full" />
              )}
            </button>
          ))}
        </div>

        <div className="mb-12">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl lg:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">
              {activeTab === 'overview' && t('admin_title_overview')}
              {activeTab === 'users' && t('admin_title_users')}
              {activeTab === 'tiers' && t('admin_title_tiers')}
              {activeTab === 'blog' && t('admin_title_blog')}
              {activeTab === 'localization' && t('admin_title_localization')}
              {activeTab === 'metrics' && t('admin_title_metrics')}
              {activeTab === 'settings' && t('admin_title_settings')}
            </h1>
            <span className="px-2 py-0.5 bg-white/5 border border-white/10 rounded-md text-[8px] font-black text-neon-blue uppercase">{t('admin_syslog_sec')}</span>
          </div>
          <div className="flex items-center gap-2 mt-2">
            <div className="w-1.5 h-1.5 rounded-full bg-neon-emerald animate-pulse" />
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">{t('admin_session_active')}</p>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div 
              key="overview"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
            >
              <button 
                onClick={() => setActiveTab('users')}
                className="glass-card group text-left hover:border-white/20 transition-all overflow-hidden"
              >
                <Users size={80} className="absolute -right-6 -bottom-6 text-white/5 transition-transform group-hover:scale-110 group-hover:text-neon-blue/10" />
                <div className="flex justify-between items-start mb-6">
                  <h3 className="text-zinc-500 text-[10px] font-black uppercase tracking-widest">{t('admin_stat_nodes')}</h3>
                  {stats?.new?.users ? (
                    <span className="bg-neon-blue/10 text-neon-blue text-[8px] font-black px-2 py-1 rounded-full border border-neon-blue/20">
                      +{stats.new.users} {t('admin_stat_new')}
                    </span>
                  ) : null}
                </div>
                <p className="text-4xl lg:text-5xl font-black italic tracking-tighter mb-4">{stats?.users || 0}</p>
                {stats?.new?.usersItems && stats.new.usersItems.length > 0 && (
                  <div className="flex flex-wrap gap-1 opacity-40 group-hover:opacity-100 transition-opacity">
                    {stats.new.usersItems.map((name, i) => (
                      <span key={i} className="text-[8px] font-bold text-zinc-400 bg-white/5 px-1.5 py-0.5 rounded border border-white/5">{name}</span>
                    ))}
                  </div>
                )}
              </button>

              <div className="glass-card group relative overflow-hidden">
                <LayoutDashboard size={80} className="absolute -right-6 -bottom-6 text-white/5 transition-transform group-hover:scale-110 group-hover:text-neon-purple/10" />
                <div className="flex justify-between items-start mb-6">
                  <h3 className="text-zinc-500 text-[10px] font-black uppercase tracking-widest">{t('admin_stat_groups')}</h3>
                  {stats?.new?.groups ? (
                    <span className="bg-neon-purple/10 text-neon-purple text-[8px] font-black px-2 py-1 rounded-full border border-neon-purple/20">
                      +{stats.new.groups} {t('admin_stat_new')}
                    </span>
                  ) : null}
                </div>
                <p className="text-4xl lg:text-5xl font-black italic tracking-tighter mb-4">{stats?.groups || 0}</p>
              </div>

              <div className="glass-card group relative overflow-hidden">
                <Target size={80} className="absolute -right-6 -bottom-6 text-white/5 transition-transform group-hover:scale-110 group-hover:text-neon-flow/10" />
                <div className="flex justify-between items-start mb-6">
                  <h3 className="text-zinc-500 text-[10px] font-black uppercase tracking-widest">{t('admin_stat_missions')}</h3>
                  {stats?.new?.missions ? (
                    <span className="bg-neon-flow/10 text-neon-flow text-[8px] font-black px-2 py-1 rounded-full border border-neon-flow/20">
                      +{stats.new.missions} {t('admin_stat_new')}
                    </span>
                  ) : null}
                </div>
                <p className="text-4xl lg:text-5xl font-black italic tracking-tighter mb-4">{stats?.missions || 0}</p>
              </div>

              <div className="glass-card group relative overflow-hidden">
                <Activity size={80} className="absolute -right-6 -bottom-6 text-white/5 transition-transform group-hover:scale-110 group-hover:text-neon-emerald/10" />
                <div className="flex justify-between items-start mb-6">
                  <h3 className="text-zinc-500 text-[10px] font-black uppercase tracking-widest">{t('admin_stat_sessions')}</h3>
                  {stats?.new?.timers ? (
                    <span className="bg-neon-emerald/10 text-neon-emerald text-[8px] font-black px-2 py-1 rounded-full border border-neon-emerald/20">
                      +{stats.new.timers} {t('admin_stat_new')}
                    </span>
                  ) : null}
                </div>
                <p className="text-4xl lg:text-5xl font-black italic tracking-tighter mb-4">{stats?.timers || 0}</p>
              </div>
            </motion.div>
          )}

          {activeTab === 'users' && (
            <motion.div 
              key="users"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card !p-0 overflow-hidden"
            >
              <div className="p-8 border-b border-white/5 bg-white/5 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                  <h3 className="font-black text-white italic uppercase tracking-widest text-lg">{t('admin_users_infrastructure')}</h3>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] mt-1">{t('admin_users_subtitle')}</p>
                </div>
                
                <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
                   <div className="relative flex-1 md:w-64">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                    <input 
                      type="text"
                      placeholder={t('admin_search_id_placeholder')}
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-xl pl-11 pr-4 py-3 text-[10px] font-bold tracking-widest text-white focus:border-neon-blue outline-none transition-all placeholder:text-zinc-700"
                    />
                  </div>

                  <select 
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 outline-none hover:border-white/20 transition-all cursor-pointer"
                  >
                    <option value="ALL">{t('admin_filter_all_types')}</option>
                    <option value="INDIVIDUAL">{t('admin_type_individual')}</option>
                    <option value="COMPANY">{t('admin_type_entity')}</option>
                  </select>

                  <select 
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value)}
                    className="bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 outline-none hover:border-white/20 transition-all cursor-pointer"
                  >
                    <option value="ALL">{t('admin_filter_all_tiers')}</option>
                    {availableTiers.map(t => (
                      <option key={t.id} value={t.slug}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-black/20 text-[10px] uppercase tracking-[0.2em] text-zinc-500 font-bold border-b border-white/5">
                    <tr>
                      <th className="px-8 py-5">{t('admin_table_identity')}</th>
                      <th className="px-8 py-5">{t('admin_table_type')}</th>
                      <th className="px-8 py-5">{t('admin_table_protocol')}</th>
                      <th className="px-8 py-5">{t('admin_table_status_level')}</th>
                      <th className="px-8 py-5">{t('admin_table_adesao')}</th>
                      <th className="px-8 py-5 text-right">{t('admin_table_actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-8 py-12 text-center text-zinc-500">
                          <Activity size={32} className="mx-auto mb-4 opacity-20" />
                          <p className="text-[10px] font-black uppercase tracking-widest">{t('admin_no_nodes_detected')}</p>
                        </td>
                      </tr>
                    ) : filteredUsers.map(u => (
                      <tr key={u.id} className="hover:bg-white/5 transition-colors group cursor-pointer" onClick={() => setSelectedUserId(u.id)}>
                        <td className="px-8 py-5">
                          <div className="flex items-center gap-4">
                            {u.profile_meta?.avatarUrl ? (
                              <img src={u.profile_meta.avatarUrl} className="w-10 h-10 rounded-xl object-cover ring-1 ring-white/10" alt="" />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center font-black text-xs text-neon-blue ring-1 ring-white/10 italic">
                                {u.fullName?.[0] || 'N'}
                              </div>
                            )}
                            <div>
                              <p className="text-sm font-black text-white italic tracking-tighter uppercase">{u.fullName || t('common_anonymous')}</p>
                              <p className="text-[8px] font-bold text-zinc-500 uppercase tracking-widest">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-8 py-5">
                          <span className={cn(
                            "text-[8px] font-black px-2 py-0.5 rounded-md border uppercase tracking-[0.2em]",
                            u.user_type === 'COMPANY' ? "border-neon-purple/20 bg-neon-purple/10 text-neon-purple" : "border-white/5 bg-white/5 text-zinc-500"
                          )}>
                            {u.user_type}
                          </span>
                        </td>
                        <td className="px-8 py-5" onClick={(e) => e.stopPropagation()}>
                          <select 
                            value={u.tier}
                            onChange={(e) => handleUpdateUsersList(u.id, { tier: e.target.value })}
                            className="bg-black/60 border border-white/10 rounded-lg py-1.5 px-3 text-[10px] font-black text-neon-blue uppercase outline-none focus:border-neon-blue"
                          >
                            {availableTiers.map(t => (
                              <option key={t.id} value={t.slug}>{t.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-8 py-5" onClick={(e) => e.stopPropagation()}>
                          <select 
                            value={u.role}
                            onChange={(e) => handleUpdateUsersList(u.id, { role: e.target.value })}
                            className={cn(
                              "bg-black/60 border border-white/10 rounded-lg py-1.5 px-3 text-[10px] font-black uppercase outline-none focus:border-neon-blue",
                              u.role === 'SUPERADMIN' ? "text-neon-purple" : 
                              u.role === 'ADMIN' ? "text-amber-400" : "text-zinc-500"
                            )}
                          >
                            <option value="OWNER">{t('admin_role_owner')}</option>
                            <option value="ADMIN">{t('admin_role_admin')}</option>
                            <option value="SUPERADMIN">{t('admin_role_superadmin')}</option>
                          </select>
                        </td>
                        <td className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-zinc-600">
                          {new Date(u.created_at).toLocaleDateString('pt-PT')}
                        </td>
                        <td className="px-8 py-5 text-right flex justify-end gap-2">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setUserToDelete(u);
                            }}
                            className="p-2 hover:bg-red-500/10 rounded-lg transition-all text-zinc-600 hover:text-red-500"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'tiers' && <TierManager />}
          {activeTab === 'blog' && <BlogManager />}
          {activeTab === 'localization' && <TranslationManager />}

          {activeTab === 'metrics' && (
            <div className="space-y-12">
              <SystemMetrics />
              <div className="pt-12 border-t border-white/5">
                <div className="flex items-center gap-3 mb-8">
                  <Terminal className="text-neon-blue" size={24} />
                  <h3 className="text-2xl font-black italic uppercase tracking-tighter">{t('admin_title_logs')}</h3>
                </div>
                <AdminLogs />
              </div>
            </div>
          )}
          
          {activeTab === 'settings' && (
            <div className="py-20 text-center opacity-40">
              <Settings size={48} className="mx-auto mb-4 text-zinc-700" />
              <p className="heading-caps">{t('admin_settings_coming_soon')}</p>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {selectedUserId && <UserDetailsModal />}
          {userToDelete && <DeleteConfirmModal />}
        </AnimatePresence>
      </div>
    </MainLayout>
  );
}
