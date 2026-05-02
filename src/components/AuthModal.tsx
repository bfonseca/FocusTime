
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LogIn, Shield, Zap, Chrome } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/utils';
import { useNavigate, useLocation } from 'react-router-dom';

export function AuthModal() {
  const { isAuthModalOpen, setAuthModalOpen, login, authModalConfig } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [userType, setUserType] = useState<'INDIVIDUAL' | 'COMPANY'>('INDIVIDUAL');
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  React.useEffect(() => {
    if (isAuthModalOpen && authModalConfig) {
       setIsLogin(authModalConfig.intent !== 'REGISTER');
       if (authModalConfig.defaultValues?.userType) {
         setUserType(authModalConfig.defaultValues.userType);
       }
    }
  }, [isAuthModalOpen, authModalConfig]);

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
    setIsVerifying(true); // Start the background blur/green effect immediately
    
    // Give a tiny moment for the background to settle before the line starts
    await new Promise(resolve => setTimeout(resolve, 300));
    setIsScanning(true); 
    
    // Total animation time for the scan
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    setIsScanning(false);
    setIsVerified(true); // Now the ID is officially verified
    setIsVerifying(false); // Remove the scan overlay
    
    // Brief pause showing "ID_VERIFIED" on button before redirect
    await new Promise(resolve => setTimeout(resolve, 500));
    handleSubmit(e);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
    const body = isLogin ? { email, password } : { 
      email, 
      password, 
      fullName, 
      userType,
      planId: authModalConfig?.defaultValues?.planId,
      billingCycle: authModalConfig?.defaultValues?.billingCycle
    };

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
          navigate('/admin');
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
      setIsScanning(false);
      setIsVerifying(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[10000] flex items-center justify-center p-6"
      >
        <div className="absolute inset-0 bg-black/90 backdrop-blur-md" onClick={() => setAuthModalOpen(false)} />
        
        <motion.div 
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          className="flow-card w-full max-w-lg relative shadow-[0_0_100px_rgba(0,0,0,1)] border-white/5 z-[10001]"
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
              {isLogin ? t('system_access') : t('network_entry')}
            </h2>
            <div className="text-[10px] font-mono font-black uppercase tracking-[0.3em] text-neon-blue italic">
               {isLogin ? t('id_verify_req') : t('reg_logical_node')}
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
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] px-1 italic">{t('codename_id')}</label>
                <input 
                  type="text" 
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full bg-black border border-white/10 rounded-xl px-5 py-4 text-white placeholder:text-zinc-700 font-mono text-sm focus:border-neon-blue outline-none transition-all shadow-inner"
                  placeholder={t('enter_fullname')}
                />
              </div>
            )}

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] px-1 italic">{t('network_identity')}</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-black border border-white/10 rounded-xl px-5 py-4 text-white placeholder:text-zinc-700 font-mono text-sm focus:border-neon-blue outline-none transition-all shadow-inner"
                placeholder={t('identity_placeholder')}
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] px-1 italic">{t('auth_key')}</label>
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
              disabled={isScanning || isVerified || isVerifying}
              className={cn(
                "w-full h-16 rounded-xl font-black uppercase italic tracking-widest text-sm transition-all flex items-center justify-center gap-3 relative overflow-hidden mt-8 shadow-2xl",
                isVerified ? "bg-neon-emerald text-white shadow-[0_0_30px_rgba(16,185,129,0.3)]" : "bg-white text-black hover:bg-zinc-200"
              )}
            >
              {isScanning ? (
                <>
                  <Zap size={20} className="animate-spin text-neon-blue" />
                  {t('scanning_id')}
                </>
              ) : isVerified ? (
                <>
                  <Shield size={20} />
                  {t('id_verified_msg')}
                </>
              ) : (
                <>
                  <LogIn size={20} />
                  {isLogin ? t('init_session') : t('provision_node')}
                </>
              )}
            </button>
          </form>

          <div className="mt-10 flex flex-col items-center gap-5">
             <button onClick={handleGoogleLogin} className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] hover:text-white transition-colors italic">
                <Chrome size={16} className="text-neon-blue" /> {t('fast_oauth_sync')}
             </button>
             <div className="w-full h-px bg-white/5" />
             <button 
                onClick={() => setIsLogin(!isLogin)} 
                className="text-[10px] font-black uppercase tracking-widest text-neon-blue hover:text-neon-flow transition-colors italic"
             >
                {isLogin ? t('need_codename') : t('already_network')}
             </button>
          </div>
        </motion.div>

        {/* Biometric Scan Overlay - Positioned after modal but before main wrapper ends */}
        <AnimatePresence>
          {isVerifying && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="fixed inset-0 z-[20000] bg-neon-emerald/20 backdrop-blur-[6px] pointer-events-none" 
            />
          )}
          {isScanning && (
            <motion.div 
              initial={{ top: -10 }}
              animate={{ 
                top: ["0%", "calc(100vh - 100px)", "0%"],
                opacity: [0, 1, 1, 0]
              }}
              transition={{ 
                duration: 3,
                times: [0, 0.5, 1],
                ease: "easeInOut"
              }}
              className="fixed left-0 right-0 h-[3px] bg-gradient-to-r from-transparent via-neon-emerald to-transparent z-[20001] shadow-[0_0_35px_rgba(16,185,129,1)] pointer-events-none" 
            />
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}
