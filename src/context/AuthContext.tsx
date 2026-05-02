
import React, { createContext, useContext, useState, useEffect } from 'react';

interface User {
  id: string;
  email: string;
  fullName: string;
  role: string;
  tier: string;
  userType: string;
  created_at: string;
  profile_meta?: {
    avatarUrl?: string;
    phone?: string;
    address?: string;
    bio?: string;
    companyName?: string;
    nif?: string;
  };
  tier_info?: {
    timer_limit: number;
    group_limit: number;
    participant_limit: number;
    mission_limit: number;
    timer_cadence_seconds: number;
    can_delete_timers: boolean;
    can_delete_groups: boolean;
    restrict_modifications: boolean;
    has_groups: boolean;
    has_missions: boolean;
  };
}

interface AuthModalConfig {
  intent?: 'LOGIN' | 'REGISTER';
  defaultValues?: {
    userType?: 'INDIVIDUAL' | 'COMPANY';
    planId?: string;
    billingCycle?: 'MONTHLY' | 'YEARLY';
  };
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
  updateUser: (user: User) => void;
  isLoading: boolean;
  adminEditMode: boolean;
  setAdminEditMode: (mode: boolean) => void;
  isAuthModalOpen: boolean;
  setAuthModalOpen: (isOpen: boolean) => void;
  authModalConfig?: AuthModalConfig;
  openAuthModal: (config?: AuthModalConfig) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('focustime_token'));
  const [isLoading, setIsLoading] = useState(true);
  const [adminEditMode, setAdminEditMode] = useState(localStorage.getItem('admin_edit_mode') === 'true');
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);
  const [authModalConfig, setAuthModalConfig] = useState<AuthModalConfig | undefined>(undefined);

  const openAuthModal = (config?: AuthModalConfig) => {
    setAuthModalConfig(config);
    setAuthModalOpen(true);
  };

  const toggleAdminEditMode = (mode: boolean) => {
    setAdminEditMode(mode);
    localStorage.setItem('admin_edit_mode', String(mode));
  };

  useEffect(() => {
    if (token) {
      fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) setUser(data);
        else logout();
      })
      .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [token]);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('focustime_token', newToken);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('focustime_token');
  };

  const updateUser = (newUser: User) => {
    setUser(newUser);
  };

  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      if (!adminEditMode) return;

      const target = e.target as HTMLElement;
      
      // If it has .ignore-edit, let it pass
      if (target.closest('.ignore-edit')) {
        return;
      }

      const clickable = target.closest('a, button');
      if (clickable) {
        // If it's a link or button, we prevent default to stop navigation/submit
        e.preventDefault();
        e.stopPropagation();
      }
    };

    if (adminEditMode) {
      document.body.classList.add('admin-edit-active');
      document.addEventListener('click', handleGlobalClick, true);
    } else {
      document.body.classList.remove('admin-edit-active');
      document.removeEventListener('click', handleGlobalClick, true);
    }

    return () => {
      document.removeEventListener('click', handleGlobalClick, true);
      document.body.classList.remove('admin-edit-active');
    };
  }, [adminEditMode]);

  return (
    <AuthContext.Provider value={{ 
      user, 
      token, 
      login, 
      logout, 
      updateUser, 
      isLoading,
      adminEditMode,
      setAdminEditMode: toggleAdminEditMode,
      isAuthModalOpen,
      setAuthModalOpen,
      authModalConfig,
      openAuthModal
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
