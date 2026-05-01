
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { I18nProvider } from './lib/i18n';
import { HelmetProvider } from 'react-helmet-async';
import { ParticipantView } from './pages/ParticipantView';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminLogs } from './pages/AdminLogs';
import { SystemMetrics } from './components/SystemMetrics';
import { Profile } from './pages/Profile';
import { GroupJoin } from './pages/GroupJoin';
import { Billing } from './pages/Billing';
import { Account } from './pages/Account';
import { Demo } from './pages/Demo';
import { Pricing } from './pages/Pricing';
import { Blog } from './pages/Blog';
import { BlogPost } from './pages/BlogPost';

import { MainLayout } from './components/MainLayout';
import { InstallBanner } from './components/InstallBanner';

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { token, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen bg-transparent" />;
  return token ? <>{children}</> : <Navigate to="/login" />;
}

export default function App() {
  return (
    <HelmetProvider>
      <I18nProvider>
        <AuthProvider>
          <InstallBanner />
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/demo" element={<Demo />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/blog/:slug" element={<BlogPost />} />
              <Route path="/group/join" element={<GroupJoin />} />
              <Route path="/group/:groupId" element={<ParticipantView />} />
              <Route path="/dashboard" element={
                <PrivateRoute>
                  <Dashboard />
                </PrivateRoute>
              } />
              <Route path="/profile" element={
                <PrivateRoute>
                  <Profile />
                </PrivateRoute>
              } />
              <Route path="/billing" element={
                <PrivateRoute>
                  <Billing />
                </PrivateRoute>
              } />
              <Route path="/account" element={
                <PrivateRoute>
                  <Account />
                </PrivateRoute>
              } />
              <Route path="/admin" element={
                <PrivateRoute>
                  <AdminDashboard />
                </PrivateRoute>
              } />
              <Route path="/admin-panel" element={<Navigate to="/admin" replace />} />
              <Route path="/admin-dashboard" element={<Navigate to="/admin" replace />} />
              <Route path="/admindashboard" element={<Navigate to="/admin" replace />} />
              <Route path="/" element={<HomeLoader />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </I18nProvider>
    </HelmetProvider>
  );
}

function HomeLoader() {
  const { token, user, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen bg-transparent" />;
  
  // Instead of auto-redirecting, we just show the landing page (Login)
  return <Login />;
}
