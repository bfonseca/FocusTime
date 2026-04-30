import React from 'react';
import { TopHeader } from './TopHeader';
import { BottomNav } from './BottomNav';
import { Sidebar } from './Sidebar';
import { cn } from '../lib/utils';

interface MainLayoutProps {
  children: React.ReactNode;
  showSidebar?: boolean;
}

export function MainLayout({ children, showSidebar = true }: MainLayoutProps) {
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <div className="min-h-screen bg-abyss text-white" id="app-root">
      <TopHeader />
      {showSidebar && (
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      )}
      <main 
        className={cn(
          "layout-main transition-all duration-500 min-h-screen flex flex-col",
          showSidebar && !collapsed ? "lg:pl-64" : (showSidebar && collapsed ? "lg:pl-20" : "lg:pl-0"),
          "lg:pb-0"
        )} 
        id="main-content"
      >
        <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-12 py-8 animate-in fade-in duration-700">
          {children}
        </div>
      </main>
      <div className="lg:hidden">
        <BottomNav />
      </div>
      {/* Biometric Scan Line Decoration */}
      <div className="scan-line opacity-10" />
    </div>
  );
}
