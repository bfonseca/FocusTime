
import React from 'react';
import { motion } from 'motion/react';
import { 
  Timer, ArrowRight, Chrome, Globe, PlayCircle, Users, Layers, Play,
  FileEdit, LayoutDashboard, Target, Zap, Shield, Cpu, Activity, Search
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { SEOHelmet } from '../components/SEOHelmet';
import { MainLayout } from '../components/MainLayout';
import { EditableText } from '../components/EditableText';

export function Landing() {
  const { user, setAuthModalOpen } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();

  return (
    <MainLayout showSidebar={false}>
      <div className="bg-transparent text-white font-sans selection:bg-neon-blue selection:text-white h-full overflow-hidden">
        <SEOHelmet 
          titleKey="seo_login_title" 
          descriptionKey="seo_login_desc" 
          defaultTitle="FocusTime - Deep Work Protocol"
        />

        {/* Hero Section */}
        <main className="relative pt-20 pb-20 px-0 overflow-hidden">
          {/* Abstract Background Effects */}
          <div className="absolute top-[20%] left-0 w-96 h-96 bg-neon-blue/5 blur-[120px] rounded-full pointer-events-none" />

          <div className="max-w-7xl mx-auto text-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <span className="inline-block px-4 py-1.5 bg-white/5 border border-white/10 rounded-full text-[10px] font-black uppercase tracking-[0.3em] text-neon-blue mb-8 italic">
                <EditableText tKey="landing_sys_protocol" />
              </span>
              <h1 className="text-5xl lg:text-8xl font-black italic tracking-tighter leading-[0.9] mb-8">
                <span className="block text-white"><EditableText tKey="landing_hero_title_1" /></span>
                <span className="block text-neon-flow"><EditableText tKey="landing_hero_title_2" /></span>
              </h1>
              <p className="max-w-2xl mx-auto text-[#94a3b8] text-lg lg:text-xl font-medium leading-relaxed mb-12 italic">
                <EditableText tKey="landing_hero_subtitle" />
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                 {user ? (
                   <button className="btn-mission min-w-[240px] text-lg uppercase h-16 shadow-[0_0_30px_rgba(147,51,234,0.4)]" onClick={() => navigate('/dashboard')}>
                     <LayoutDashboard size={24} /> {t('nav_go_dashboard')}
                   </button>
                 ) : (
                   <button className="btn-mission min-w-[240px] text-lg uppercase h-16 shadow-[0_0_30px_rgba(147,51,234,0.4)]" onClick={() => setAuthModalOpen(true)}>
                     <Zap size={24} /> <EditableText tKey="landing_start_protocol" />
                   </button>
                 )}
                 <button className="btn-control h-16 px-10 text-lg uppercase group" onClick={() => navigate('/demo')}>
                   <Play size={24} className="text-neon-blue group-hover:scale-110 transition-transform" /> <EditableText tKey="landing_demo_mode" />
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
                  <div className="text-[8px] font-black uppercase tracking-widest text-[#94a3b8] mt-2"><EditableText tKey="landing_sync_success_rate" /></div>
               </div>

               <div className="absolute -bottom-12 -right-12 w-72 h-48 flow-card p-6 rotate-[8deg] hidden lg:block border-neon-purple/20">
                  <div className="flex items-center justify-between mb-4">
                     <span className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]"><EditableText tKey="landing_binaural_feed" /></span>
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
               <h2 className="text-5xl lg:text-7xl font-black mb-8 uppercase italic tracking-tighter leading-none"><EditableText tKey="landing_nerve_center_title" /><br/><span className="text-neon-flow"><EditableText tKey="landing_nerve_center_subtitle" /></span></h2>
               <p className="text-[#94a3b8] text-lg italic leading-relaxed mb-10 max-w-md">
                 <EditableText tKey="landing_nerve_center_desc" />
               </p>
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flow-card p-5">
                     <div className="text-[#94a3b8] text-[9px] font-black uppercase tracking-widest mb-2 italic"><EditableText tKey="landing_connected_nodes" /></div>
                     <div className="text-3xl font-mono font-black italic">1,248</div>
                     <div className="w-full h-1 bg-zinc-900 mt-3 rounded-full overflow-hidden">
                        <div className="h-full w-2/3 bg-neon-emerald" />
                     </div>
                  </div>
                  <div className="flow-card p-5">
                     <div className="text-[#94a3b8] text-[9px] font-black uppercase tracking-widest mb-2 italic"><EditableText tKey="landing_global_focus_time" /></div>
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
                      <span className="text-[10px] font-mono font-black uppercase tracking-[0.2em] text-[#94a3b8]"><EditableText tKey="landing_nerve_stream" /></span>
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
      </div>
    </MainLayout>
  );
}

