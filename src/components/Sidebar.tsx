
import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Zap, Activity, Users, Settings, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
  { icon: Zap, label: 'Missions', path: '/missions' },
  { icon: Activity, label: 'Nerve Center', path: '/admin-panel' },
  { icon: Users, label: 'Sync Groups', path: '/groups' },
  { icon: Settings, label: 'System Config', path: '/account' },
];

export function Sidebar() {
  return (
    <aside className="fixed left-0 top-[64px] bottom-0 w-64 bg-abyss border-r border-white/5 hidden lg:flex flex-col p-4 z-40" id="desktop-sidebar">
      <div className="space-y-2 mt-4">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => cn(
              "flex items-center justify-between group px-4 py-3 rounded-xl transition-all duration-300",
              isActive 
                ? "bg-white/5 text-white border border-white/10 shadow-[0_0_20px_rgba(255,255,255,0.02)]" 
                : "text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.02]"
            )}
          >
            <div className="flex items-center gap-3">
              <item.icon size={18} className={cn(
                "transition-colors",
                "group-hover:text-neon-blue"
              )} />
              <span className="text-[11px] font-black uppercase tracking-[0.2em]">{item.label}</span>
            </div>
            <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
          </NavLink>
        ))}
      </div>

      <div className="mt-auto p-4">
        <div className="bg-neon-flow/5 border border-neon-flow/10 rounded-2xl p-4 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-2 opacity-10">
            <Zap size={40} />
          </div>
          <p className="text-[9px] font-black uppercase tracking-widest text-[#94a3b8] mb-1">Status</p>
          <p className="text-[10px] font-mono text-white">CPU_LOAD: 12%</p>
          <div className="w-full h-1 bg-white/5 rounded-full mt-2 overflow-hidden">
            <div className="w-1/3 h-full bg-neon-flow" />
          </div>
        </div>
      </div>
    </aside>
  );
}
