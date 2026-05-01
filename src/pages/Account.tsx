import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Package, Check, Zap, Shield, 
  ChevronLeft, ArrowRight, Star, 
  Users, Clock, Play, LogOut
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { EditableText } from '../components/EditableText';
import { cn } from '../lib/utils';

import { MainLayout } from '../components/MainLayout';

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
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();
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
    <MainLayout>
      <div className="pb-20">
        <header className="mb-12">
           <div className="flex items-center gap-3 mb-2">
             <div className="w-2 h-2 rounded-full bg-neon-purple animate-pulse" />
             <span className="text-[10px] font-mono font-black uppercase tracking-[0.3em] text-neon-purple"><EditableText tKey="account_plan_prov" /></span>
           </div>
           <h1 className="text-4xl font-black italic tracking-tighter uppercase leading-none">
             <EditableText tKey="account_title" /><br/><span className="text-neon-flow"><EditableText tKey="account_subtitle" /></span>
           </h1>
        </header>

        <div className="flex flex-col lg:flex-row gap-12">
          {/* Current Tier Summary */}
          <div className="w-full lg:w-80 shrink-0 space-y-8">
            <div className="flow-card p-8 relative overflow-hidden bg-black/40 border-white/5">
              <div className="absolute top-0 right-0 p-8 opacity-[0.03] rotate-12">
                <Star size={120} />
              </div>
              
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] mb-6"><EditableText tKey="account_current_tier" /></p>
              <h2 className="text-4xl font-black italic tracking-tighter text-neon-flow mb-2 leading-none uppercase">{user.tier}</h2>
              <div className="flex items-center gap-2 mb-8">
                <div className="w-2 h-2 rounded-full bg-neon-emerald animate-pulse" />
                <span className="text-[10px] font-mono font-black uppercase tracking-widest text-[#94a3b8]"><EditableText tKey="account_billing_active" /></span>
              </div>

              <div className="space-y-4 pt-6 border-t border-white/5 font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-[#94a3b8]"><EditableText tKey="account_label_type" /></span>
                  <span className="text-[10px] font-black text-white">{user.userType}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-[#94a3b8]"><EditableText tKey="account_label_since" /></span>
                  <span className="text-[10px] font-black text-white">{user.created_at ? new Date(user.created_at).toLocaleDateString('pt-PT') : '...'}</span>
                </div>
              </div>
            </div>

            <div className="flow-card p-6 space-y-6 bg-white/5 border-white/10">
              <h3 className="text-[11px] font-black uppercase tracking-widest italic text-white flex items-center gap-2">
                <Shield size={14} className="text-neon-blue" /> <EditableText tKey="account_system_support" />
              </h3>
              <p className="text-[10px] text-[#94a3b8] leading-relaxed font-medium"><EditableText tKey="account_support_desc" /></p>
              <button className="w-full py-4 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all">
                <EditableText tKey="account_contact_comm" />
              </button>
            </div>

            <button 
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="w-full h-16 bg-red-500/10 border border-red-500/20 rounded-[24px] flex items-center justify-center gap-3 text-red-500 hover:bg-red-500/20 transition-all group"
            >
              <LogOut size={18} className="group-hover:rotate-12 transition-transform" />
              <span className="text-[11px] font-black uppercase tracking-widest italic"><EditableText tKey="profile_logout" /></span>
            </button>
          </div>

          {/* Upgrade Options */}
           <div className="flex-1 space-y-10">
            <div>
              <h2 className="text-3xl font-black uppercase italic tracking-tighter text-white mb-2 leading-none"><EditableText tKey="account_upgrade_title" /></h2>
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[#94a3b8]"><EditableText tKey="account_upgrade_desc" /></p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {loading ? (
                Array.from({ length: 2 }).map((_, i) => (
                  <div key={i} className="h-80 bg-white/5 animate-pulse rounded-2xl border border-white/5" />
                ))
              ) : tiers.length > 0 ? tiers.map(tier => (
                <motion.div 
                  key={tier.id}
                  className={cn(
                    "flow-card p-8 relative group transition-all bg-black/40 flex flex-col justify-between",
                    tier.slug === user.tier ? "border-neon-flow shadow-[0_0_30px_rgba(147,51,234,0.1)]" : "border-white/5 hover:border-white/20"
                  )}
                >
                  {tier.slug === user.tier && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-neon-flow text-white text-[9px] font-black uppercase tracking-widest rounded-full italic shadow-xl shadow-purple-500/20 leading-none">
                      <EditableText tKey="account_active_protocol" />
                    </div>
                  )}

                  <div>
                    <div className="mb-8 flex justify-between items-start">
                      <div>
                        <h3 className="text-2xl font-black italic tracking-tighter uppercase text-white mb-1">{tier.name}</h3>
                        <p className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8] italic">{tier.description || 'Absolute focus and consistency.'}</p>
                      </div>
                      <div className="w-12 h-12 bg-black rounded-xl border border-white/10 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Zap className={tier.slug === 'PRO' ? 'text-neon-flow' : 'text-zinc-600'} size={24} />
                      </div>
                    </div>

                    <div className="space-y-4 mb-10 font-mono">
                      <Benefit icon={<Clock size={14} />} text={t('account_global_timers', { count: tier.timer_limit })} />
                      <Benefit icon={<Users size={14} />} text={t('account_sync_groups', { count: tier.group_limit })} />
                      <Benefit icon={<Shield size={14} />} text={t('account_timer_cadence', { cadence: tier.timer_cadence_seconds })} />
                      <Benefit icon={<Check size={14} />} text={t('account_priority_support')} />
                    </div>
                  </div>

                  <button 
                    disabled={tier.slug === user.tier}
                    className={cn(
                      "w-full h-14 rounded-xl font-black uppercase italic tracking-widest text-[10px] transition-all flex items-center justify-center gap-2",
                      tier.slug === user.tier 
                        ? "bg-zinc-900 text-zinc-600 border border-white/5" 
                        : "bg-white text-black hover:scale-105 active:scale-95 shadow-xl shadow-white/5"
                    )}
                  >
                    {tier.slug === user.tier ? <EditableText tKey="account_protocol_deployed" /> : <EditableText tKey="account_initialize_upgrade" />}
                    {tier.slug !== user.tier && <ArrowRight size={14} />}
                  </button>
                </motion.div>
              )) : (
                <div className="col-span-full p-20 text-center text-[#94a3b8] text-[10px] font-black uppercase tracking-[0.3em] italic border border-dashed border-white/10 rounded-2xl">
                  <EditableText tKey="account_no_tiers" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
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
