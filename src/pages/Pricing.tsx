
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Check, X, ChevronLeft, Building2, User, 
  ArrowRight, ShieldCheck, Zap, Layers, BarChart3
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';

interface Tier {
  id: string;
  name: string;
  slug: string;
  description: string;
  account_type: 'INDIVIDUAL' | 'COMPANY';
  timer_limit: number;
  group_limit: number;
  participant_limit: number;
  mission_limit: number;
  has_groups: boolean;
  has_missions: boolean;
  restrict_modifications: boolean;
  icon_color?: string;
}

export const Pricing = () => {
  const navigate = useNavigate();
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [compareA, setCompareA] = useState<string | null>(null);
  const [compareB, setCompareB] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/tiers')
      .then(res => res.json())
      .then(data => {
        setTiers(data);
        if (data.length >= 2) {
          setCompareA(data[0].slug);
          setCompareB(data[1].slug);
        }
        setIsLoading(false);
      });
  }, []);

  const tierA = tiers.find(t => t.slug === compareA);
  const tierB = tiers.find(t => t.slug === compareB);

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary font-sans pb-20">
      {/* Header */}
      <header className="h-20 lg:h-24 bg-white/80 backdrop-blur-md border-b border-border-subtle sticky top-0 z-50 px-6 lg:px-12 flex items-center justify-between">
        <div className="flex items-center gap-4 lg:gap-8">
           <button 
             onClick={() => navigate('/login')}
             className="w-10 h-10 border border-zinc-200 rounded-xl flex items-center justify-center hover:bg-zinc-50 transition-colors"
           >
             <ChevronLeft size={20} />
           </button>
           <h1 className="font-black text-xl lg:text-2xl uppercase italic tracking-tighter">Planos iLeve</h1>
        </div>
        <button 
          onClick={() => navigate('/login')}
          className="px-6 py-2.5 bg-black text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:scale-105 transition-transform"
        >
          Experimentar Agora
        </button>
      </header>

      <main className="p-6 lg:p-12 max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl lg:text-6xl font-black uppercase italic tracking-tighter mb-4">Escolhe o teu nível de foco</h2>
          <p className="text-text-secondary font-medium text-lg lg:text-xl max-w-2xl mx-auto">Desde sessões individuais até operações de missão para empresas globais.</p>
        </div>

        {/* Vertical Tiers Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-24">
           {/* Individual Section */}
           <div className="space-y-6">
              <div className="flex items-center gap-3 px-2">
                 <User className="text-primary" />
                 <h3 className="font-black uppercase tracking-widest text-sm">Individual</h3>
              </div>
              <div className="grid grid-cols-1 gap-4">
                 {tiers.filter(t => t.account_type === 'INDIVIDUAL').map(t => (
                   <TierCard key={t.id} tier={t} />
                 ))}
              </div>
           </div>

           {/* Corporate Section */}
           <div className="space-y-6">
              <div className="flex items-center gap-3 px-2">
                 <Building2 className="text-blue-500" />
                 <h3 className="font-black uppercase tracking-widest text-sm">Empresarial</h3>
              </div>
              <div className="grid grid-cols-1 gap-4">
                 {tiers.filter(t => t.account_type === 'COMPANY').map(t => (
                   <TierCard key={t.id} tier={t} />
                 ))}
              </div>
           </div>
        </div>

        {/* Comparison Tool */}
        <section className="bg-white border border-border-subtle rounded-[40px] p-8 lg:p-16 shadow-2xl shadow-black/5 overflow-hidden">
           <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
              <div>
                <h3 className="text-3xl font-black uppercase italic tracking-tighter">Comparador de Performance</h3>
                <p className="text-text-secondary text-sm font-medium mt-1">Análise detalhada entre dois níveis de acesso.</p>
              </div>
              
              <div className="flex items-center gap-4 w-full md:w-auto">
                 <select 
                   value={compareA || ''} 
                   onChange={(e) => setCompareA(e.target.value)}
                   className="flex-1 md:w-48 bg-bg-primary border border-border-subtle rounded-xl px-4 py-3 text-xs font-bold font-mono outline-none"
                 >
                   {tiers.map(t => <option key={t.id} value={t.slug}>{t.name}</option>)}
                 </select>
                 <span className="font-black text-xs text-zinc-300 italic">VS</span>
                 <select 
                   value={compareB || ''} 
                   onChange={(e) => setCompareB(e.target.value)}
                   className="flex-1 md:w-48 bg-bg-primary border border-border-subtle rounded-xl px-4 py-3 text-xs font-bold font-mono outline-none"
                 >
                   {tiers.map(t => <option key={t.id} value={t.slug}>{t.name}</option>)}
                 </select>
              </div>
           </div>

           {tierA && tierB && (
             <div className="space-y-8">
                <CompareRow 
                  label="Timers Individuais" 
                  valA={tierA.timer_limit === 0 ? 'Ilimitado' : tierA.timer_limit} 
                  valB={tierB.timer_limit === 0 ? 'Ilimitado' : tierB.timer_limit} 
                />
                <CompareRow 
                  label="Grupos de Trabalho" 
                  valA={tierA.has_groups ? (tierA.group_limit === 0 ? 'Ilimitado' : tierA.group_limit) : 'Não Disponível'} 
                  valB={tierB.has_groups ? (tierB.group_limit === 0 ? 'Ilimitado' : tierB.group_limit) : 'Não Disponível'} 
                  highlight={tierA.has_groups !== tierB.has_groups}
                />
                <CompareRow 
                  label="Participantes p/ Grupo" 
                  valA={tierA.participant_limit} 
                  valB={tierB.participant_limit} 
                />
                <CompareRow 
                  label="Missões Estruturadas" 
                  valA={tierA.has_missions ? (tierA.mission_limit === 0 ? 'Ilimitado' : tierA.mission_limit) : <X size={16} className="text-red-400" />} 
                  valB={tierB.has_missions ? (tierB.mission_limit === 0 ? 'Ilimitado' : tierB.mission_limit) : <X size={16} className="text-red-400" />} 
                  highlight={tierA.has_missions !== tierB.has_missions}
                />
                <CompareRow 
                  label="Restrição de Estrutura" 
                  valA={tierA.restrict_modifications ? <ShieldCheck size={20} className="text-emerald-500" /> : 'Flexível'} 
                  valB={tierB.restrict_modifications ? <ShieldCheck size={20} className="text-emerald-500" /> : 'Flexível'} 
                />
                <CompareRow 
                  label="Dashboard de BI" 
                  valA={tierA.account_type === 'COMPANY' ? <Check size={20} className="text-blue-500" /> : <X size={16} className="text-red-400" />} 
                  valB={tierB.account_type === 'COMPANY' ? <Check size={20} className="text-blue-500" /> : <X size={16} className="text-red-400" />} 
                />
             </div>
           )}
        </section>
      </main>
    </div>
  );
};

