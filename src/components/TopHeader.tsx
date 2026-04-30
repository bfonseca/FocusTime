import React from 'react';
import { Bell, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function TopHeader() {
  const { user } = useAuth();

  return (
    <header className="top-header" id="top-header">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 bg-neon-flow rounded flex items-center justify-center font-black italic text-sm tracking-tighter shadow-lg shadow-purple-500/20">
          FT
        </div>
        <span className="font-black italic uppercase tracking-widest text-lg">FocusTime</span>
      </div>

      <div className="flex items-center gap-4">
        <button className="p-2 text-zinc-400 hover:text-white transition-colors relative" id="notification-button">
          <Bell size={20} />
          <span className="absolute top-2 right-2 w-2 h-2 bg-neon-emerald rounded-full border border-black" />
        </button>
        
        <div className="flex items-center gap-3 pl-2 border-l border-white/10" id="user-profile-section">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold uppercase tracking-tight leading-none mb-1">{user?.fullName || 'User'}</p>
            <p className="text-[10px] font-mono text-neon-blue leading-none">NODE_ACTIVE</p>
          </div>
          <div className="w-10 h-10 rounded-full border border-white/10 p-0.5 bg-zinc-900 overflow-hidden relative" id="user-avatar">
            {user?.profile_meta?.avatarUrl ? (
              <img src={user.profile_meta.avatarUrl} alt="Avatar" className="w-full h-full rounded-full object-cover" />
            ) : (
              <div className="w-full h-full rounded-full bg-zinc-800 flex items-center justify-center">
                <User size={20} className="text-zinc-500" />
              </div>
            )}
            <div className="absolute bottom-0 right-0 w-3 h-3 bg-neon-emerald rounded-full border-2 border-black" />
          </div>
        </div>
      </div>
    </header>
  );
}
