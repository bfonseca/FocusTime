import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, LayoutDashboard, Settings, LogOut, Shield, Database, 
  Activity, UserPlus, Mail, Star, Terminal, ChevronLeft, 
  X, Briefcase, User as UserIcon, Clock, HardDrive, Edit3, Trash2,
  AlertCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { SystemMetrics } from '../components/SystemMetrics';
import { AdminLogs } from './AdminLogs';
import { TierManager } from '../components/TierManager';
import { cn } from '../lib/utils';

interface AdminStats {
  users: number;
  groups: number;
  timers: number;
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
  const [activeTab, setActiveTab] = React.useState<'overview' | 'users' | 'tiers' | 'metrics' | 'logs'>('overview');
  const [stats, setStats] = React.useState<AdminStats | null>(null);
  const [users, setUsers] = React.useState<User[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedUserId, setSelectedUserId] = React.useState<string | null>(null);
  const [userDetails, setUserDetails] = React.useState<any>(null);
  const [isUpdatingUser, setIsUpdatingUser] = React.useState(false);
  const [availableTiers, setAvailableTiers] = React.useState<any[]>([]);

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
        const [statsRes, usersRes] = await Promise.all([
          fetch('/api/admin/stats', {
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
      if (res.ok) {
        setUsers(prev => prev.map(u => u.id === userId ? { ...u, ...updates } : u));
        if (selectedUserId === userId) fetchUserDetails(userId);
      }
    } catch (error) {
      console.error("Erro ao atualizar:", error);
    }
  };

  const UserDetailsModal = () => {
    if (!userDetails) return null;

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
                  value={userDetails.tier}
                  onChange={(e) => handleUpdateUsersList(userDetails.id, { tier: e.target.value })}
                  className="w-full px-5 py-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none appearance-none"
                >
                  {availableTiers.map(t => (
                    <option key={t.id} value={t.slug}>{t.name} {!t.is_active && '(DESATIVADO)'}</option>
                  ))}
                  {/* Handle legacy/deleted tiers */}
                  {!availableTiers.find(t => t.slug === userDetails.tier) && (
                    <option value={userDetails.tier}>{userDetails.tier} (LEGACY - RECOMENDADO UPGRADE)</option>
                  )}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Tipo de Entidade</label>
                <select 
                  value={userDetails.user_type}
                  onChange={(e) => handleUpdateUsersList(userDetails.id, { userType: e.target.value })}
                  className="w-full px-5 py-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none appearance-none"
                >
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="COMPANY">Empresa / Business</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Privilégios Administrativos</label>
                <select 
                  value={userDetails.role}
                  onChange={(e) => handleUpdateUsersList(userDetails.id, { role: e.target.value })}
                  className="w-full px-5 py-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-xs focus:ring-2 focus:ring-white/10 outline-none appearance-none"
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
                  Se selecionar um tier desativado, o utilizador manterá o acesso até ser migrado para um tier ativo.
                </p>
              </div>
            </div>
          </div>

          <div className="p-8 bg-zinc-900/30 border-t border-zinc-900 flex justify-end">
            <button 
              onClick={() => setSelectedUserId(null)}
              className="px-8 py-4 bg-white text-black rounded-2xl font-black uppercase text-xs tracking-widest hover:scale-105 transition-all"
            >
              Concluído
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
      <aside className="fixed left-0 top-0 bottom-0 w-64 bg-zinc-900 border-r border-zinc-800 p-6 flex flex-col z-50">
        <div className="flex items-center gap-3 mb-10 px-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-zinc-950">
            <Shield size={20} />
          </div>
          <span className="font-bold text-xl tracking-tighter uppercase">AdminPanel</span>
        </div>

        <nav className="flex-1 space-y-1">
          <button 
            onClick={() => setActiveTab('overview')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'overview' ? 'bg-primary text-zinc-950 shadow-lg shadow-primary/20' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'}`}
          >
            <Activity size={18} /> Resumo
          </button>
          <button 
            onClick={() => setActiveTab('users')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'users' ? 'bg-primary text-zinc-950 shadow-lg shadow-primary/20' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'}`}
          >
            <Users size={18} /> Utilizadores
          </button>
          <button 
            onClick={() => setActiveTab('tiers')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'tiers' ? 'bg-primary text-zinc-950 shadow-lg shadow-primary/20' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'}`}
          >
            <Star size={18} /> Planos/Tiers
          </button>
          
          <div className="pt-4 mt-4 border-t border-zinc-800/50 space-y-1">
            <p className="text-[10px] font-black text-zinc-600 uppercase tracking-widest px-4 mb-2">Monitorização</p>
            <button 
              onClick={() => setActiveTab('metrics')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'metrics' ? 'bg-primary text-zinc-950 shadow-lg shadow-primary/20' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'}`}
            >
              <Activity size={18} /> Saúde do Sistema
            </button>
            <button 
              onClick={() => setActiveTab('logs')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'logs' ? 'bg-primary text-zinc-950 shadow-lg shadow-primary/20' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'}`}
            >
              <Terminal size={18} /> Logs Express
            </button>
          </div>
        </nav>

        <div className="mt-auto space-y-2">
          <button 
            onClick={() => navigate('/dashboard')}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-all border border-zinc-800"
          >
            <LayoutDashboard size={18} /> Dashboard App
          </button>
          <button 
            onClick={logout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 transition-all"
          >
            <LogOut size={18} /> Encerrar Sessão
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-10 max-w-[1400px]">
        <header className="mb-10 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-black tracking-tight mb-2 uppercase">
              {activeTab === 'overview' && 'RESUMO DO SISTEMA'}
              {activeTab === 'users' && 'GESTÃO DE UTILIZADORES'}
              {activeTab === 'tiers' && 'CONFIGURAÇÃO DE PLANOS'}
              {activeTab === 'metrics' && 'SAÚDE DO SISTEMA'}
              {activeTab === 'logs' && 'REGISTOS DA PLATAFORMA'}
            </h1>
            <p className="text-zinc-500 text-sm font-mono uppercase tracking-widest">Controlo Total - FocusTime Platform</p>
          </div>

          <div 
            onClick={() => navigate('/profile')}
            className="flex items-center gap-4 bg-zinc-900/50 p-2 pr-6 rounded-2xl border border-zinc-800 cursor-pointer hover:bg-zinc-800/80 transition-all overflow-hidden"
          >
            {user?.profile_meta?.avatarUrl ? (
              <img src={user.profile_meta.avatarUrl} alt="" className="w-10 h-10 rounded-xl object-cover ring-1 ring-white/10" />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center font-bold text-primary">
                {(user as any)?.fullName?.[0] || '?'}
              </div>
            )}
            <div>
              <p className="text-sm font-bold leading-none">{(user as any)?.fullName || 'Admin'}</p>
              <span className="text-[10px] text-primary font-mono uppercase font-black">{user?.role || '...'}</span>
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div 
              key="overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-6"
            >
              <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl relative overflow-hidden group">
                <Users size={64} className="absolute -right-4 -bottom-4 text-primary/5 transition-transform group-hover:scale-110" />
                <h3 className="text-zinc-500 text-sm font-bold uppercase mb-2">Total de Utilizadores</h3>
                <p className="text-6xl font-black tabular-nums">{stats?.users || 0}</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl relative overflow-hidden group">
                <LayoutDashboard size={64} className="absolute -right-4 -bottom-4 text-primary/5 transition-transform group-hover:scale-110" />
                <h3 className="text-zinc-500 text-sm font-bold uppercase mb-2">Grupos Ativos</h3>
                <p className="text-6xl font-black tabular-nums">{stats?.groups || 0}</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl relative overflow-hidden group">
                <Activity size={64} className="absolute -right-4 -bottom-4 text-primary/5 transition-transform group-hover:scale-110" />
                <h3 className="text-zinc-500 text-sm font-bold uppercase mb-2">Timers Criados</h3>
                <p className="text-6xl font-black tabular-nums">{stats?.timers || 0}</p>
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
              <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
                <h3 className="font-bold text-lg">Base de Dados de Utilizadores</h3>
                <div className="flex gap-2">
                  <span className="bg-zinc-800 px-3 py-1 rounded-full text-xs font-mono text-zinc-400">FILTROS: TODOS</span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-zinc-950/50 text-[10px] uppercase tracking-widest text-zinc-500 font-bold">
                    <tr>
                      <th className="px-6 py-4">Utilizador</th>
                      <th className="px-6 py-4">Tipo</th>
                      <th className="px-6 py-4">Plano</th>
                      <th className="px-6 py-4">Status / Role</th>
                      <th className="px-6 py-4">Registado em</th>
                      <th className="px-6 py-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {users.map(u => (
                      <tr key={u.id} className="hover:bg-zinc-800/30 transition-colors group cursor-pointer" onClick={() => setSelectedUserId(u.id)}>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            {u.profile_meta?.avatarUrl ? (
                              <img src={u.profile_meta.avatarUrl} className="w-9 h-9 rounded-xl object-cover" alt="" />
                            ) : (
                              <div className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center font-bold text-sm">
                                {u.fullName?.[0] || '?'}
                              </div>
                            )}
                            <div>
                              <p className="text-sm font-bold">{u.fullName || 'Utilizador'}</p>
                              <p className="text-xs text-zinc-500">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-800/50">
                            {u.user_type}
                          </span>
                        </td>
                        <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                          <select 
                            value={u.tier}
                            onChange={(e) => handleUpdateUsersList(u.id, { tier: e.target.value })}
                            className="bg-zinc-950 text-xs border border-zinc-700 rounded-lg p-1 font-bold text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                          >
                            <option value="GRATUITO">GRATUITO</option>
                            <option value="STANDARD">STANDARD</option>
                            <option value="PRO">PRO</option>
                            {availableTiers.map(t => (
                              <option key={t.id} value={t.slug}>{t.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                          <select 
                            value={u.role}
                            onChange={(e) => handleUpdateUsersList(u.id, { role: e.target.value })}
                            className="bg-zinc-950 text-[10px] border border-zinc-700 rounded-lg p-1 font-black uppercase text-zinc-300 focus:outline-none"
                          >
                            <option value="OWNER">OWNER</option>
                            <option value="ADMIN">ADMIN</option>
                            <option value="SUPERADMIN">SUPERADMIN</option>
                          </select>
                        </td>
                        <td className="px-6 py-4 text-xs font-mono text-zinc-500">
                          {new Date(u.created_at).toLocaleDateString('pt-PT')}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button className="text-zinc-500 hover:text-white transition-all">
                            <Settings size={16} />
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

          {activeTab === 'metrics' && <SystemMetrics />}
          {activeTab === 'logs' && <AdminLogs />}
        </AnimatePresence>

        <AnimatePresence>
          {selectedUserId && <UserDetailsModal />}
        </AnimatePresence>
      </main>
    </div>
  );
}
