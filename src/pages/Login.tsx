
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LogIn, UserPlus, Timer, ArrowRight, Chrome, Globe, PlayCircle, Users, Layers, Play,
  FileEdit, LayoutDashboard, Target, Zap, Shield, Cpu, Activity, Search
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useI18n, Language } from '../lib/i18n';
import { EditableText } from '../components/EditableText';
import { UserNav } from '../components/UserNav';
import { SEOHelmet } from '../components/SEOHelmet';
import { MainLayout } from '../components/MainLayout';
import { cn } from '../lib/utils';

export function Login({ forceShowModal = false }: { forceShowModal?: boolean }) {
  const [showAuthModal, setShowAuthModal] = useState(forceShowModal);
  const [isLogin, setIsLogin] = useState(true);

  // Sync state if prop changes
  React.useEffect(() => {
    if (forceShowModal) setShowAuthModal(true);
  }, [forceShowModal]);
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
    <MainLayout showSidebar={false}>
      <div className="bg-abyss text-white font-sans selection:bg-neon-blue selection:text-white h-full overflow-hidden">
        <SEOHelmet 
          titleKey="seo_login_title" 
          descriptionKey="seo_login_desc" 
          defaultTitle="FocusTime - Deep Work Protocol"
        />

        {/* Hero Section */}
        <main className="relative pt-20 pb-20 px-0 overflow-hidden">
          {/* Abstract Background Effects */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[800px] bg-gradient-to-b from-purple-500/10 to-transparent opacity-50 pointer-events-none" />
          <div className="absolute top-[20%] left-0 w-96 h-96 bg-neon-blue/5 blur-[120px] rounded-full pointer-events-none" />
          
          {/* Biometric Scan Overlay Level */}
          <AnimatePresence>
             {isScanning && <div className="scan-line h-screen bg-neon-emerald/5 backdrop-blur-[2px] transition-all z-50 fixed inset-0" />}
             {isVerified && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[300] bg-neon-emerald/20 pointer-events-none" />}
          </AnimatePresence>

          <div className="max-w-7xl mx-auto text-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <span className="inline-block px-4 py-1.5 bg-white/5 border border-white/10 rounded-full text-[10px] font-black uppercase tracking-[0.3em] text-neon-blue mb-8 italic">
                System_Protocol: Focus_V4.0
              </span>
              <h1 className="text-5xl lg:text-8xl font-black italic tracking-tighter leading-[0.9] mb-8">
                <span className="block text-white">DOMINE O SEU TEMPO.</span>
                <span className="block text-neon-flow">REGENERE O SEU FOCO.</span>
              </h1>
              <p className="max-w-2xl mx-auto text-[#94a3b8] text-lg lg:text-xl font-medium leading-relaxed mb-12 italic">
                A primeira plataforma de produtividade coletiva com regência sensorial e sincronização industrial de fluxo.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                 {user ? (
                   <button className="btn-mission min-w-[240px] text-lg uppercase h-16 shadow-[0_0_30px_rgba(147,51,234,0.4)]" onClick={() => navigate('/dashboard')}>
                     <LayoutDashboard size={24} /> Dashboard
                   </button>
                 ) : (
                   <button className="btn-mission min-w-[240px] text-lg uppercase h-16 shadow-[0_0_30px_rgba(147,51,234,0.4)]" onClick={() => setShowAuthModal(true)}>
                     <Zap size={24} /> {t('start_protocol_button') || 'Start Protocol'}
                   </button>
                 )}
                 <button className="btn-control h-16 px-10 text-lg uppercase group" onClick={() => navigate('/demo')}>
                   <Play size={24} className="text-neon-blue group-hover:scale-110 transition-transform" /> Demo_Mode
                 </button>
              </div>
            </motion.div>

            {/* Floating UI Mockups */}
            <div className="mt-24 relative max-w-5xl mx-auto">
               <div className="flow-card p-4 rounded-[16px] border border-white/5 shadow-2xl relative z-10 bg-black/40 backdrop-blur-md">
                  <div className="aspect-[16/9] bg-abyss rounded-[12px] overflow-hidden relative border border-white/5 shadow-inner">
                     <img src="https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&q=80&w=2070" className="w-full h-full object-cover opacity-60" alt="Interface" />
                     <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-20 h-20 bg-neon-flow rounded-full flex items-center justify-center animate-pulse cursor-pointer shadow-2xl shadow-purple-500/40">
                           <Play size={32} fill="white" className="ml-1" />
                        </div>
                     </div>
                  </div>
               </div>
               
               {/* Decorative Elements */}
               <div className="absolute -top-12 -left-12 w-64 h-64 flow-card p-6 rotate-[-12deg] hidden lg:block border-neon-blue/20">
                  <div className="flex items-center gap-3 mb-6">
                     <div className="node-online" />
                     <span className="text-[10px] font-mono font-black uppercase tracking-widest text-[#94a3b8]">Node_LX_01</span>
                  </div>
                  <div className="text-4xl font-mono font-black italic tabular-nums leading-none">98.2<span className="text-sm">%</span></div>
                  <div className="text-[8px] font-black uppercase tracking-widest text-[#94a3b8] mt-2">Sync_Success_Rate</div>
               </div>

               <div className="absolute -bottom-12 -right-12 w-72 h-48 flow-card p-6 rotate-[8deg] hidden lg:block border-neon-purple/20">
                  <div className="flex items-center justify-between mb-4">
                     <span className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">Binaural_Feed</span>
                     <div className="flex gap-1 h-3 items-end">
                        {[1,2,3,4,5].map(i => <div key={i} className="w-1 bg-neon-purple animate-pulse" style={{ height: `${Math.random()*100}%` }} />)}
                     </div>
                  </div>
                  <div className="font-mono text-[10px] text-[#94a3b8] leading-relaxed">
                     [432Hz] Deep Space Alpha<br/>
                     Intensity: 85%<br/>
                     Mode: STRICT_FLOW
                  </div>
               </div>
            </div>
          </div>
        </main>

        {/* Nerve Center Section */}
        <section className="py-32 px-6 border-t border-white/5 bg-black/40">
          <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-20 items-center">
             <div>
               <span className="text-neon-emerald font-mono font-black uppercase tracking-[0.3em] text-[10px] mb-4 block">System_Status: Live</span>
               <h2 className="text-5xl lg:text-7xl font-black mb-8 uppercase italic tracking-tighter leading-none">Nerve<br/><span className="text-neon-flow">Center</span></h2>
               <p className="text-[#94a3b8] text-lg italic leading-relaxed mb-10 max-w-md">
                 Monitorização de recursos em tempo real e KPIs de negócio integrados num único centro de comando tático de alta precisão.
               </p>
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flow-card p-5">
                     <div className="text-[#94a3b8] text-[9px] font-black uppercase tracking-widest mb-2 italic">Connected_Nodes</div>
                     <div className="text-3xl font-mono font-black italic">1,248</div>
                     <div className="w-full h-1 bg-zinc-900 mt-3 rounded-full overflow-hidden">
                        <div className="h-full w-2/3 bg-neon-emerald" />
                     </div>
                  </div>
                  <div className="flow-card p-5">
                     <div className="text-[#94a3b8] text-[9px] font-black uppercase tracking-widest mb-2 italic">Global_Focus_Time</div>
                     <div className="text-3xl font-mono font-black italic">42,8k<span className="text-sm">h</span></div>
                     <div className="w-full h-1 bg-zinc-900 mt-3 rounded-full overflow-hidden">
                        <div className="h-full w-4/5 bg-neon-flow" />
                     </div>
                  </div>
               </div>
             </div>
             <div className="flow-card !p-0 overflow-hidden shadow-2xl border-white/5 group">
                <div className="bg-zinc-900/50 p-4 border-b border-white/5 flex items-center justify-between">
                   <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-neon-flow rounded-full animate-pulse" />
                      <span className="text-[10px] font-mono font-black uppercase tracking-[0.2em] text-[#94a3b8]">NERVE_STREAM://GLOBAL</span>
                   </div>
                   <div className="flex gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-500/50" />
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-500/50" />
                      <div className="w-1.5 h-1.5 rounded-full bg-neon-emerald" />
                   </div>
                </div>
                <div className="p-6 h-80 terminal-stream overflow-y-auto font-mono text-[10px] text-[#94a3b8] space-y-1.5 bg-black/60 italic">
                   <div>[14:20:05.12] &gt; INIT_SYNC_PROTOCOL_V4</div>
                   <div className="text-neon-emerald">[14:20:05.45] &gt; NODE_LX_01: CONNECTION_STABLE</div>
                   <div>[14:20:06.01] &gt; AUDIO_ENGINE: BINAURAL_INIT_SUCCESS</div>
                   <div className="text-neon-flow">[14:20:06.22] &gt; FLOW_OPTIMIZER: CALIBRATING...</div>
                   <div>[14:20:07.15] &gt; BROADCAST: PARTICIPANTS_SYNCED</div>
                   <div>[14:20:07.88] &gt; TELEMETRY: CORE_METRICS_LIVE</div>
                   <div className="opacity-20">[14:20:08.05] &gt; PING: 24MS</div>
                   <div className="opacity-20">[14:20:08.55] &gt; PING: 21MS</div>
                   <div className="text-neon-purple">[14:20:10.01] &gt; EVENT: MISSION_UPGRADE_RECONSTRUCTION</div>
                   <div className="opacity-10">[14:20:11.23] &gt; BACKGROUND_UPDATE: COMPLETE</div>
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
              className="fixed inset-0 z-[201] flex items-center justify-center p-6"
            >
              <div className="absolute inset-0 bg-black/90 backdrop-blur-md" onClick={() => setShowAuthModal(false)} />
              
              <motion.div 
                initial={{ scale: 0.95, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                className="flow-card w-full max-w-lg relative shadow-[0_0_100px_rgba(0,0,0,1)] border-white/5"
              >
                <button 
                  onClick={() => setShowAuthModal(false)}
                  className="absolute top-6 right-6 text-zinc-600 hover:text-white transition-colors"
                  id="close-auth-modal"
                >
                  <LogIn size={24} className="rotate-180" />
                </button>

                <div className="mb-10 text-center">
                  <div className="w-12 h-12 bg-neon-flow rounded-xl mx-auto mb-4 flex items-center justify-center shadow-lg shadow-purple-500/30">
                    <Shield size={24} className="text-white" />
                  </div>
                  <h2 className="text-3xl font-black uppercase italic tracking-tighter mb-2">
                    {isLogin ? "System Access" : "Network Entry"}
                  </h2>
                  <div className="text-[10px] font-mono font-black uppercase tracking-[0.3em] text-neon-blue italic">
                     {isLogin ? "IDENTITY_VERIFICATION_REQUIRED" : "REGISTER_NEW_LOGICAL_NODE"}
                  </div>
                </div>

                {error && (
                  <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 text-red-500 rounded-xl text-[10px] font-black uppercase tracking-widest text-center animate-pulse italic">
                    {error}
                  </div>
                )}

                <form onSubmit={simulateBiometric} className="space-y-6">
                  {!isLogin && (
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] px-1 italic">Codename_ID</label>
                      <input 
                        type="text" 
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        className="w-full bg-black border border-white/10 rounded-xl px-5 py-4 text-white placeholder:text-zinc-700 font-mono text-sm focus:border-neon-blue outline-none transition-all shadow-inner"
                        placeholder="ENTER_FULL_NAME"
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] px-1 italic">Network_Identity</label>
                    <input 
                      type="email" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full bg-black border border-white/10 rounded-xl px-5 py-4 text-white placeholder:text-zinc-700 font-mono text-sm focus:border-neon-blue outline-none transition-all shadow-inner"
                      placeholder="IDENTITY@NODE.NETWORK"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] px-1 italic">Authentication_Key</label>
                    <input 
                      type="password" 
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full bg-black border border-white/10 rounded-xl px-5 py-4 text-white placeholder:text-zinc-700 font-mono text-sm focus:border-neon-blue outline-none transition-all shadow-inner"
                      placeholder="••••••••••••"
                    />
                  </div>

                  <button 
                    type="submit"
                    disabled={isScanning || isVerified}
                    className={cn(
                      "w-full h-16 rounded-xl font-black uppercase italic tracking-widest text-sm transition-all flex items-center justify-center gap-3 relative overflow-hidden mt-8 shadow-2xl",
                      isVerified ? "bg-neon-emerald text-white shadow-[0_0_30px_rgba(16,185,129,0.3)]" : "bg-white text-black hover:bg-zinc-200"
                    )}
                  >
                    {isScanning ? (
                      <>
                        <Zap size={20} className="animate-spin text-neon-blue" />
                        SCANNIG_ID...
                        <div className="absolute bottom-0 left-0 h-1 bg-neon-blue animate-[loading_2s_linear_infinite]" />
                      </>
                    ) : isVerified ? (
                      <>
                        <Shield size={20} />
                        ID_VERIFIED
                      </>
                    ) : (
                      <>
                        <LogIn size={20} />
                        {isLogin ? "INIT_SESSION" : "PROVISION_NODE"}
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-10 flex flex-col items-center gap-5">
                   <button onClick={handleGoogleLogin} className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] hover:text-white transition-colors italic">
                      <Chrome size={16} className="text-neon-blue" /> FAST_OAUTH_SYNC
                   </button>
                   <div className="w-full h-px bg-white/5" />
                   <button 
                      onClick={() => setIsLogin(!isLogin)} 
                      className="text-[10px] font-black uppercase tracking-widest text-neon-blue hover:text-neon-flow transition-colors italic"
                   >
                      {isLogin ? "Need a codename? REGISTER_NODE" : "Already in the network? SYNC_ID"}
                   </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MainLayout>
  );
}

const styles = `
@keyframes loading {
  from { width: 0; }
  to { width: 100%; }
}
`;

