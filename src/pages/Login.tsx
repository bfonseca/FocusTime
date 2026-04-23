
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { LogIn, UserPlus, Timer, ArrowRight, Github, Chrome } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [userType, setUserType] = useState<'INDIVIDUAL' | 'COMPANY'>('INDIVIDUAL');
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
    const body = isLogin ? { email, password } : { email, password, fullName, userType };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao processar');
      
      if (isLogin) {
        login(data.token, data.user);
        navigate('/dashboard');
      } else {
        setIsLogin(true);
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary flex font-sans">
      {/* Left Decoration - SaaS Style */}
      <div className="hidden lg:flex flex-1 relative overflow-hidden bg-bg-secondary border-r border-border-subtle">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(0,0,0,0.02)_0%,transparent_70%)]" />
        <div className="relative z-10 p-20 flex flex-col justify-between">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 bg-black text-white rounded-xl flex items-center justify-center font-black text-xl">FT</div>
             <span className="font-bold text-2xl tracking-tighter uppercase">FocusTime</span>
          </div>

          <div>
             <h1 className="text-7xl font-bold tracking-tighter leading-[0.9] mb-8 uppercase">
               O Tempo<br/>É O Teu<br/>Maior Ativo.
             </h1>
             <p className="text-text-secondary text-lg max-w-md font-medium leading-relaxed">
               Gere sessões de grupo, controle cronómetros em tempo real e leve a produtividade da sua equipa ao próximo nível com a técnica iLeve.
             </p>
          </div>

          <div className="flex items-center gap-6">
             <div className="flex -space-x-3">
                {[1,2,3,4].map(i => (
                  <div key={i} className="w-12 h-12 rounded-full border-4 border-bg-secondary bg-bg-primary shadow-sm" />
                ))}
             </div>
             <div className="text-sm font-medium">
               <span className="block text-text-primary">+5.000 treinadores</span>
               <span className="text-text-secondary italic font-normal">confiam no FocusTime</span>
             </div>
          </div>
        </div>
        
        {/* Animated Background Shapes */}
        <motion.div 
           animate={{ rotate: 360 }}
           transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
           className="absolute top-1/2 -right-40 w-96 h-96 border border-border-subtle rounded-full" 
        />
        <motion.div 
           animate={{ rotate: -360 }}
           transition={{ duration: 50, repeat: Infinity, ease: "linear" }}
           className="absolute top-1/3 -right-20 w-64 h-64 border border-border-subtle rounded-3xl" 
        />
      </div>

      {/* Right Content - Form */}
      <div className="flex-1 flex flex-col justify-center items-center p-12 bg-bg-secondary">
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md"
        >
          <div className="mb-12 text-center lg:text-left">
            <h2 className="text-3xl font-bold mb-3 tracking-tight">
              {isLogin ? 'Bem-vindo de volta' : 'Criar conta'}
            </h2>
            <p className="text-text-secondary font-medium">
              {isLogin ? 'Introduza os seus dados para aceder ao FocusTime.' : 'Crie a sua conta e comece a gerir os seus grupos.'}
            </p>
          </div>

          {error && (
            <div className="p-4 mb-8 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl font-medium flex items-center gap-3">
              <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {!isLogin && (
              <>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-text-secondary tracking-widest px-1">Nome Completo</label>
                  <input 
                    type="text" 
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="w-full px-5 py-4 bg-bg-primary border border-border-subtle rounded-xl focus:border-black outline-none transition-all placeholder:text-text-secondary/40"
                    placeholder="João Silva"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-text-secondary tracking-widest px-1">Tipo de Conta</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button 
                      type="button"
                      onClick={() => setUserType('INDIVIDUAL')}
                      className={`py-3 rounded-xl border text-sm font-bold transition-all ${userType === 'INDIVIDUAL' ? 'bg-black text-white border-black' : 'bg-bg-primary border-border-subtle text-text-secondary hover:bg-white'}`}
                    >
                      Individual
                    </button>
                    <button 
                      type="button"
                      onClick={() => setUserType('COMPANY')}
                      className={`py-3 rounded-xl border text-sm font-bold transition-all ${userType === 'COMPANY' ? 'bg-black text-white border-black' : 'bg-bg-primary border-border-subtle text-text-secondary hover:bg-white'}`}
                    >
                      Empresa
                    </button>
                  </div>
                </div>
              </>
            )}

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase text-text-secondary tracking-widest px-1">Email Profissional</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-5 py-4 bg-bg-primary border border-border-subtle rounded-xl focus:border-black outline-none transition-all placeholder:text-text-secondary/40"
                placeholder="nome@empresa.com"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between px-1">
                <label className="text-xs font-bold uppercase text-text-secondary tracking-widest">Password</label>
                {isLogin && <button type="button" className="text-xs text-black font-bold hover:underline">Esqueceu-se?</button>}
              </div>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-5 py-4 bg-bg-primary border border-border-subtle rounded-xl focus:border-black outline-none transition-all"
                placeholder="••••••••"
              />
            </div>

            <button 
              type="submit"
              className="w-full py-4.5 mt-4 bg-black hover:bg-zinc-800 text-white font-bold rounded-xl transition-all shadow-lg shadow-black/5 flex items-center justify-center gap-2 group"
            >
              {isLogin ? 'Fazer Login' : 'Criar Conta Grátis'}
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </form>

          <div className="mt-10 flex items-center gap-4">
             <div className="flex-1 h-px bg-border-subtle" />
             <span className="text-text-secondary text-[10px] font-bold uppercase tracking-widest whitespace-nowrap">ou continue com</span>
             <div className="flex-1 h-px bg-border-subtle" />
          </div>

          <div className="mt-10 grid grid-cols-2 gap-4">
            <button className="flex items-center justify-center gap-2 py-4 bg-white border border-border-subtle rounded-xl hover:bg-bg-primary transition-all font-bold text-sm">
               <Chrome size={18} /> Google
            </button>
             <button className="flex items-center justify-center gap-2 py-4 bg-white border border-border-subtle rounded-xl hover:bg-bg-primary transition-all font-bold text-sm">
               <Github size={18} /> GitHub
            </button>
          </div>

          <p className="mt-12 text-center text-text-secondary text-sm font-medium">
            {isLogin ? 'Ainda não tem conta?' : 'Já possui uma conta?'}
            <button 
              onClick={() => setIsLogin(!isLogin)}
              className="ml-2 text-black font-bold hover:underline"
            >
              {isLogin ? 'Criar agora' : 'Fazer login'}
            </button>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
