
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LogIn, UserPlus, Timer, ArrowRight, Chrome, Globe, PlayCircle, Users, Layers, Play,
  FileEdit, LayoutDashboard, Target, Zap, Shield, Cpu, Activity, Bell, Search
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useI18n, Language } from '../lib/i18n';
import { EditableText } from '../components/EditableText';
import { UserNav } from '../components/UserNav';
import { SEOHelmet } from '../components/SEOHelmet';
import { cn } from '../lib/utils';

export function Login() {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [userType, setUserType] = useState<'INDIVIDUAL' | 'COMPANY'>('INDIVIDUAL');
  const [error, setError] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  
  const { login, token, user } = useAuth();
  const navigate = useNavigate();
  const { t, language, setLanguage } = useI18n();

  const handleGoogleLogin = async () => {
    try {
      const response = await fetch('/api/auth/google/url');
      if (!response.ok) throw new Error('Não foi possível obter URL de autenticação');
      const { url } = await response.json();
      window.open(url, 'google_oauth_popup', 'width=600,height=700');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const simulateBiometric = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsScanning(true);
    
    // Simulate scan duration
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    setIsScanning(false);
    setIsVerified(true);
    
    // Final flash and login
    await new Promise(resolve => setTimeout(resolve, 500));
    handleSubmit(e);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
    const body = isLogin ? { email, password } : { email, password, fullName, userType };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Erro ao processar');
      }
      
      const data = await res.json();
      if (isLogin) {
        login(data.token, data.user);
        if (data.user.role === 'SUPERADMIN' || data.user.role === 'ADMIN') {
          navigate('/admin-panel');
        } else {
          navigate('/dashboard');
        }
      } else {
        setIsLogin(true);
        setIsVerified(false);
      }
    } catch (err: any) {
      setError(err.message);
      setIsVerified(false);
    }
  };

  return (
    <div className="min-h-screen bg-abyss text-white font-sans overflow-x-hidden selection:bg-neon-blue selection:text-white">
      <SEOHelmet 
        titleKey="seo_login_title" 
        descriptionKey="seo_login_desc" 
        defaultTitle="iLeve - High Performance Ecosystem"
      />

      {/* Navigation Header */}
      <header className="fixed top-0 left-0 right-0 h-20 bg-abyss/80 backdrop-blur-xl border-b border-white/5 z-[100] px-6 lg:px-12 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-neon-flow rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(147,51,234,0.3)]">
             <Target size={20} className="text-white" />
          </div>
          <h1 className="font-black text-2xl tracking-tighter italic uppercase">iLeve</h1>
        </div>

        <nav className="hidden lg:flex items-center gap-8">
           {['Nerve Center', 'Mission Control', 'The Lab', 'Blog'].map(item => (
             <button key={item} className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 hover:text-white transition-colors">
               {item}
             </button>
           ))}
        </nav>

        <div className="flex items-center gap-4">
           {user ? (
             <button onClick={() => navigate('/dashboard')} className="btn-control">Dashboard</button>
           ) : (
             <button onClick={() => setShowAuthModal(true)} className="btn-control flex items-center gap-2">
               <LogIn size={16} /> Log In
             </button>
           )}
           <button className="p-3 bg-zinc-900 rounded-xl border border-white/10 hover:bg-zinc-800 transition-colors">
             <Globe size={18} />
           </button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative pt-40 pb-20 px-6 lg:px-12">
        {/* Abstract Background Effects */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[800px] bg-gradient-to-b from-neon-purple/10 to-transparent opacity-50 pointer-events-none" />
        <div className="absolute top-[20%] left-0 w-96 h-96 bg-neon-blue/5 blur-[120px] rounded-full pointer-events-none" />
        
        <div className="max-w-7xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <span className="inline-block px-4 py-1.5 bg-white/5 border border-white/10 rounded-full text-[10px] font-black uppercase tracking-[0.3em] text-neon-blue mb-8">
              Protocol Focus V4.0 Initiated
            </span>
            <h1 className="heading-hero mb-8">
              <span className="block text-white">DOMINE O SEU TEMPO.</span>
              <span className="block text-neon-flow">REGENERE O SEU FOCO.</span>
            </h1>
            <p className="max-w-2xl mx-auto text-zinc-400 text-lg lg:text-xl font-medium leading-relaxed mb-12">
              A primeira plataforma de produtividade coletiva com regência sensorial e sincronização industrial de fluxo.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
               <button className="btn-mission min-w-[240px] text-lg uppercase h-16 shadow-[0_0_30px_rgba(147,51,234,0.4)]" onClick={() => setShowAuthModal(true)}>
                 <Target size={24} /> New Mission
               </button>
               <button className="btn-control h-16 px-10 text-lg uppercase" onClick={() => navigate('/demo')}>
                 <PlayCircle size={24} className="text-neon-blue" /> Experimentar Demo
               </button>
            </div>
          </motion.div>

          {/* Floating UI Mockups */}
          <div className="mt-24 relative max-w-5xl mx-auto">
             <div className="glass-card p-4 rounded-[32px] border border-white/10 shadow-2xl relative z-10">
                <div className="aspect-[16/9] bg-abyss rounded-[24px] overflow-hidden relative border border-white/5">
                   <img src="https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&q=80&w=2070" className="w-full h-full object-cover opacity-60" alt="Interface" />
                   <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-20 h-20 bg-neon-flow rounded-full flex items-center justify-center animate-pulse cursor-pointer">
                         <Play size={32} fill="white" />
                      </div>
                   </div>
                </div>
             </div>
             
             {/* Decorative Elements */}
             <div className="absolute -top-12 -left-12 w-64 h-64 glass-card p-6 rotate-[-12deg] hidden lg:block">
                <div className="flex items-center gap-3 mb-6">
                   <div className="node-online" />
                   <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Node_LX_01</span>
                </div>
                <div className="text-3xl font-black italic">98.2%</div>
                <div className="text-[8px] font-black uppercase tracking-widest text-zinc-500 mt-1">Sync Success Rate</div>
             </div>

             <div className="absolute -bottom-12 -right-12 w-72 h-48 glass-card p-6 rotate-[8deg] hidden lg:block">
                <div className="flex items-center justify-between mb-4">
                   <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Binaural Feed</span>
                   <div className="flex gap-1 h-3 items-end">
                      {[1,2,3,4,5].map(i => <div key={i} className="w-1 bg-neon-purple" style={{ height: `${Math.random()*100}%` }} />)}
                   </div>
                </div>
                <div className="font-mono text-xs opacity-60">
                   [432Hz] Deep Space Alpha<br/>
                   Intensity: 85%<br/>
                   Sync: Universal
                </div>
             </div>
          </div>
        </div>
      </main>

      {/* Nerve Center Section */}
      <section className="py-32 px-6 lg:px-12 border-t border-white/5 bg-zinc-950/30">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-20 items-center">
           <div>
             <span className="text-neon-emerald font-black uppercase tracking-[0.3em] text-[10px] mb-4 block">System Monitoring</span>
             <h2 className="heading-premium text-5xl lg:text-7xl mb-8 uppercase">Nerve<br/>Center</h2>
             <p className="text-zinc-400 text-lg leading-relaxed mb-10">
               Monitorização de recursos em tempo real e KPIs de negócio integrados num único centro de comando tático.
             </p>
             <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                   <div className="text-zinc-500 text-[10px] font-black uppercase tracking-widest mb-1">Online Participants</div>
                   <div className="text-2xl font-black italic">1,248</div>
                </div>
                <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                   <div className="text-zinc-500 text-[10px] font-black uppercase tracking-widest mb-1">Global Focus Time</div>
                   <div className="text-2xl font-black italic">42,8k <span className="text-sm">h</span></div>
                </div>
             </div>
           </div>
           <div className="glass-card !p-0 overflow-hidden border border-white/10 shadow-2xl">
              <div className="bg-zinc-900/50 p-4 border-b border-white/5 flex items-center justify-between">
                 <div className="flex items-center gap-2">
                    <Cpu size={14} className="text-neon-blue" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Nerve_Stream://Global</span>
                 </div>
                 <div className="flex gap-2">
                    <div className="w-2 h-2 rounded-full bg-red-500" />
                    <div className="w-2 h-2 rounded-full bg-amber-500" />
                    <div className="w-2 h-2 rounded-full bg-neon-emerald" />
                 </div>
              </div>
              <div className="p-6 h-80 terminal-stream overflow-y-auto font-mono text-[10px] text-zinc-400 space-y-1">
                 <div>[14:20:05.12] &gt; INIT_SYNC_PROTOCOL_V4</div>
                 <div className="text-neon-emerald">[14:20:05.45] &gt; CONNECTION_ESTABLISHED_LX_NODE_01</div>
                 <div>[14:20:06.01] &gt; LOADING_BINAURAL_HAPTICS: DEEP_FOCUS</div>
                 <div className="text-neon-blue">[14:20:06.22] &gt; FOCUS_SCORE_OPTIMIZER_ACTIVE</div>
                 <div>[14:20:07.15] &gt; BROADCAST_READY: PARTICIPANTS_SYNCED</div>
                 <div>[14:20:07.88] &gt; MONITORING_START: CORE_METRICS</div>
                 <div className="opacity-30">[14:20:08.05] &gt; PING: 24MS</div>
                 <div className="opacity-30">[14:20:08.55] &gt; PING: 21MS</div>
                 <div className="opacity-30">[14:20:09.11] &gt; PING: 22MS</div>
                 <div className="text-neon-purple">[14:20:10.01] &gt; EVENT: NEW_MISSION_STARTED: "Design Optimization"</div>
              </div>
           </div>
        </div>
      </section>

      {/* Auth Modal Overlay */}
      <AnimatePresence>
        {showAuthModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-6"
          >
            <div className="absolute inset-0 bg-abyss/80 backdrop-blur-2xl" onClick={() => setShowAuthModal(false)} />
            
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              className="glass-card w-full max-w-lg relative border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)]"
            >
              <button 
                onClick={() => setShowAuthModal(false)}
                className="absolute top-6 right-6 text-zinc-500 hover:text-white"
              >
                <LogIn size={24} className="rotate-180" />
              </button>

              <div className="mb-10">
                <h2 className="heading-premium text-3xl mb-2 italic">
                  {isLogin ? "System Access" : "Network Entry"}
                </h2>
                <div className="text-[10px] font-black uppercase tracking-[0.2em] text-neon-blue">
                   {isLogin ? "Verified Identity Required" : "Create Central Profile"}
                </div>
              </div>

              {error && (
                <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 text-red-500 rounded-xl text-xs font-black uppercase tracking-widest text-center">
                  {error}
                </div>
              )}

              <form onSubmit={simulateBiometric} className="space-y-6">
                {!isLogin && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 px-1">Codename</label>
                    <input 
                      type="text" 
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-4 text-white placeholder:text-zinc-600 focus:border-neon-blue outline-none transition-all"
                      placeholder="FULL NAME"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 px-1">Network Identity</label>
                  <input 
                    type="email" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-4 text-white placeholder:text-zinc-600 focus:border-neon-blue outline-none transition-all"
                    placeholder="EMAIL ADDRESS"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 px-1">Security Key</label>
                  <input 
                    type="password" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-4 text-white placeholder:text-zinc-600 focus:border-neon-blue outline-none transition-all"
                    placeholder="PASSWORD"
                  />
                </div>

                <button 
                  type="submit"
                  disabled={isScanning || isVerified}
                  className={cn(
                    "w-full h-16 rounded-2xl font-black uppercase italic tracking-widest text-sm transition-all flex items-center justify-center gap-3 relative overflow-hidden",
                    isVerified ? "bg-neon-emerald text-white" : "bg-white text-black hover:bg-zinc-200"
                  )}
                >
                  {isScanning ? (
                    <>
                      <Zap size={20} className="animate-spin text-neon-blue" />
                      Scanning ID...
                      <div className="absolute bottom-0 left-0 h-1 bg-neon-blue animate-[loading_2s_linear_infinite]" />
                    </>
                  ) : isVerified ? (
                    <>
                      <Shield size={20} />
                      ID Verified
                    </>
                  ) : (
                    <>
                      <LogIn size={20} />
                      {isLogin ? "Access System" : "Register Node"}
                    </>
                  )}
                </button>
              </form>

              <div className="mt-8 flex flex-col items-center gap-4">
                 <button onClick={handleGoogleLogin} className="flex items-center gap-3 text-[10px] font-black uppercase tracking-widest text-zinc-500 hover:text-white transition-colors">
                    <Chrome size={16} /> Fast Access with Google
                 </button>
                 <button 
                    onClick={() => setIsLogin(!isLogin)} 
                    className="text-[10px] font-black uppercase tracking-widest text-neon-blue hover:underline"
                 >
                    {isLogin ? "Need a codename? Register here" : "Already in the network? Log in"}
                 </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Biometric Scan Overlay Level */}
      <AnimatePresence>
         {isScanning && <div className="scan-line h-screen bg-neon-emerald/5 backdrop-blur-[2px] transition-all" />}
         {isVerified && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[300] bg-neon-emerald/20 pointer-events-none" />}
      </AnimatePresence>
    </div>
  );
}

const styles = `
@keyframes loading {
  from { width: 0; }
  to { width: 100%; }
}
`;

