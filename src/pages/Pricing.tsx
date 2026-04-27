
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Check, X, ChevronLeft, Building2, User, 
  ArrowRight, ShieldCheck, Zap, Layers, BarChart3, Loader2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import { useI18n } from '../lib/i18n';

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
  price: number;
  price_monthly: number;
  price_annual: number;
  icon_color?: string;
}

export const Pricing = () => {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'INDIVIDUAL' | 'COMPANY'>('INDIVIDUAL');
  const [periodicity, setPeriodicity] = useState<'MONTHLY' | 'ANNUAL'>('ANNUAL');
  const [compareA, setCompareA] = useState<string | null>(null);
  const [compareB, setCompareB] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/tiers')
      .then(async res => {
        const contentType = res.headers.get('content-type');
        if (!res.ok || !contentType || !contentType.includes('application/json')) {
          const text = await res.text();
          console.error('Non-JSON response from /api/tiers:', text.substring(0, 100));
          throw new Error(t('pricing_load_error') || 'Erro ao carregar planos');
        }
        return res.json();
      })
      .then(data => {
        setTiers(data);
        if (data.length >= 2) {
          setCompareA(data[0].slug);
          setCompareB(data[1].slug);
        }
      })
      .catch(err => {
        console.error('Fetch error:', err);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [t]);

  const tierA = tiers.find(t => t.slug === compareA);
  const tierB = tiers.find(t => t.slug === compareB);

  const handleSelectPlan = (tier: any) => {
    navigate('/login', { 
      state: { 
        register: true, 
        selectedTier: tier.slug, 
        selectedType: tier.account_type, 
        selectedPeriodicity: periodicity 
      } 
    });
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans pb-20">
      {/* Header */}
      <header className="h-20 lg:h-24 bg-white/80 backdrop-blur-md border-b border-zinc-100 sticky top-0 z-50 px-6 lg:px-12 flex items-center justify-between">
        <div className="flex items-center gap-4 lg:gap-8">
           <button 
             onClick={() => navigate('/login')}
             className="w-10 h-10 border border-zinc-200 rounded-xl flex items-center justify-center hover:bg-zinc-50 transition-colors"
           >
             <ChevronLeft size={20} />
           </button>
           <h1 className="font-black text-xl lg:text-2xl uppercase italic tracking-tighter">{t('pricing_header_title')}</h1>
        </div>
        <button 
          onClick={() => navigate('/login', { state: { register: true } })}
          className="px-6 py-3 bg-black text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:scale-105 transition-transform"
        >
          {t('pricing_try_now')}
        </button>
      </header>

      <main className="p-6 lg:p-12 max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-4xl lg:text-6xl font-black uppercase italic tracking-tighter mb-4">{t('pricing_hero_title')}</h2>
          <p className="text-zinc-500 font-medium text-lg lg:text-xl max-w-2xl mx-auto">{t('pricing_hero_subtitle')}</p>
        </div>

        {/* View Mode and Periodicity Toggle */}
        <div className="flex flex-col items-center gap-8 mb-16">
          <div className="p-1.5 bg-zinc-100 rounded-[24px] border border-zinc-200 flex shadow-inner">
            <button 
              onClick={() => setViewMode('INDIVIDUAL')}
              className={cn(
                "px-8 py-3 rounded-[18px] text-[10px] font-black uppercase tracking-widest transition-all",
                viewMode === 'INDIVIDUAL' ? "bg-white text-black shadow-lg" : "text-zinc-400 hover:text-zinc-600"
              )}
            >
              {t('pricing_tab_individual')}
            </button>
            <button 
              onClick={() => setViewMode('COMPANY')}
              className={cn(
                "px-8 py-3 rounded-[18px] text-[10px] font-black uppercase tracking-widest transition-all",
                viewMode === 'COMPANY' ? "bg-white text-black shadow-lg" : "text-zinc-400 hover:text-zinc-600"
              )}
            >
              {t('pricing_tab_company')}
            </button>
          </div>

          <div className="flex items-center gap-4">
             <span className={cn("text-[10px] font-black uppercase tracking-widest transition-colors", periodicity === 'MONTHLY' ? "text-black" : "text-zinc-400")}>Mensal</span>
             <button 
               onClick={() => setPeriodicity(periodicity === 'MONTHLY' ? 'ANNUAL' : 'MONTHLY')}
               className="w-12 h-6 bg-zinc-200 rounded-full relative p-1 transition-colors"
             >
                <motion.div 
                  animate={{ x: periodicity === 'ANNUAL' ? 24 : 0 }}
                  className="w-4 h-4 bg-black rounded-full"
                />
             </button>
             <span className={cn("text-[10px] font-black uppercase tracking-widest transition-colors", periodicity === 'ANNUAL' ? "text-black" : "text-zinc-400")}>Anual (Desconto🔥)</span>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center p-12">
            <Loader2 className="animate-spin text-zinc-300" size={48} />
          </div>
        ) : (
          <div className="overflow-hidden mb-24 min-h-[400px] flex items-center justify-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={viewMode}
                initial={{ x: viewMode === 'INDIVIDUAL' ? -50 : 50, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: viewMode === 'INDIVIDUAL' ? 50 : -50, opacity: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="w-full"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 justify-center max-w-5xl mx-auto">
                  {tiers.filter(t => t.account_type === viewMode).map(tier => (
                    <TierCard key={tier.id} tier={tier} periodicity={periodicity} onSelect={() => handleSelectPlan(tier)} />
                  ))}
                  {tiers.filter(t => t.account_type === viewMode).length === 0 && (
                    <div className="col-span-full p-12 text-center text-zinc-400 text-xs italic">
                      {t('pricing_no_plans')}
                    </div>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        {/* Comparison Tool */}
        <section className="bg-white border border-zinc-100 rounded-[40px] p-8 lg:p-16 shadow-2xl shadow-black/5 overflow-hidden">
           <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
              <div>
                <h3 className="text-3xl font-black uppercase italic tracking-tighter">{t('pricing_compare_title')}</h3>
                <p className="text-text-secondary text-sm font-medium mt-1">{t('pricing_compare_subtitle')}</p>
              </div>
              
              <div className="flex items-center gap-4 w-full md:w-auto">
                 <select 
                   value={compareA || ''} 
                   onChange={(e) => setCompareA(e.target.value)}
                   className="flex-1 md:w-48 bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-[10px] font-black uppercase tracking-widest outline-none appearance-none cursor-pointer hover:bg-zinc-100 transition-colors"
                 >
                   {tiers.map(t => <option key={t.id} value={t.slug}>{t.slug}</option>)}
                 </select>
                 <span className="font-black text-xs text-zinc-300 italic">VS</span>
                 <select 
                   value={compareB || ''} 
                   onChange={(e) => setCompareB(e.target.value)}
                   className="flex-1 md:w-48 bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-[10px] font-black uppercase tracking-widest outline-none appearance-none cursor-pointer hover:bg-zinc-100 transition-colors"
                 >
                   {tiers.map(t => <option key={t.id} value={t.slug}>{t.slug}</option>)}
                 </select>
              </div>
           </div>

           {tierA && tierB && (
             <div className="space-y-8">
                <CompareRow 
                  label={t('pricing_compare_investment')} 
                  valA={`${tierA.price}€ /mês`} 
                  valB={`${tierB.price}€ /mês`} 
                  highlight={true}
                />
                <CompareRow 
                  label={t('pricing_compare_timers')} 
                  valA={tierA.timer_limit === 0 ? t('pricing_unlimited') : tierA.timer_limit} 
                  valB={tierB.timer_limit === 0 ? t('pricing_unlimited') : tierB.timer_limit} 
                />
                <CompareRow 
                  label={t('pricing_compare_groups')} 
                  valA={tierA.has_groups ? (tierA.group_limit === 0 ? t('pricing_unlimited') : tierA.group_limit) : t('pricing_not_available')} 
                  valB={tierB.has_groups ? (tierB.group_limit === 0 ? t('pricing_unlimited') : tierB.group_limit) : t('pricing_not_available')} 
                  highlight={tierA.has_groups !== tierB.has_groups}
                />
                <CompareRow 
                  label={t('pricing_compare_participants')} 
                  valA={tierA.participant_limit} 
                  valB={tierB.participant_limit} 
                />
                <CompareRow 
                  label={t('pricing_compare_missions')} 
                  valA={tierA.has_missions ? (tierA.mission_limit === 0 ? t('pricing_unlimited') : tierA.mission_limit) : <X size={16} className="text-red-400" />} 
                  valB={tierB.has_missions ? (tierB.mission_limit === 0 ? t('pricing_unlimited') : tierB.mission_limit) : <X size={16} className="text-red-400" />} 
                  highlight={tierA.has_missions !== tierB.has_missions}
                />
                <CompareRow 
                  label={t('pricing_compare_restriction')} 
                  valA={tierA.restrict_modifications ? <ShieldCheck size={20} className="text-emerald-500" /> : t('pricing_flexible')} 
                  valB={tierB.restrict_modifications ? <ShieldCheck size={20} className="text-emerald-500" /> : t('pricing_flexible')} 
                />
                <CompareRow 
                  label={t('pricing_compare_bi')} 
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

const TierCard: React.FC<{ tier: Tier; periodicity: 'MONTHLY' | 'ANNUAL'; onSelect: () => void }> = ({ tier, periodicity, onSelect }) => {
  const { t } = useI18n();
  const isAnnual = periodicity === 'ANNUAL';
  const displayPrice = isAnnual ? tier.price_annual : tier.price_monthly;
  const isFree = tier.slug === 'FREE' || tier.slug === 'GRATUITO' || (tier.price_monthly === 0 && tier.price_annual === 0);

  return (
    <div className="p-8 bg-white border border-zinc-100 rounded-3xl group hover:border-black transition-all hover:translate-x-1 shadow-xl shadow-black/5 flex flex-col h-full">
      <div className="flex justify-between items-start mb-6">
        <div 
          className="w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-lg"
          style={{ backgroundColor: tier.icon_color || '#000' }}
        >
          {tier.account_type === 'COMPANY' ? <Building2 size={24} /> : <Zap size={24} />}
        </div>
        <div className="text-right">
          {!isFree ? (
            <>
              <div className="text-3xl font-black italic tracking-tighter transition-all">{displayPrice}€<span className="text-xs ml-1">/mês*</span></div>
              {isAnnual && tier.price_monthly > displayPrice && (
                <div className="text-sm font-black text-red-500 line-through opacity-60">
                  {tier.price_monthly}€
                </div>
              )}
              {isAnnual && (
                <div className="text-[8px] font-black uppercase text-zinc-400 tracking-widest mt-1">
                  *Valor total por ano ({(tier.price_annual * 12).toFixed(2)}€)
                </div>
              )}
            </>
          ) : (
            <div className="text-2xl font-black italic tracking-tighter uppercase">{t('pricing_free') || 'Grátis'}</div>
          )}
        </div>
      </div>
      
      <div className="flex-1">
        <h4 className="text-2xl font-black uppercase italic tracking-tighter mb-2">{tier.name || t('tier_personalized')}</h4>
        <p className="text-zinc-500 text-sm font-medium mb-6 line-clamp-2">{tier.description || t('tier_no_description')}</p>
        
        <div className="space-y-3 mb-8">
           <FeatureItem label={t('participant_limit_label', { count: tier.participant_limit === 0 ? '∞' : tier.participant_limit })} active={true} />
           <FeatureItem label={`${tier.timer_limit === 0 ? t('pricing_unlimited') : tier.timer_limit} Timers`} active={true} />
           <FeatureItem label={t('sidebar_missions') || "Missões"} active={tier.has_missions} />
           <FeatureItem label={t('group_control') || "Controlo de Grupo"} active={tier.has_groups} />
        </div>
      </div>

      <button 
        onClick={onSelect}
        className="w-full py-4 bg-zinc-50 group-hover:bg-black text-black group-hover:text-white rounded-2xl font-black uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2"
      >
        {t('pricing_select')} <ArrowRight size={14} />
      </button>
    </div>
  );
};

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
