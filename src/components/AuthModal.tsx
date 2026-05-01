
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LogIn, Shield, Zap, Chrome } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/utils';
import { useNavigate, useLocation } from 'react-router-dom';

export function AuthModal() {
  const { isAuthModalOpen, setAuthModalOpen, login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [userType, setUserType] = useState<'INDIVIDUAL' | 'COMPANY'>('INDIVIDUAL');
  const [error, setError] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  // Open modal automatically if user navigates to /login
  React.useEffect(() => {
    if (location.pathname === '/login') {
      setAuthModalOpen(true);
    }
  }, [location.pathname, setAuthModalOpen]);

  if (!isAuthModalOpen) return null;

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
    await new Promise(resolve => setTimeout(resolve, 2000));
    setIsScanning(false);
    setIsVerified(true);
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
        setAuthModalOpen(false);
        if (data.user.role === 'SUPERADMIN' || data.user.role === 'ADMIN') {
          navigate('/admin-dashboard');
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
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[1000] flex items-center justify-center p-6"
      >
        <div className="absolute inset-0 bg-black/90 backdrop-blur-md" onClick={() => setAuthModalOpen(false)} />
        
        {/* Biometric Scan Overlay */}
        <AnimatePresence>
          {isScanning && <div className="scan-line h-screen bg-neon-emerald/5 backdrop-blur-[2px] transition-all z-[10001] fixed inset-0 pointer-events-none" />}
          {isVerified && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[10002] bg-neon-emerald/20 pointer-events-none" />}
        </AnimatePresence>

        <motion.div 
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          className="flow-card w-full max-w-lg relative shadow-[0_0_100px_rgba(0,0,0,1)] border-white/5 z-[1003]"
        >
          <button 
            onClick={() => setAuthModalOpen(false)}
            className="absolute top-6 right-6 text-zinc-600 hover:text-white transition-colors"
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
    </AnimatePresence>
  );
}
