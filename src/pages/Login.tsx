
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LogIn, UserPlus, Timer, ArrowRight, Chrome, Globe, PlayCircle, Users, Layers, Building2, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { useI18n, Language } from '../lib/i18n';
import { cn } from '../lib/utils';

export function Login() {
  const location = useLocation();
  const [isLogin, setIsLogin] = useState(!(location.state as any)?.register);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [userType, setUserType] = useState<'INDIVIDUAL' | 'COMPANY'>((location.state as any)?.selectedType || 'INDIVIDUAL');
  const [selectedTier, setSelectedTier] = useState<string>((location.state as any)?.selectedTier || 'FREE');
  const [periodicity, setPeriodicity] = useState<'MONTHLY' | 'ANNUAL'>((location.state as any)?.selectedPeriodicity || 'ANNUAL');
  const [tiers, setTiers] = useState<any[]>([]);
  
  const [error, setError] = useState('');
  const [showLangMenu, setShowLangMenu] = useState(false);
  const { login, token, user } = useAuth();
  const navigate = useNavigate();
  const { t, language, setLanguage } = useI18n();

  useEffect(() => {
    fetch('/api/tiers')
      .then(async res => {
        const contentType = res.headers.get('content-type');
        if (!res.ok || !contentType || !contentType.includes('application/json')) {
          const text = await res.text();
          console.error('Non-JSON response from /api/tiers:', text.substring(0, 100));
          throw new Error('Erro ao carregar planos. Por favor, recarregue a página.');
        }
        return res.json();
      })
      .then(data => setTiers(data))
      .catch(err => {
        console.error('Failed to load tiers', err);
        setError(err.message);
      });
  }, []);

  const currentTier = tiers.find(t => t.slug === selectedTier);
  const totalPrice = currentTier ? (periodicity === 'ANNUAL' ? (currentTier.price_annual * 12).toFixed(2) : currentTier.price_monthly) : 0;

  const handleGoogleLogin = async () => {
    // ... same as before
    try {
      const response = await fetch('/api/auth/google/url');
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Não foi possível obter URL de autenticação');
      }
      const { url } = await response.json();

      const width = 600;
      const height = 700;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;
      
      const popup = window.open(
        url,
        'google_oauth_popup',
        `width=${width},height=${height},left=${left},top=${top}`
      );

      if (!popup) {
        setError('O popup foi bloqueado pelo navegador. Por favor, permita popups.');
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  React.useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Validar origem do AI Studio ou localhost ou o domínio de produção
      const origin = event.origin;
      const whiteList = ['.run.app', 'localhost', 'focustime.ileve.com.pt'];
      const isAuthorized = whiteList.some(domain => origin.includes(domain) || origin.endsWith(domain));
      
      if (!isAuthorized) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        console.log("✅ [LOGIN] Google OAuth success signal received.");
        const { token, user } = event.data.data;
        login(token, user);
        
        if (user.role === 'SUPERADMIN' || user.role === 'ADMIN') {
          navigate('/admin-panel');
        } else {
          navigate('/dashboard');
        }
      }
    };

    // Polling fallback para casos onde postMessage falha entre domínios
    const pollInterval = setInterval(() => {
      const authDataRaw = localStorage.getItem('focustime_auth_direct');
      if (authDataRaw) {
        try {
          console.log("🔄 [LOGIN] Auth data detected in localStorage fallback.");
          const { token, user } = JSON.parse(authDataRaw);
          localStorage.removeItem('focustime_auth_direct');
          login(token, user);
          
          if (user.role === 'SUPERADMIN' || user.role === 'ADMIN') {
            navigate('/admin-panel');
          } else {
            navigate('/dashboard');
          }
        } catch (e) {
          console.error("Error parsing fallback auth data", e);
        }
      }
    }, 1000);

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      clearInterval(pollInterval);
    };
  }, [login, navigate]);

  React.useEffect(() => {
    if (token && user) {
      if (user.role === 'SUPERADMIN' || user.role === 'ADMIN') {
        navigate('/admin-panel');
      } else {
        navigate('/dashboard');
      }
    }
  }, [token, user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
    const body = isLogin 
      ? { email, password } 
      : { email, password, fullName, userType, tier: selectedTier, periodicity };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.indexOf("application/json") !== -1) {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao processar');
        
        if (isLogin) {
          login(data.token, data.user);
          if (data.user.role === 'SUPERADMIN' || data.user.role === 'ADMIN') {
            navigate('/admin-panel');
          } else {
            navigate('/dashboard');
          }
        } else {
          setIsLogin(true);
        }
      } else {
        const text = await res.text();
        console.error("Non-JSON response:", text);
        throw new Error('Servidor em manutenção ou erro de ligação (HTML response)');
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  const languages: { code: Language; label: string; flag: string }[] = [
    { code: 'pt', label: 'Português', flag: 'PT' },
    { code: 'en', label: 'English', flag: 'EN' },
    { code: 'fr', label: 'Français', flag: 'FR' },
    { code: 'es', label: 'Español', flag: 'ES' },
    { code: 'de', label: 'Deutsch', flag: 'DE' },
  ];

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary flex flex-col lg:flex-row font-sans relative">
      {/* Language Selector */}
      <div className="absolute top-6 right-6 z-50">
        <button 
          onClick={() => setShowLangMenu(!showLangMenu)}
          className="flex items-center gap-2 px-3 py-2 bg-white border border-border-subtle rounded-xl hover:bg-zinc-50 transition-all font-bold text-[10px] shadow-sm tracking-widest text-black"
        >
          <Globe size={14} className="text-text-secondary" />
          <span className="uppercase">{language}</span>
        </button>
        
        {showLangMenu && (
          <div className="absolute right-0 mt-2 w-40 bg-white border border-border-subtle rounded-xl shadow-xl p-2 z-50">
            {languages.map((lang) => (
              <button
                key={lang.code}
                onClick={() => {
                  setLanguage(lang.code);
                  setShowLangMenu(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium hover:bg-bg-primary transition-colors flex justify-between items-center ${language === lang.code ? 'bg-bg-primary text-black' : 'text-text-secondary'}`}
              >
                {lang.label}
                <span className="text-[10px] opacity-50 font-bold">{lang.flag}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Left Decoration - SaaS Style */}
      <div className="flex-[1.2] relative overflow-hidden bg-white border-r border-border-subtle pt-24 pb-12 lg:py-0">
        {/* Subtle Background Graphic */}
        <svg className="absolute right-0 bottom-0 w-2/3 h-2/3 text-bg-primary" viewBox="0 0 100 100" fill="none">
          <rect x="40" y="20" width="80" height="120" rx="20" stroke="currentColor" strokeWidth="0.05" transform="rotate(15)" />
          <circle cx="90" cy="80" r="40" stroke="currentColor" strokeWidth="0.05" />
        </svg>

        <div className="relative z-10 p-8 lg:p-16 flex flex-col justify-between h-full w-full items-center lg:items-start text-center lg:text-left">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 bg-black text-white rounded-xl flex items-center justify-center font-black text-xl">FT</div>
             <span className="font-bold text-2xl tracking-tighter uppercase text-zinc-900">FocusTime</span>
          </div>

          <div className="flex-1 flex flex-col justify-center items-center lg:items-start max-w-xl mt-12 lg:mt-20">
             <h1 className="text-4xl md:text-5xl lg:text-7xl font-black tracking-tighter leading-[1.1] mb-6 lg:mb-10 text-zinc-900 uppercase italic">
               O TEMPO É O<br/>TEU MAIOR<br/>ATIVO.
             </h1>
             <p className="text-text-secondary text-base lg:text-lg font-medium leading-relaxed max-w-sm">
               {t('hero_subtitle')}
             </p>

             <div className="flex flex-col sm:flex-row items-center gap-6 mt-8 lg:mt-12 mb-8 lg:mb-12">
                <div className="flex -space-x-4">
                    {[1,2,3,4].map(i => (
                      <div key={i} className="w-10 h-10 lg:w-14 lg:h-14 rounded-full border-2 border-white bg-bg-primary shadow-sm overflow-hidden">
                        <img src={`https://i.pravatar.cc/150?u=${i}`} alt="user" referrerPolicy="no-referrer" />
                      </div>
                    ))}
                </div>
                <div className="text-sm font-medium">
                  <span className="block text-zinc-900 font-bold tracking-tight">+5.000 {t('trainers')}</span>
                  <span className="text-text-secondary font-medium tracking-tight">{t('trust_text')}</span>
                </div>
             </div>

             <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
               <button 
                 onClick={() => navigate('/demo')}
                 className="w-full sm:w-fit flex items-center justify-center gap-4 px-8 py-4 lg:px-10 lg:py-5 bg-black text-white rounded-2xl font-black uppercase text-base lg:text-lg hover:bg-zinc-800 transition-all shadow-lg group"
               >
                 <PlayCircle className="w-6 h-6 group-hover:scale-110 transition-transform text-primary" />
                 {t('demo_btn')}
               </button>
               
               <button 
                 onClick={() => navigate('/pricing')}
                 className="w-full sm:w-fit flex items-center justify-center gap-4 px-8 py-4 lg:px-10 lg:py-5 bg-white text-black border border-border-subtle rounded-2xl font-black uppercase text-base lg:text-lg hover:bg-zinc-50 transition-all shadow-sm group"
               >
                 <Layers className="w-6 h-6 group-hover:rotate-12 transition-transform text-zinc-400" />
                 Planos
               </button>
             </div>
          </div>
        </div>
      </div>

      {/* Right Side - Auth Form */}
      <div className="flex-1 flex items-center justify-center p-8 bg-white lg:bg-[#fafafa]">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-sm py-12 lg:py-0"
        >
          <div className="mb-8">
            <h2 className="text-[32px] font-black mb-2 tracking-tight text-zinc-900 uppercase italic">
              {isLogin ? t('welcome_back') : t('create_account')}
            </h2>
            <p className="text-text-secondary font-bold text-[10px] uppercase tracking-[0.2em]">
              {isLogin ? t('login_desc') : t('register_desc')}
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-xl text-xs font-bold uppercase tracking-widest">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {!isLogin && (
              <>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">{t('full_name')}</label>
                  <input 
                    type="text" 
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="w-full px-4 py-3 bg-[#f1f3f5] border border-transparent rounded-xl focus:border-black focus:bg-white outline-none transition-all placeholder:text-text-secondary/40 text-sm font-medium text-black"
                    placeholder="João Silva"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">Tipo de Conta</label>
                    <div className="flex p-1 bg-[#f1f3f5] rounded-xl">
                      <button 
                        type="button"
                        onClick={() => setUserType('INDIVIDUAL')}
                        className={cn("flex-1 py-2 rounded-lg transition-all", userType === 'INDIVIDUAL' ? "bg-white text-black shadow-sm" : "text-zinc-400")}
                      >
                        <UserIcon size={14} className="mx-auto" />
                      </button>
                      <button 
                        type="button"
                        onClick={() => setUserType('COMPANY')}
                        className={cn("flex-1 py-2 rounded-lg transition-all", userType === 'COMPANY' ? "bg-white text-black shadow-sm" : "text-zinc-400")}
                      >
                        <Building2 size={14} className="mx-auto" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">Periodicidade</label>
                    <div className="flex p-1 bg-[#f1f3f5] rounded-xl">
                      <button 
                        type="button"
                        onClick={() => setPeriodicity('MONTHLY')}
                        className={cn("flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all", periodicity === 'MONTHLY' ? "bg-white text-black shadow-sm" : "text-zinc-400")}
                      >
                        Mês
                      </button>
                      <button 
                        type="button"
                        onClick={() => setPeriodicity('ANNUAL')}
                        className={cn("flex-1 py-2 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all", periodicity === 'ANNUAL' ? "bg-white text-black shadow-sm" : "text-zinc-400")}
                      >
                        Ano
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">Plano Pretendido</label>
                  <select 
                    value={selectedTier}
                    onChange={(e) => setSelectedTier(e.target.value)}
                    className="w-full px-4 py-3 bg-[#f1f3f5] border border-transparent rounded-xl focus:border-black focus:bg-white outline-none transition-all text-sm font-bold text-black appearance-none"
                  >
                    {tiers.filter(t => t.account_type === userType).map(plan => (
                      <option key={plan.id} value={plan.slug}>{plan.name}</option>
                    ))}
                    {tiers.filter(t => t.account_type === userType).length === 0 && (
                       <option disabled value="">Não há planos ativos</option>
                    )}
                  </select>
                </div>

                {currentTier && (
                  <div className="p-4 bg-zinc-900 rounded-2xl flex items-center justify-between text-white shadow-xl">
                    <div className="flex flex-col">
                       <span className="text-[8px] font-black uppercase tracking-[0.2em] text-zinc-500">Total a Pagar</span>
                       <span className="text-xl font-black italic">{totalPrice}€</span>
                    </div>
                    <div className="text-right">
                       <span className="block text-[10px] font-black uppercase tracking-widest text-[#D1FF00]">{currentTier.name}</span>
                       <span className="text-[8px] font-medium text-zinc-400">{periodicity === 'ANNUAL' ? 'Faturação Anual' : 'Faturação Mensal'}</span>
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">{t('email_label')}</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-4 py-3 bg-[#f1f3f5] border border-transparent rounded-xl focus:border-black focus:bg-white outline-none transition-all placeholder:text-text-secondary/40 text-sm font-medium text-black"
                placeholder="nome@empresa.com"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between px-1">
                <label className="text-[10px] font-black uppercase text-text-secondary tracking-widest">{t('password_label')}</label>
                {isLogin && <button type="button" className="text-[10px] text-zinc-900 font-bold hover:underline">{t('forgot_key')}</button>}
              </div>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-4 py-3 bg-[#f1f3f5] border border-transparent rounded-xl focus:border-black focus:bg-white outline-none transition-all text-sm font-medium text-black"
                placeholder="••••••••"
              />
            </div>

            <button 
              type="submit"
              className="w-full py-4 bg-black hover:bg-zinc-800 text-white font-black uppercase tracking-widest rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2 group text-xs"
            >
              {isLogin ? (
                <>
                  {t('login_btn')}
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </>
              ) : (
                t('register_btn')
              )}
            </button>
          </form>

          <div className="mt-8 flex items-center gap-4 text-text-secondary">
             <div className="flex-1 h-px bg-zinc-200" />
             <span className="text-[9px] font-black uppercase tracking-widest whitespace-nowrap">ou continue com</span>
             <div className="flex-1 h-px bg-zinc-200" />
          </div>

          <div className="mt-8">
            <button 
              type="button"
              onClick={handleGoogleLogin}
              className="w-full flex items-center justify-center gap-3 py-4 bg-white border border-border-subtle rounded-xl hover:bg-bg-primary hover:border-zinc-300 transition-all font-black uppercase tracking-widest text-[10px] shadow-sm group text-black"
            >
               <Chrome size={18} className="transition-transform group-hover:scale-110" /> Google
            </button>
          </div>

          <div className="mt-10 flex flex-col items-center gap-6">
            <p className="text-text-secondary text-sm font-black uppercase tracking-widest text-center">
              {isLogin ? t('no_account') : t('have_account')}{' '}
              <button 
                onClick={() => setIsLogin(!isLogin)}
                className="text-zinc-900 text-base font-black hover:underline underline-offset-4 block sm:inline-block mt-2 sm:mt-0"
              >
                {isLogin ? t('create_now') : t('login_now')}
              </button>
            </p>
            
            <button 
              onClick={() => navigate('/group/join')}
              className="w-full flex items-center justify-center gap-2 py-4 bg-[#f1f3f5] border-2 border-dashed border-zinc-200 rounded-xl hover:border-zinc-400 hover:text-black text-zinc-600 transition-all font-black uppercase tracking-widest text-[10px]"
            >
              <Users size={18} />
              {t('connect_group')}
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
