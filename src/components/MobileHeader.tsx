import React from 'react';
import { Bell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserNav } from './UserNav';
import { useNavigate } from 'react-router-dom';

export function MobileHeader() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="fixed top-0 left-0 right-0 h-[64px] bg-abyss border-b border-white/10 flex items-center justify-between px-6 z-[100]" id="mobile-header">
      <div className="flex items-center gap-3 cursor-pointer group" onClick={() => navigate('/')}>
        <div className="w-8 h-8 bg-neon-flow rounded flex items-center justify-center font-black italic text-sm tracking-tighter shadow-lg shadow-purple-500/20">
          FT
        </div>
        <span className="font-black italic uppercase tracking-widest text-lg">FocusTime</span>
      </div>

      <div className="flex items-center gap-4">
        <button className="p-2 text-zinc-400 hover:text-white transition-colors relative" id="mobile-notification-button">
          <Bell size={20} />
          <span className="absolute top-2 right-2 w-2 h-2 bg-neon-emerald rounded-full border border-black" />
        </button>
        
        {user ? (
          <div id="mobile-user-nav">
            <UserNav />
          </div>
        ) : (
          <button 
            onClick={() => navigate('/login')}
            className="w-10 h-10 bg-zinc-900 rounded-full border border-white/10 flex items-center justify-center"
          >
            <span className="text-[10px] font-black italic">LOGIN</span>
          </button>
        )}
      </div>
    </header>
  );
}
