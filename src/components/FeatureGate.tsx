
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Crown, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getTierLimits, TierConfig } from '../types/tiers';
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
  const [tooltipPos, setTooltipPos] = React.useState({ x: 0, y: 0 });

  // Admins have full access to everything
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';
  
  // Use safe lookup
  const limits = getTierLimits(user?.userType, user?.tier, user?.tier_info);
  
  const hasAccess = isAdmin || !!(limits[feature]);

  const handleMouseEnter = (e: React.MouseEvent) => {
    // Determine suggested position
    let x = e.clientX;
    let y = e.clientY - 10;

    const padding = 20;
    const tooltipWidth = 200; 
    const tooltipHeight = 160;

    // Viewport constraints
    if (x + tooltipWidth / 2 > window.innerWidth - padding) {
      x = window.innerWidth - padding - tooltipWidth / 2;
    }
    if (x - tooltipWidth / 2 < padding) {
      x = padding + tooltipWidth / 2;
    }
    
    // If tooltip would go off top, show it below cursor
    const finalY = y - tooltipHeight < padding ? e.clientY + 20 : y;

    setTooltipPos({ x, y: finalY });
    setShowTooltip(true);
  };

  if (hasAccess) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  return (
    <div 
      className={cn("relative group", className)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <div className="opacity-40 grayscale pointer-events-none select-none">
        {children}
      </div>
      
      <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-auto cursor-help">
        <AnimatePresence>
          {showTooltip && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.35 }}
              style={{ 
                position: 'fixed',
                left: tooltipPos.x,
                top: tooltipPos.y,
                transform: 'translate(-50%, -100%)',
                width: '200px'
              }}
              className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-[9999] text-center"
            >
              <div className="w-8 h-8 bg-[#D1FF00] rounded-full flex items-center justify-center mx-auto mb-3 text-black">
                <Crown size={16} />
              </div>
              <p className="text-[10px] font-black uppercase text-white tracking-widest mb-1 italic">Funcionalidade Restrita</p>
              <p className="text-[9px] text-zinc-500 font-bold mb-3 leading-tight">{t('upgrade_notice_desc') || "O seu plano atual não permite aceder a esta funcionalidade."}</p>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  window.location.href = '/dashboard?tab=subscription';
                }}
                className="w-full py-2 bg-white text-black rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-zinc-200 transition-colors"
              >
                {t('upgrade_now') || "Fazer Upgrade"}
              </button>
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
