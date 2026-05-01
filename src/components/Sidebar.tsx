
import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Zap, Activity, Users, Settings, ChevronRight, Menu, ChevronLeft } from 'lucide-react';
import { cn } from '../lib/utils';
import { useI18n } from '../lib/i18n';

const navItems = [
  { icon: LayoutDashboard, labelKey: 'sidebar_home', path: '/dashboard' },
  { icon: Zap, labelKey: 'sidebar_missions', path: '/missions' },
  { icon: Activity, labelKey: 'nav_administration', path: '/admin-panel' },
  { icon: Users, labelKey: 'sidebar_groups', path: '/groups' },
  { icon: Settings, labelKey: 'sidebar_settings', path: '/account' },
];

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { t } = useI18n();

  return (
    <aside 
      className={cn(
        "fixed left-0 top-[64px] bottom-0 bg-black border-r border-white/5 hidden lg:flex flex-col z-40 transition-all duration-500",
        collapsed ? "w-20" : "w-64"
      )} 
      id="desktop-sidebar"
    >
      <div className="flex justify-end p-4">
        <button 
          onClick={onToggle}
          className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-zinc-500 hover:text-white transition-all"
        >
          {collapsed ? <Menu size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      <div className="space-y-2 mt-4 px-4 overflow-x-hidden">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => cn(
              "flex items-center justify-between group px-4 py-3 rounded-xl transition-all duration-300",
              collapsed && "justify-center px-0",
              isActive 
                ? "bg-white/5 text-white border border-white/10 shadow-[0_0_20px_rgba(255,255,255,0.02)]" 
                : "text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.02]"
            )}
            title={collapsed ? t(item.labelKey) : undefined}
          >
            <div className={cn("flex items-center gap-3", collapsed && "gap-0")}>
              <item.icon size={18} className={cn(
                "transition-colors shrink-0",
                "group-hover:text-neon-blue"
              )} />
              {!collapsed && (
                <span className="text-[11px] font-black uppercase tracking-[0.2em] whitespace-nowrap overflow-hidden">
                  {t(item.labelKey)}
                </span>
              )}
            </div>
            {!collapsed && <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />}
          </NavLink>
        ))}
      </div>

      {!collapsed && (
        <div className="mt-auto p-8">
          <div className="bg-neon-flow/5 border border-neon-flow/10 rounded-2xl p-4 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-2 opacity-10">
              <Zap size={40} />
            </div>
            <p className="text-[9px] font-black uppercase tracking-widest text-[#94a3b8] mb-1">Status</p>
            <p className="text-[10px] font-mono text-white tracking-widest">{t('sys_cpu_load', { load: 12 })}</p>
            <div className="w-full h-1 bg-white/5 rounded-full mt-2 overflow-hidden">
              <div className="w-1/3 h-full bg-neon-flow" />
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
