import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, LayoutDashboard, Settings, Shield, Database, 
  Activity, UserPlus, Mail, Star, Terminal, ChevronLeft, 
  X, Briefcase, User as UserIcon, Clock, HardDrive, Edit3, Trash2,
  AlertCircle, Check, Loader2, Search, ChevronRight, Languages
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { SystemMetrics } from '../components/SystemMetrics';
import { AdminLogs } from './AdminLogs';
import { TierManager } from '../components/TierManager';
import { TranslationManager } from '../components/TranslationManager';
import { UserNav } from '../components/UserNav';
import { cn } from '../lib/utils';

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
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = React.useState<'overview' | 'users' | 'tiers' | 'metrics' | 'logs' | 'localization'>('overview');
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
    return users.filter(u => {
      const matchesSearch = u.email.toLowerCase().includes(userSearch.toLowerCase()) || 
                           (u.fullName || '').toLowerCase().includes(userSearch.toLowerCase());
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
        throw new Error(data.error || 'Erro ao atualizar dados do utilizador');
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
      alert(`Erro: ${error.message}`);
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
                <h3 className="font-black text-white uppercase tracking-widest text-lg italic">{userDetails.profile?.fullName || 'Utilizador'}</h3>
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
                  <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Capacidade</span>
                </div>
                <p className="text-3xl font-black text-white tabular-nums">
                  {userDetails.stats?.timers_count} / {userDetails.stats?.timer_limit}
                </p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase mt-1">Timers em uso</p>
              </div>
              <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-3xl">
                <div className="flex justify-between items-start mb-4">
                  <div className="p-3 bg-zinc-800 rounded-xl">
                    <Briefcase className="text-blue-500" size={20} />
                  </div>
                  <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Tipo Conta</span>
                </div>
                <p className="text-3xl font-black text-white uppercase italic">{userDetails.user_type}</p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase mt-1">Nível de Acesso</p>
              </div>
            </div>

            {/* Form Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Plano (Tier)</label>
                <select 
                  value={localTier}
                  onChange={(e) => setLocalTier(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none appearance-none"
                >
                  {availableTiers.map(t => (
                    <option key={t.id} value={t.slug}>{t.name} {!t.is_active && '(DESATIVADO)'}</option>
                  ))}
                  {!availableTiers.find(t => t.slug === localTier) && (
                    <option value={localTier}>{localTier} (LEGACY - RECOMENDADO UPGRADE)</option>
                  )}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Tipo de Entidade</label>
                <select 
                  value={localUserType}
                  onChange={(e) => setLocalUserType(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none appearance-none"
                >
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="COMPANY">Empresa / Business</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Privilégios Administrativos</label>
                <select 
                  value={localRole}
                  onChange={(e) => setLocalRole(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none appearance-none"
                >
                  <option value="OWNER">Owner (Padrão)</option>
                  <option value="ADMIN">Admin</option>
                  <option value="SUPERADMIN">Super Admin</option>
                </select>
              </div>
            </div>

            <div className="p-6 bg-amber-500/10 border border-amber-500/20 rounded-[32px] flex gap-4">
              <AlertCircle className="text-amber-500 shrink-0" size={20} />
              <div>
                <p className="text-xs font-bold text-amber-500 uppercase tracking-widest mb-1">Nota de Segurança</p>
                <p className="text-[10px] text-amber-500/80 leading-relaxed italic">
                  Alterar o tier ou privilégios de um utilizador afeta instantaneamente as suas capacidades operacionais e limites de timers. 
                  As alterações só serão aplicadas ao clicar em "Concluído".
                </p>
              </div>
            </div>
          </div>

          <div className="p-8 bg-zinc-900/30 border-t border-zinc-900 flex justify-end">
            <button 
              onClick={handleSave}
              disabled={isSavingLocal}
              className="px-8 py-4 bg-white text-black rounded-2xl font-black uppercase text-xs tracking-widest hover:scale-105 transition-all flex items-center gap-2"
            >
              {isSavingLocal ? <Loader2 className="animate-spin" size={16} /> : <Check size={16} />}
              Concluído
            </button>
          </div>
        </motion.div>
      </div>
    );
  };

  const DeleteConfirmationModal = () => {
    if (!userToDelete) return null;

    const onConfirm = async () => {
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
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-[40px] overflow-hidden flex flex-col"
        >
          <div className="p-10 text-center">
            <div className="w-24 h-24 mx-auto mb-6 relative">
              {userToDelete.profile_meta?.avatarUrl ? (
                <img 
                  src={userToDelete.profile_meta.avatarUrl} 
                  className="w-full h-full rounded-[32px] object-cover ring-4 ring-red-500/20" 
                  alt="" 
                />
              ) : (
                <div className="w-full h-full rounded-[32px] bg-zinc-900 flex items-center justify-center text-3xl font-black text-primary ring-4 ring-red-500/20">
                  {userToDelete.fullName?.[0] || '?'}
                </div>
              )}
              <div className="absolute -bottom-2 -right-2 bg-red-500 p-2 rounded-xl shadow-lg border-4 border-zinc-950">
                <Trash2 size={16} className="text-white" />
              </div>
            </div>

            <h3 className="text-xl font-black text-white uppercase italic tracking-widest mb-2">Eliminar Utilizador?</h3>
            <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest leading-relaxed px-4">
              Estás prestes a eliminar <span className="text-white">{userToDelete.fullName || userToDelete.email}</span> permanentemente.
            </p>
            
            <div className="mt-8 p-4 bg-red-500/5 border border-red-500/10 rounded-2xl">
              <p className="text-[10px] text-red-400 font-bold uppercase tracking-widest text-center italic">
                Esta ação é irreversível e removerá todos os timers e dados associados.
              </p>
            </div>
          </div>

          <div className="p-8 bg-zinc-900/30 border-t border-zinc-800 flex gap-4">
            <button 
              onClick={() => setUserToDelete(null)}
              className="flex-1 px-6 py-4 bg-zinc-900 text-zinc-500 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:text-white transition-all"
            >
              Cancelar
            </button>
            <button 
              onClick={onConfirm}
              disabled={isDeleting}
              className="flex-1 px-6 py-4 bg-red-500 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-red-600 hover:scale-105 transition-all flex items-center justify-center gap-2"
            >
              {isDeleting ? <Loader2 className="animate-spin" size={14} /> : <Trash2 size={14} />}
              Confirmar
            </button>
          </div>
        </motion.div>
      </div>
    );
  };

  if (loading) return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-white font-sans selection:bg-primary/30">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 bg-zinc-950 border-r border-zinc-900 flex flex-col z-[105]">
        <div className="p-12">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white rounded-2xl flex items-center justify-center font-black text-2xl italic tracking-tighter">F</div>
            <h1 className="font-black text-xl italic tracking-tighter leading-none">Focus<br/><span className="text-zinc-500">Time</span></h1>
          </div>
        </div>

        <nav className="flex-1 px-6 space-y-4">
          {[
            { id: 'overview', label: 'Resumo', icon: Activity },
            { id: 'users', label: 'Utilizadores', icon: Users },
            { id: 'tiers', label: 'Planos & Tiers', icon: Star },
            { id: 'localization', label: 'Traduções', icon: Languages },
            { id: 'metrics', label: 'Métricas', icon: Database },
            { id: 'logs', label: 'Logs Sistema', icon: Terminal },
            { id: 'settings', label: 'Definições', icon: Settings },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "w-full flex items-center gap-4 px-6 py-4 rounded-2xl transition-all group",
                activeTab === tab.id 
                  ? "bg-zinc-900 text-white shadow-xl shadow-black/20" 
                  : "text-zinc-500 hover:text-white hover:bg-zinc-900/50"
              )}
            >
              <tab.icon size={18} className={cn("transition-colors", activeTab === tab.id ? "text-primary" : "group-hover:text-white")} />
              <span className="text-xs font-black uppercase tracking-widest">{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-8">
          <div className="p-6 bg-zinc-900/50 rounded-[32px] border border-zinc-800">
            <p className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] mb-4 text-center">Modo Admin</p>
            <div className="flex justify-center">
              <Shield className="text-primary animate-pulse" size={32} />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-12 min-h-screen pt-36">
        <header className="fixed top-0 right-0 left-64 h-28 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900 z-[100] px-12 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-xl font-black uppercase tracking-widest italic text-white leading-none">
                {activeTab === 'overview' && 'Controlo Central'}
                {activeTab === 'users' && 'Gestão Utilizadores'}
                {activeTab === 'tiers' && 'Infraestrutura Planos'}
                {activeTab === 'localization' && 'Gestão de Línguas'}
                {activeTab === 'metrics' && 'Saúde Sistema'}
                {activeTab === 'logs' && 'Logs Plataforma'}
                {activeTab === 'settings' && 'Definições Globais'}
              </h1>
              <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded-md text-[8px] font-black text-primary uppercase">v2.4</span>
            </div>
            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-[0.2em]">Sessão Administrativa Segura</p>
          </div>

          <UserNav />
        </header>

        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div 
              key="overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
            >
              <button 
                onClick={() => setActiveTab('users')}
                className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl relative overflow-hidden group text-left hover:scale-[1.02] transition-all"
              >
                <Users size={64} className="absolute -right-4 -bottom-4 text-primary/5 transition-transform group-hover:scale-110" />
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-zinc-500 text-sm font-bold uppercase">Total Utilizadores</h3>
                  {stats?.new?.users ? (
                    <span className="bg-primary/10 text-primary text-[8px] font-black px-2 py-0.5 rounded-full border border-primary/20">
                      +{stats.new.users} NOVOS
                    </span>
                  ) : null}
                </div>
                <p className="text-6xl font-black tabular-nums">{stats?.users || 0}</p>
                {stats?.new?.usersItems && stats.new.usersItems.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-zinc-800/50">
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2">Recentes:</p>
                    <div className="flex flex-wrap gap-1">
                      {stats.new.usersItems.map((name, i) => (
                        <span key={i} className="text-[9px] font-bold text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-700">{name}</span>
                      ))}
                    </div>
                  </div>
                )}
              </button>

              <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl relative overflow-hidden group">
                <LayoutDashboard size={64} className="absolute -right-4 -bottom-4 text-primary/5 transition-transform group-hover:scale-110" />
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-zinc-500 text-sm font-bold uppercase">Grupos Ativos</h3>
                  {stats?.new?.groups ? (
                    <span className="bg-blue-500/10 text-blue-500 text-[8px] font-black px-2 py-0.5 rounded-full border border-blue-500/20">
                      +{stats.new.groups} NOVOS
                    </span>
                  ) : null}
                </div>
                <p className="text-6xl font-black tabular-nums">{stats?.groups || 0}</p>
                {stats?.new?.groupsItems && stats.new.groupsItems.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-zinc-800/50">
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2">Recentes:</p>
                    <div className="flex flex-wrap gap-1">
                      {stats.new.groupsItems.map((name, i) => (
                        <span key={i} className="text-[9px] font-bold text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-700">{name}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl relative overflow-hidden group">
                <Shield size={64} className="absolute -right-4 -bottom-4 text-primary/5 transition-transform group-hover:scale-110" />
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-zinc-500 text-sm font-bold uppercase">Missões</h3>
                  {stats?.new?.missions ? (
                    <span className="bg-purple-500/10 text-purple-500 text-[8px] font-black px-2 py-0.5 rounded-full border border-purple-500/20">
                      +{stats.new.missions} NOVAS
                    </span>
                  ) : null}
                </div>
                <p className="text-6xl font-black tabular-nums">{stats?.missions || 0}</p>
                {stats?.new?.missionsItems && stats.new.missionsItems.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-zinc-800/50">
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2">Recentes:</p>
                    <div className="flex flex-wrap gap-1">
                      {stats.new.missionsItems.map((name, i) => (
                        <span key={i} className="text-[9px] font-bold text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-700">{name}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl relative overflow-hidden group">
                <Activity size={64} className="absolute -right-4 -bottom-4 text-primary/5 transition-transform group-hover:scale-110" />
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-zinc-500 text-sm font-bold uppercase">Timers Criados</h3>
                  {stats?.new?.timers ? (
                    <span className="bg-emerald-500/10 text-emerald-500 text-[8px] font-black px-2 py-0.5 rounded-full border border-emerald-500/20">
                      +{stats.new.timers} NOVOS
                    </span>
                  ) : null}
                </div>
                <p className="text-6xl font-black tabular-nums">{stats?.timers || 0}</p>
                {stats?.new?.timersItems && stats.new.timersItems.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-zinc-800/50">
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2">Recentes:</p>
                    <div className="flex flex-wrap gap-1">
                      {stats.new.timersItems.map((name, i) => (
                        <span key={i} className="text-[9px] font-bold text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-700">{name}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'users' && (
            <motion.div 
              key="users"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden"
            >
              <div className="p-8 border-b border-zinc-800 bg-zinc-900/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                  <h3 className="font-black text-white uppercase tracking-widest text-lg italic">Base de Dados de Utilizadores</h3>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-1">Gestão de acessos e privilégios da plataforma</p>
                </div>
                
                <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
                   <div className="relative flex-1 md:w-64">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                    <input 
                      type="text"
                      placeholder="Pesquisar utilizador..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-zinc-950 border border-zinc-800 rounded-xl text-xs focus:ring-2 focus:ring-white/10 outline-none"
                    />
                  </div>

                  <select 
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-[10px] font-black uppercase text-zinc-400 outline-none hover:border-zinc-700 transition-colors"
                  >
                    <option value="ALL">Todos os Tipos</option>
                    <option value="INDIVIDUAL">Individual</option>
                    <option value="COMPANY">Empresa</option>
                  </select>

                  <select 
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-[10px] font-black uppercase text-zinc-400 outline-none hover:border-zinc-700 transition-colors"
                  >
                    <option value="ALL">Todos os Planos</option>
                    {availableTiers.map(t => (
                      <option key={t.id} value={t.slug}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-zinc-950/50 text-[10px] uppercase tracking-widest text-zinc-500 font-bold border-b border-zinc-800">
                    <tr>
                      <th className="px-8 py-5">Utilizador</th>
                      <th className="px-8 py-5">Tipo</th>
                      <th className="px-8 py-5">Plano</th>
                      <th className="px-8 py-5">Status / Role</th>
                      <th className="px-8 py-5">Adesão</th>
                      <th className="px-8 py-5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-8 py-12 text-center text-zinc-500">
                          <AlertCircle size={32} className="mx-auto mb-4 opacity-20" />
                          <p className="text-xs font-bold uppercase tracking-widest">Nenhum utilizador encontrado com estes critérios</p>
                        </td>
                      </tr>
                    ) : filteredUsers.map(u => (
                      <tr key={u.id} className="hover:bg-zinc-800/30 transition-colors group cursor-pointer" onClick={() => setSelectedUserId(u.id)}>
                        <td className="px-8 py-5">
                          <div className="flex items-center gap-4">
                            {u.profile_meta?.avatarUrl ? (
                              <img src={u.profile_meta.avatarUrl} className="w-10 h-10 rounded-[14px] object-cover ring-1 ring-white/5" alt="" />
                            ) : (
                              <div className="w-10 h-10 rounded-[14px] bg-zinc-800 flex items-center justify-center font-black text-sm text-primary ring-1 ring-white/5">
                                {u.fullName?.[0] || '?'}
                              </div>
                            )}
                            <div>
                              <p className="text-sm font-black text-white italic">{u.fullName || 'Utilizador'}</p>
                              <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-tighter">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-8 py-5">
                          <span className={cn(
                            "text-[10px] font-black px-2 py-0.5 rounded-md border uppercase tracking-widest",
                            u.user_type === 'COMPANY' ? "border-blue-500/20 bg-blue-500/10 text-blue-500" : "border-zinc-700 bg-zinc-800/50 text-zinc-400"
                          )}>
                            {u.user_type}
                          </span>
                        </td>
                        <td className="px-8 py-5" onClick={(e) => e.stopPropagation()}>
                          <select 
                            value={u.tier}
                            onChange={(e) => handleUpdateUsersList(u.id, { tier: e.target.value })}
                            className="bg-zinc-950 text-[10px] font-black uppercase tracking-widest border border-zinc-700 rounded-lg p-2 text-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                          >
                            {availableTiers.map(t => (
                              <option key={t.id} value={t.slug}>{t.name}</option>
                            ))}
                            {!availableTiers.find(t => t.slug === u.tier) && (
                              <option value={u.tier}>{u.tier} (LEGACY)</option>
                            )}
                          </select>
                        </td>
                        <td className="px-8 py-5" onClick={(e) => e.stopPropagation()}>
                          <select 
                            value={u.role}
                            onChange={(e) => handleUpdateUsersList(u.id, { role: e.target.value })}
                            className={cn(
                              "bg-zinc-950 text-[10px] border rounded-lg p-2 font-black uppercase focus:outline-none",
                              u.role === 'SUPERADMIN' ? "border-purple-500/30 text-purple-400" : 
                              u.role === 'ADMIN' ? "border-amber-500/30 text-amber-400" : "border-zinc-700 text-zinc-400"
                            )}
                          >
                            <option value="OWNER">OWNER</option>
                            <option value="ADMIN">ADMIN</option>
                            <option value="SUPERADMIN">SUPERADMIN</option>
                          </select>
                        </td>
                        <td className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-zinc-500">
                          {new Date(u.created_at).toLocaleDateString('pt-PT')}
                        </td>
                        <td className="px-8 py-5 text-right space-x-2">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setUserToDelete(u);
                            }}
                            className="p-2 hover:bg-red-500/10 rounded-lg transition-all text-zinc-500 hover:text-red-500"
                          >
                            <Trash2 size={18} />
                          </button>
                          <button className="p-2 hover:bg-white/5 rounded-lg transition-all text-zinc-500 hover:text-white group-hover:translate-x-1">
                            <ChevronRight size={18} />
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
          {activeTab === 'localization' && <TranslationManager />}

          {activeTab === 'metrics' && <SystemMetrics />}
          {activeTab === 'logs' && <AdminLogs />}
        </AnimatePresence>

        <AnimatePresence>
          {selectedUserId && <UserDetailsModal />}
        </AnimatePresence>

        <AnimatePresence>
          {userToDelete && <DeleteConfirmationModal />}
        </AnimatePresence>
      </main>
    </div>
  );
}
