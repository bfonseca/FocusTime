
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Crown, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { TIER_LIMITS, UserType, UserTier, TierConfig } from '../types/tiers';
import { cn } from '../lib/utils';
import { useI18n } from '../lib/i18n';

interface FeatureGateProps {
  feature: keyof TierConfig;
  children: React.ReactNode;
  fallback?: React.ReactNode;
  className?: string;
  showBadge?: boolean;
}

export function FeatureGate({ feature, children, fallback, className, showBadge = true }: FeatureGateProps) {
  const { user } = useAuth();
  const { t } = useI18n();
  const [showTooltip, setShowTooltip] = React.useState(false);

  const userType = (user?.userType as UserType) || UserType.INDIVIDUAL;
  const userTier = (user?.tier as UserTier) || UserTier.GRATUITO;
  
  // Admins have full access to everything
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';
  
  // Safety check: ensure the tier limits exist for the given user type and tier
  const typeLimits = TIER_LIMITS[userType];
  const limits = typeLimits ? typeLimits[userTier] : null;
  
  const hasAccess = isAdmin || !!(limits && limits[feature]);

  if (hasAccess) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  return (
    <div 
      className={cn("relative group", className)}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <div className="opacity-40 grayscale pointer-events-none select-none">
        {children}
      </div>
      
      <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-auto cursor-help">
        <AnimatePresence>
          {showTooltip && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute bottom-full mb-4 w-48 p-4 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl z-50 text-center"
            >
              <div className="w-8 h-8 bg-[#D1FF00] rounded-full flex items-center justify-center mx-auto mb-3 text-black">
                <Crown size={16} />
              </div>
              <p className="text-[10px] font-black uppercase text-white tracking-widest mb-1 italic">Funcionalidade Pro</p>
              <p className="text-[9px] text-zinc-500 font-bold mb-3 leading-tight">{t('upgrade_notice_desc') || "O seu plano atual não permite aceder a esta funcionalidade."}</p>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  // In a real app, this would navigate to pricing
                  window.location.href = '/dashboard?tab=subscription';
                }}
                className="w-full py-2 bg-white text-black rounded-lg text-[9px] font-black uppercase tracking-widest hover:scale-105 transition-transform"
              >
                {t('upgrade_now') || "Fazer Upgrade"}
              </button>
              <div className="absolute top-full left-1/2 -translate-x-1/2 w-3 h-3 bg-zinc-900 border-r border-b border-zinc-800 rotate-45 -mt-1.5" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {showBadge && (
        <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 bg-zinc-900/80 backdrop-blur border border-zinc-800 rounded-lg text-[8px] font-black uppercase text-zinc-400 tracking-widest">
           <Lock size={10} />
           <span>Locked</span>
        </div>
      )}
    </div>
  );
}
