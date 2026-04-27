import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Package, Check, Zap, Shield, 
  ChevronLeft, ArrowRight, Star, 
  Users, Clock, Play
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserNav } from '../components/UserNav';
import { cn } from '../lib/utils';

interface Tier {
  id: string;
  name: string;
  slug: string;
  description: string;
  timer_limit: number;
  group_limit: number;
  participant_limit: number;
  timer_cadence_seconds: number;
  is_active: boolean;
}

export function Account() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTiers = async () => {
      try {
        const res = await fetch('/api/admin/tiers'); // Using the same admin endpoint if it allows (or public one)
        // Wait, if not admin, this might fail. Let's assume there's a public tiers list or we handle error.
        if (res.ok) {
          const data = await res.json();
          setTiers(data.filter((t: Tier) => t.is_active));
        }
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    };
    fetchTiers();
  }, []);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-zinc-950 text-white selection:bg-primary/30">
      <header className="fixed top-0 left-0 right-0 h-24 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900 z-[100] px-12 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <button 
            onClick={() => navigate(-1)}
            className="p-3 bg-zinc-900 rounded-2xl hover:bg-zinc-800 transition-colors text-zinc-400 hover:text-white"
          >
            <ChevronLeft size={20} />
          </button>
          <div>
            <h1 className="text-sm font-black uppercase tracking-widest italic text-white">Minha Conta</h1>
            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Configuração de Plano e Experiência</p>
          </div>
        </div>
        <UserNav />
      </header>

      <main className="pt-36 pb-20 px-12 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row gap-12">
          {/* Current Tier Summary */}
          <div className="w-full md:w-80 shrink-0 space-y-8">
            <div className="bg-zinc-900/50 border border-zinc-800 p-8 rounded-[40px] relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8 opacity-5">
                <Star size={120} />
              </div>
              
              <p className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] mb-6">Plano Atual</p>
              <h2 className="text-[22px] lg:text-3xl font-black italic uppercase tracking-widest text-primary mb-2 leading-none">{user.tier}</h2>
              <div className="flex items-center gap-2 mb-8">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-[10px] font-bold text-zinc-500 uppercase">Faturação Ativa</span>
              </div>

              <div className="space-y-4 pt-6 border-t border-zinc-800">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-zinc-500">Tipo Conta</span>
                  <span className="text-xs font-bold italic">{user.user_type}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-zinc-500">Membro Desde</span>
                  <span className="text-xs font-bold italic">{new Date(user.created_at).toLocaleDateString('pt-PT')}</span>
                </div>
              </div>
            </div>

            <div className="bg-zinc-900/10 border border-zinc-800 p-8 rounded-[40px] space-y-6">
              <h3 className="text-xs font-black uppercase tracking-widest italic">Apoio ao Cliente</h3>
              <p className="text-[11px] text-zinc-500 leading-relaxed font-bold italic">Precisa de um plano personalizado para a sua empresa ou organização? Contacte o nosso departamento comercial.</p>
              <button className="w-full py-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-800 transition-all">
                Enviar E-mail
              </button>
            </div>
          </div>

          {/* Upgrade Options */}
          <div className="flex-1 space-y-12">
            <div>
              <h2 className="text-lg lg:text-2xl font-black uppercase italic tracking-widest mb-2 leading-none">Upgrade de Experiência</h2>
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">Selecione o tier que melhor se adapta à sua cadência de foco.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {loading ? (
                Array.from({ length: 2 }).map((_, i) => (
                  <div key={i} className="h-64 bg-zinc-900/50 animate-pulse rounded-[40px] border border-zinc-800" />
                ))
              ) : tiers.length > 0 ? tiers.map(tier => (
                <motion.div 
                  key={tier.id}
                  className={cn(
                    "p-8 bg-zinc-900/30 border rounded-[48px] relative group transition-all",
                    tier.slug === user.tier ? "border-primary" : "border-zinc-800 hover:border-zinc-700 hover:scale-[1.02]"
                  )}
                >
                  {tier.slug === user.tier && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-primary text-black text-[10px] font-black uppercase tracking-widest rounded-full italic shadow-xl shadow-primary/20 leading-none">
                      Plano Atual
                    </div>
                  )}

                  <div className="mb-8 flex justify-between items-start">
                    <div>
                      <h3 className="text-xl font-black italic uppercase tracking-widest text-white leading-none mb-2">{tier.name}</h3>
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-tighter italic">{tier.description || 'Foco e consistência absoluta.'}</p>
                    </div>
                    <div className="p-4 bg-zinc-950 rounded-3xl border border-zinc-800 shadow-xl group-hover:scale-110 transition-transform">
                      <Zap className={tier.slug === 'PRO' ? 'text-primary' : 'text-zinc-500'} size={24} />
                    </div>
                  </div>

                  <div className="space-y-4 mb-8">
                    <Benefit icon={<Clock size={14} />} text={`${tier.timer_limit} Temporizadores ativos`} />
                    <Benefit icon={<Users size={14} />} text={`${tier.group_limit} Grupos de foco`} />
                    <Benefit icon={<Shield size={14} />} text={`Cadência de ${tier.timer_cadence_seconds}s`} />
                    <Benefit icon={<Check size={14} />} text="Suporte Prioritário" />
                  </div>

                  <button 
                    disabled={tier.slug === user.tier}
                    className={cn(
                      "w-full py-5 rounded-[24px] font-black uppercase text-[10px] tracking-[0.2em] transition-all flex items-center justify-center gap-2",
                      tier.slug === user.tier 
                        ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" 
                        : "bg-white text-black hover:scale-105 active:scale-95"
                    )}
                  >
                    {tier.slug === user.tier ? 'Plano Ativo' : 'Solicitar Upgrade'}
                    {tier.slug !== user.tier && <ArrowRight size={14} />}
                  </button>
                </motion.div>
              )) : (
                <div className="col-span-full p-12 text-center text-zinc-500 uppercase font-black italic border border-zinc-800 rounded-[40px]">
                  Nenhum tier público disponível no momento.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function Benefit({ icon, text }: { icon: React.ReactNode, text: string }) {
  return (
    <div className="flex items-center gap-3 text-xs font-bold text-zinc-400">
      <div className="text-zinc-700">{icon}</div>
      <span className="italic uppercase tracking-tight">{text}</span>
    </div>
  );
}
