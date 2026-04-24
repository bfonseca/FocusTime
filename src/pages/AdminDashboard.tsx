import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, LayoutDashboard, Settings, LogOut, Shield, Database, Activity, UserPlus, Mail, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface AdminStats {
  users: number;
  groups: number;
  timers: number;
}

interface User {
  id: string;
  email: string;
  full_name: string;
  user_type: string;
  tier: string;
  role: string;
  created_at: string;
}

export function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = React.useState<'overview' | 'users' | 'logs' | 'tiers'>('overview');
  const [stats, setStats] = React.useState<AdminStats | null>(null);
  const [users, setUsers] = React.useState<User[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (user?.role !== 'SUPERADMIN') {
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

  const handleUpdateUser = async (userId: string, updates: Partial<User>) => {
    try {
      const token = localStorage.getItem('focustime_token');
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        setUsers(prev => prev.map(u => u.id === userId ? { ...u, ...updates } : u));
      }
    } catch (error) {
      console.error("Erro ao atualizar:", error);
    }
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
          <button 
            onClick={() => setActiveTab('logs')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'logs' ? 'bg-primary text-zinc-950 shadow-lg shadow-primary/20' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'}`}
          >
            <Database size={18} /> Logs Sistema
          </button>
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
            <h1 className="text-4xl font-black tracking-tight mb-2">
              {activeTab === 'overview' && 'RESUMO DO SISTEMA'}
              {activeTab === 'users' && 'GESTÃO DE UTILIZADORES'}
              {activeTab === 'logs' && 'LOGS DE ATIVIDADE'}
              {activeTab === 'tiers' && 'CONFIGURAÇÃO DE PLANOS'}
            </h1>
            <p className="text-zinc-500 text-sm font-mono uppercase tracking-widest">Controlo Total - FocusTime Platform</p>
          </div>

          <div className="flex items-center gap-4 bg-zinc-900/50 p-2 pr-6 rounded-2xl border border-zinc-800">
            <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center font-bold text-primary">
              {user?.full_name.charAt(0)}
            </div>
            <div>
              <p className="text-sm font-bold leading-none">{user?.full_name}</p>
              <span className="text-[10px] text-primary font-mono uppercase font-black">{user?.role}</span>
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
                      <tr key={u.id} className="hover:bg-zinc-800/30 transition-colors group">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center font-bold text-sm">
                              {u.full_name.charAt(0)}
                            </div>
                            <div>
                              <p className="text-sm font-bold">{u.full_name}</p>
                              <p className="text-xs text-zinc-500">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-800/50">
                            {u.user_type}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <select 
                            value={u.tier}
                            onChange={(e) => handleUpdateUser(u.id, { tier: e.target.value })}
                            className="bg-zinc-950 text-xs border border-zinc-700 rounded-lg p-1 font-bold text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                          >
                            <option value="GRATUITO">GRATUITO</option>
                            <option value="STANDARD">STANDARD</option>
                            <option value="PRO">PRO</option>
                          </select>
                        </td>
                        <td className="px-6 py-4">
                          <select 
                            value={u.role}
                            onChange={(e) => handleUpdateUser(u.id, { role: e.target.value })}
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

          {activeTab === 'logs' && (
            <motion.div 
              key="logs"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl font-mono text-xs"
            >
              <div className="flex items-center gap-2 mb-6 text-primary">
                <div className="w-2 h-2 rounded-full bg-primary animate-pulse"></div>
                <span className="font-bold uppercase">Streaming live system logs...</span>
              </div>
              <div className="space-y-2 text-zinc-400">
                <p><span className="text-zinc-600">[2026-04-24 08:35:12]</span> <span className="text-green-500">INFO:</span> SuperAdmin logged in from 172.18.0.1</p>
                <p><span className="text-zinc-600">[2026-04-24 08:32:04]</span> <span className="text-blue-500">DEBUG:</span> Socket connection established for group: HIIT_101</p>
                <p><span className="text-zinc-600">[2026-04-24 08:31:55]</span> <span className="text-yellow-500">WARN:</span> API Request throttled for user: user_992 (Free Tier)</p>
                <p><span className="text-zinc-600">[2026-04-24 08:30:12]</span> <span className="text-green-500">INFO:</span> New timer created: "Burpees" in group "Hardcore X"</p>
                <p className="border-l-2 border-primary pl-4 py-2 bg-primary/5 text-primary italic">Logs reais serão alimentados por endpoint específico futuramente...</p>
              </div>
            </motion.div>
          )}

          {activeTab === 'tiers' && (
            <motion.div 
              key="tiers"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-8"
            >
              {['INDIVIDUAL', 'COMPANY'].map(type => (
                <div key={type} className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl">
                  <h3 className="text-xl font-black mb-6 border-b border-zinc-800 pb-4">PLANO: {type}</h3>
                  <div className="space-y-6">
                    {['GRATUITO', 'STANDARD', 'PRO'].map(tier => (
                      <div key={tier} className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 relative group transition-all hover:border-primary/50">
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-sm font-black text-primary uppercase">{tier}</span>
                          <button className="text-[10px] font-bold text-zinc-500 hover:text-white uppercase transition-all">Editar Regras</button>
                        </div>
                        <div className="grid grid-cols-2 gap-y-2 text-xs font-mono text-zinc-400">
                          <div className="flex justify-between border-r border-zinc-800 pr-4"><span>Max Grupos:</span> <span className="text-white">5</span></div>
                          <div className="flex justify-between pl-4"><span>Max Participantes:</span> <span className="text-white">10</span></div>
                          <div className="flex justify-between border-r border-zinc-800 pr-4"><span>Timers p/ Grupo:</span> <span className="text-white">20</span></div>
                          <div className="flex justify-between pl-4"><span>Eliminação:</span> <span className="text-green-500">SIM</span></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
