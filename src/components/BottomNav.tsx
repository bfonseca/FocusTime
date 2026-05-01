import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Zap, Activity, Users, Settings } from 'lucide-react';
import { useI18n } from '../lib/i18n';

const navItems = [
  { icon: LayoutDashboard, labelKey: 'sidebar_home', path: '/dashboard' },
  { icon: Zap, labelKey: 'sidebar_missions', path: '/missions' },
  { icon: Activity, labelKey: 'nav_administration', path: '/admin-panel', central: true },
  { icon: Users, labelKey: 'sidebar_groups', path: '/groups' },
  { icon: Settings, labelKey: 'sidebar_settings', path: '/account' },
];

export function BottomNav() {
  const { t } = useI18n();
  return (
    <nav className="bottom-nav-bar" id="bottom-navigation">
      {navItems.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          className={({ isActive }) => 
            `nav-item ${isActive ? 'nav-item-active' : ''} ${item.central ? '-translate-y-4' : ''}`
          }
          id={`nav-link-${item.labelKey}`}
        >
          {item.central ? (
            <div className="central-mission-btn scale-110 shadow-purple-500/40">
              <item.icon size={24} className="text-white" />
            </div>
          ) : (
            <item.icon size={20} className="nav-icon text-[#94a3b8] group-hover:text-white" />
          )}
          <span className="nav-label">{t(item.labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  );
}
