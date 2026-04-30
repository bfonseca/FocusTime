import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Zap, Activity, Users, Settings } from 'lucide-react';

const navItems = [
  { icon: LayoutDashboard, label: 'Dash', path: '/dashboard' },
  { icon: Zap, label: 'Missions', path: '/missions' },
  { icon: Activity, label: 'Monitor', path: '/admin-panel', central: true },
  { icon: Users, label: 'Groups', path: '/groups' },
  { icon: Settings, label: 'Config', path: '/account' },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav-bar" id="bottom-navigation">
      {navItems.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          className={({ isActive }) => 
            `nav-item ${isActive ? 'nav-item-active' : ''} ${item.central ? '-translate-y-4' : ''}`
          }
          id={`nav-link-${item.label.toLowerCase()}`}
        >
          {item.central ? (
            <div className="central-mission-btn scale-110 shadow-purple-500/40">
              <item.icon size={24} className="text-white" />
            </div>
          ) : (
            <item.icon size={20} className="nav-icon text-[#94a3b8] group-hover:text-white" />
          )}
          <span className="nav-label">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
