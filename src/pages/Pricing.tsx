
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Check, X, ChevronLeft, Building2, User, 
  ArrowRight, ShieldCheck, Zap, Layers, BarChart3, Loader2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import { useI18n } from '../lib/i18n';
import { UserNav } from '../components/UserNav';
import { EditableText } from '../components/EditableText';
import { MainLayout } from '../components/MainLayout';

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
  price_yearly: number;
  icon_color?: string;
}

export const Pricing = () => {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'INDIVIDUAL' | 'COMPANY'>('INDIVIDUAL');
  const [compareA, setCompareA] = useState<string | null>(null);
  const [compareB, setCompareB] = useState<string | null>(null);

  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');

  useEffect(() => {
    fetch('/api/tiers')
      .then(async res => {
        const contentType = res.headers.get("content-type");
        if (!res.ok) {
          if (contentType && contentType.includes("application/json")) {
            const errorData = await res.json();
            throw new Error(errorData.error || errorData.message || (t('pricing_load_error') as string));
          }
          throw new Error(`HTTP Error ${res.status}: ${t('pricing_load_error')}`);
        }
        if (!contentType || !contentType.includes("application/json")) {
          throw new Error("Invalid server response (Expected JSON)");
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

  return (
    <MainLayout showSidebar={false}>
      <div className="min-h-screen text-white font-sans pb-20">
        <header className="mb-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <button 
              onClick={() => navigate(-1)}
              className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/10 transition-colors text-zinc-400 hover:text-white"
            >
              <ChevronLeft size={20} />
            </button>
            <div>
              <h1 className="text-xl font-black uppercase tracking-widest italic text-white flex items-center gap-3 leading-none">
                <EditableText tKey="sidebar_subscription" /> <span className="text-[10px] text-neon-blue font-bold tracking-tighter not-italic bg-neon-blue/10 px-2 py-0.5 border border-neon-blue/20 rounded"><EditableText tKey="pricing_badge_models_sla" /></span>
              </h1>
              <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-1"><EditableText tKey="pricing_infra_hierarchy" /></p>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl lg:text-7xl font-black italic tracking-tighter uppercase mb-4"><EditableText tKey="pricing_hero_title" /></h2>
            <p className="text-[#94a3b8] font-medium text-lg lg:text-xl max-w-2xl mx-auto"><EditableText tKey="pricing_hero_subtitle" /></p>
          </div>

          {/* View Mode Toggle */}
          <div className="flex flex-col items-center gap-6 mb-16">
            <div className="p-1.5 bg-black/40 rounded-[24px] border border-white/5 flex shadow-inner">
              <button 
                onClick={() => setViewMode('INDIVIDUAL')}
                className={cn(
                  "px-8 py-3 rounded-[18px] text-[10px] font-black uppercase tracking-widest transition-all",
                  viewMode === 'INDIVIDUAL' ? "bg-white text-black shadow-lg" : "text-zinc-500 hover:text-white"
                )}
              >
                <EditableText tKey="pricing_tab_individual" />
              </button>
              <button 
                onClick={() => setViewMode('COMPANY')}
                className={cn(
                  "px-8 py-3 rounded-[18px] text-[10px] font-black uppercase tracking-widest transition-all",
                  viewMode === 'COMPANY' ? "bg-white text-black shadow-lg" : "text-zinc-500 hover:text-white"
                )}
              >
                <EditableText tKey="pricing_tab_company" />
              </button>
            </div>
            
            <div className="flex items-center gap-4 text-[10px] font-black uppercase tracking-widest text-zinc-500 italic">
               <span className={cn("transition-colors", billingCycle === 'MONTHLY' && "text-white")}>
                 {t('tier_pricing_monthly') || 'Monthly'}
               </span>
               <button 
                 onClick={() => setBillingCycle(b => b === 'MONTHLY' ? 'YEARLY' : 'MONTHLY')}
                 className="relative w-12 h-6 bg-zinc-800 rounded-full border border-white/10 transition-colors hover:border-white/20"
               >
                 <div className={cn(
                   "absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-neon-blue rounded-full transition-all shadow-[0_0_10px_rgba(59,130,246,0.5)]",
                   billingCycle === 'MONTHLY' ? "left-1" : "left-7"
                 )} />
               </button>
               <span className={cn("transition-colors flex items-center gap-2", billingCycle === 'YEARLY' && "text-white")}>
                 {t('tier_pricing_yearly') || 'Yearly'} <span className="bg-neon-emerald/20 text-neon-emerald px-2 py-0.5 rounded text-[8px] border border-neon-emerald/30">-20%</span>
               </span>
            </div>
          </div>

          {isLoading ? (
            <div className="flex justify-center p-12">
              <Loader2 className="animate-spin text-neon-blue" size={48} />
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
                      <TierCard key={tier.id} tier={tier} billingCycle={billingCycle} />
                    ))}
                    {tiers.filter(t => t.account_type === viewMode).length === 0 && (
                      <div className="col-span-full p-12 text-center text-zinc-500 text-xs italic">
                        {t('pricing_no_plans')}
                      </div>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          )}

          {/* Comparison Tool */}
          <section className="bg-black/40 border border-white/5 rounded-[40px] p-8 lg:p-16 shadow-2xl relative overflow-hidden group">
             <div className="absolute top-0 right-0 w-64 h-64 bg-neon-blue/5 blur-[100px] pointer-events-none group-hover:bg-neon-blue/10 transition-colors" />
             
             <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12 relative z-10">
                <div>
                  <h3 className="text-3xl font-black uppercase italic tracking-tighter text-white"><EditableText tKey="pricing_compare_title" /></h3>
                  <p className="text-zinc-500 text-xs font-black uppercase tracking-widest mt-1"><EditableText tKey="pricing_compare_subtitle" /></p>
                </div>
                
                <div className="flex items-center gap-4 w-full md:w-auto">
                   <select 
                     value={compareA || ''} 
                     onChange={(e) => setCompareA(e.target.value)}
                     className="flex-1 md:w-48 bg-black border border-white/10 rounded-xl px-4 py-3 text-[10px] font-black uppercase tracking-widest outline-none appearance-none cursor-pointer hover:border-white/20 transition-colors text-white"
                   >
                     {tiers.map(t => <option key={t.id} value={t.slug} className="bg-black">{t.slug}</option>)}
                   </select>
                   <EditableText tKey="compare_vs" className="font-black text-xs text-zinc-700 italic" />
                   <select 
                     value={compareB || ''} 
                     onChange={(e) => setCompareB(e.target.value)}
                     className="flex-1 md:w-48 bg-black border border-white/10 rounded-xl px-4 py-3 text-[10px] font-black uppercase tracking-widest outline-none appearance-none cursor-pointer hover:border-white/20 transition-colors text-white"
                   >
                     {tiers.map(t => <option key={t.id} value={t.slug} className="bg-black">{t.slug}</option>)}
                   </select>
                </div>
             </div>

             {tierA && tierB && (
               <div className="space-y-8 relative z-10">
                  <CompareRow 
                    label={<EditableText tKey="pricing_compare_investment" />} 
                    valA={`${tierA.price}€ /mês`} 
                    valB={`${tierB.price}€ /mês`} 
                    highlight={true}
                  />
                  <CompareRow 
                    label={<EditableText tKey="pricing_compare_timers" />} 
                    valA={tierA.timer_limit === 0 ? <EditableText tKey="pricing_unlimited" /> : tierA.timer_limit} 
                    valB={tierB.timer_limit === 0 ? <EditableText tKey="pricing_unlimited" /> : tierB.timer_limit} 
                  />
                  <CompareRow 
                    label={<EditableText tKey="pricing_compare_groups" />} 
                    valA={tierA.has_groups ? (tierA.group_limit === 0 ? <EditableText tKey="pricing_unlimited" /> : tierA.group_limit) : <EditableText tKey="pricing_not_available" />} 
                    valB={tierB.has_groups ? (tierB.group_limit === 0 ? <EditableText tKey="pricing_unlimited" /> : tierB.group_limit) : <EditableText tKey="pricing_not_available" />} 
                    highlight={tierA.has_groups !== tierB.has_groups}
                  />
                  <CompareRow 
                    label={<EditableText tKey="pricing_compare_participants" />} 
                    valA={tierA.participant_limit} 
                    valB={tierB.participant_limit} 
                  />
                  <CompareRow 
                    label={<EditableText tKey="pricing_compare_missions" />} 
                    valA={tierA.has_missions ? (tierA.mission_limit === 0 ? <EditableText tKey="pricing_unlimited" /> : tierA.mission_limit) : <X size={16} className="text-red-500" />} 
                    valB={tierB.has_missions ? (tierB.mission_limit === 0 ? <EditableText tKey="pricing_unlimited" /> : tierB.mission_limit) : <X size={16} className="text-red-500" />} 
                    highlight={tierA.has_missions !== tierB.has_missions}
                  />
                  <CompareRow 
                    label={<EditableText tKey="pricing_compare_restriction" />} 
                    valA={tierA.restrict_modifications ? <ShieldCheck size={20} className="text-neon-emerald" /> : <EditableText tKey="pricing_flexible" />} 
                    valB={tierB.restrict_modifications ? <ShieldCheck size={20} className="text-neon-emerald" /> : <EditableText tKey="pricing_flexible" />} 
                  />
                  <CompareRow 
                    label={<EditableText tKey="pricing_compare_bi" />} 
                    valA={tierA.account_type === 'COMPANY' ? <Check size={20} className="text-neon-blue" /> : <X size={16} className="text-red-500" />} 
                    valB={tierB.account_type === 'COMPANY' ? <Check size={20} className="text-neon-blue" /> : <X size={16} className="text-red-500" />} 
                  />
               </div>
             )}
          </section>
        </main>
      </div>
    </MainLayout>
  );
};

import { useAuth } from '../context/AuthContext';

const TierCard: React.FC<{ tier: Tier; billingCycle: 'MONTHLY' | 'YEARLY' }> = ({ tier, billingCycle }) => {
  const { t } = useI18n();
  const { openAuthModal } = useAuth();
  
  const displayPrice = billingCycle === 'YEARLY' ? tier.price_yearly : tier.price;
  const displayPeriod = billingCycle === 'YEARLY' ? t('tier_pricing_yearly') || 'Yearly' : t('pricing_per_month');

  const handleSelect = () => {
    openAuthModal({
      intent: 'REGISTER',
      defaultValues: {
        userType: tier.account_type,
        planId: tier.id,
        billingCycle
      }
    });
  };

  return (
    <div className="flow-card group hover:border-white/20 !p-8 border-white/5 bg-black/40 flex flex-col">
      <div className="flex justify-between items-start mb-6">
        <div 
          className="w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-lg shadow-black/50 shrink-0"
          style={{ backgroundColor: tier.icon_color || '#1f1f1f' }}
        >
          {tier.account_type === 'COMPANY' ? <Building2 size={24} /> : <Zap size={24} />}
        </div>
        <div className="text-right">
          <div className="text-2xl font-black italic tracking-tighter text-white">{displayPrice}€</div>
          <div className="text-[8px] font-black uppercase text-zinc-500 tracking-widest">{displayPeriod}</div>
        </div>
      </div>
      <h4 className="text-2xl font-black italic uppercase tracking-tighter mb-2 text-white">{tier.name || <EditableText tKey="tier_personalized" />}</h4>
      <p className="text-zinc-500 text-sm font-medium mb-6 line-clamp-2">{tier.description || <EditableText tKey="tier_no_description" />}</p>
      
      <div className="space-y-3 mb-8 flex-1">
         <FeatureItem label={<EditableText tKey="participant_limit_label" params={{ count: tier.participant_limit === 0 ? '∞' : tier.participant_limit }} />} active={true} />
         <FeatureItem label={<><EditableText tKey="pricing_value_limit" params={{ count: tier.timer_limit === 0 ? t('pricing_unlimited') : tier.timer_limit }} /> <EditableText tKey="timers_label" /></>} active={true} />
         <FeatureItem label={<EditableText tKey="sidebar_missions" />} active={tier.has_missions} />
         <FeatureItem label={<EditableText tKey="group_control" />} active={tier.has_groups} />
      </div>

      <button onClick={handleSelect} className="btn-mission w-full mt-auto !from-zinc-900 !to-zinc-900 hover:!from-neon-flow-from hover:!to-neon-flow-to !shadow-none hover:!shadow-lg !rounded-2xl transition-all">
        <EditableText tKey="pricing_select" /> <ArrowRight size={14} />
      </button>
    </div>
  );
};

const FeatureItem = ({ label, active }: { label: React.ReactNode; active: boolean }) => (
  <div className={cn("flex items-center gap-3 text-xs font-bold", active ? "text-white" : "text-zinc-700")}>
     {active ? <Check size={14} className="text-neon-emerald" /> : <X size={14} />}
     {label}
  </div>
);

const CompareRow: React.FC<any> = ({ label, valA, valB, highlight }) => (
  <div className={cn("grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-white/5 pb-4", highlight && "bg-white/[0.02] -mx-4 px-4 py-4 rounded-xl border-b-0")}>
    <div className="text-[10px] uppercase font-black tracking-widest text-zinc-500 italic">{label}</div>
    <div className="font-black text-sm text-white">{valA}</div>
    <div className="font-black text-sm text-white">{valB}</div>
  </div>
);
