import React from 'react';
import { TopHeader } from './TopHeader';
import { BottomNav } from './BottomNav';
import { Sidebar } from './Sidebar';

interface MainLayoutProps {
  children: React.ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  return (
    <div className="min-h-screen bg-abyss text-white" id="app-root">
      <TopHeader />
      <Sidebar />
      <main className="layout-main lg:pl-64 lg:pb-0 transition-all duration-500" id="main-content">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-8 animate-in fade-in duration-700">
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