const TierCard: React.FC<{ tier: Tier }> = ({ tier }) => (
  <div className="p-8 bg-white border border-border-subtle rounded-3xl group hover:border-black transition-all hover:translate-x-1">
    <div className="flex justify-between items-start mb-6">
      <div 
        className="w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-lg"
        style={{ backgroundColor: tier.icon_color || '#000' }}
      >
        {tier.account_type === 'COMPANY' ? <Building2 size={24} /> : <Zap size={24} />}
      </div>
      <span className="text-[10px] font-black uppercase tracking-widest bg-bg-primary px-3 py-1 rounded-full">{tier.slug}</span>
    </div>
    <h4 className="text-2xl font-black uppercase italic tracking-tighter mb-2">{tier.name}</h4>
    <p className="text-text-secondary text-sm font-medium mb-6 line-clamp-2">{tier.description}</p>
    
    <div className="space-y-3 mb-8">
       <FeatureItem label={`Até ${tier.participant_limit === 0 ? '∞' : tier.participant_limit} participantes`} active={true} />
       <FeatureItem label="Sincronização Cloud" active={true} />
       <FeatureItem label="Missões" active={tier.has_missions} />
       <FeatureItem label="Controlo de Grupo" active={tier.has_groups} />
    </div>

    <button className="w-full py-4 bg-bg-primary group-hover:bg-black text-black group-hover:text-white rounded-2xl font-black uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2">
      Seleccionar <ArrowRight size={14} />
    </button>
  </div>
);

const FeatureItem = ({ label, active }: { label: string; active: boolean }) => (
  <div className={cn("flex items-center gap-3 text-xs font-bold", active ? "text-zinc-900" : "text-zinc-300")}>
     {active ? <Check size={14} className="text-emerald-500" /> : <X size={14} />}
     {label}
  </div>
);

const CompareRow: React.FC<any> = ({ label, valA, valB, highlight }) => (
  <div className={cn("grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-zinc-100 pb-4", highlight && "bg-primary/5 -mx-4 px-4 py-4 rounded-xl border-b-0")}>
    <div className="text-[10px] uppercase font-black tracking-widest text-text-secondary italic">{label}</div>
    <div className="font-black text-sm text-zinc-900">{valA}</div>
    <div className="font-black text-sm text-zinc-900">{valB}</div>
  </div>
);
