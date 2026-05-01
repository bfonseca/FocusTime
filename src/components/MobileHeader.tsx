import React from 'react';
import { useAuth } from '../context/AuthContext';
import { UserNav } from './UserNav';
import { useNavigate, useLocation } from 'react-router-dom';
import { EditableText } from './EditableText';

export function MobileHeader() {
  const { user, setAuthModalOpen, adminEditMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <header className="fixed top-0 left-0 right-0 h-[64px] bg-black border-b border-white/10 flex lg:hidden items-center justify-between px-6 z-[100]" id="mobile-header">
      <div className="flex items-center gap-3 cursor-pointer group" onClick={() => navigate('/')}>
        <div className="w-8 h-8 bg-neon-flow rounded flex items-center justify-center font-black italic text-sm tracking-tighter shadow-lg shadow-purple-500/20">
          FT
        </div>
        <span className="font-black italic uppercase tracking-widest text-lg">FocusTime</span>
      </div>

      <div className="flex items-center gap-4">
        {user ? (
          <div id="mobile-user-nav">
            <UserNav />
          </div>
        ) : (
          <button 
            onClick={() => setAuthModalOpen(true)}
            className="btn-control px-4 h-9 text-[10px]"
          >
            <EditableText tKey="nav_login" />
          </button>
        )}
      </div>
    </header>
  );
}
