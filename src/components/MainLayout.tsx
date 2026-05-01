import React from 'react';
import { TopHeader } from './TopHeader';
import { BottomNav } from './BottomNav';
import { MobileHeader } from './MobileHeader';
import { Sidebar } from './Sidebar';
import { AuthModal } from './AuthModal';
import { useLocation } from 'react-router-dom';
import { useDeviceType } from '../hooks/useDeviceType';
import { cn } from '../lib/utils';

interface MainLayoutProps {
  children: React.ReactNode;
  showSidebar?: boolean;
}

export function MainLayout({ children, showSidebar = true }: MainLayoutProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const { isMobile } = useDeviceType();
  const location = useLocation();

  React.useEffect(() => {
    const main = document.getElementById('main-content');
    if (main) {
      main.scrollTop = 0;
    }
  }, [location.pathname]);

  return (
    <div className="h-full bg-transparent text-white overflow-hidden" id="app-root">
      <AuthModal />
      {isMobile ? <MobileHeader /> : <TopHeader />}
      
      {!isMobile && showSidebar && (
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      )}
      
      <main 
        className={cn(
          "layout-main transition-all duration-500",
          !isMobile && showSidebar && !collapsed ? "lg:pl-64" : (!isMobile && showSidebar && collapsed ? "lg:pl-20" : "lg:pl-0"),
          isMobile ? "pt-[64px] pb-[80px]" : "pt-[64px] pb-0"
        )} 
        id="main-content"
      >
        <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-12 py-8 animate-in fade-in duration-700">
          {children}
        </div>
      </main>

      {isMobile && (
        <div className="fixed bottom-0 left-0 right-0 z-[100] pb-[env(safe-area-inset-bottom)]">
          <BottomNav />
        </div>
      )}
      
      {/* Biometric Scan Line Decoration */}
      <div className="scan-line opacity-10" />
    </div>
  );
}
