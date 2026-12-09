'use client';

import { useEffect } from 'react';
import { useAnonymousStore, useCurrentTimer } from '@/lib/anonymous-store';
import { getSession } from '@/lib/auth';

export function AnonymousProvider({ children }: { children: React.ReactNode }) {
  const loadFromServer = useAnonymousStore((s) => s.loadFromServer);
  const syncToServer = useAnonymousStore((s) => s.syncToServer);

  useEffect(() => {
    // Check if user is authenticated and load/sync anonymous data
    const init = async () => {
      try {
        const response = await fetch('/api/auth/me');
        if (response.ok) {
          const { user } = await response.json();
          if (user) {
            // User is logged in - load any server-side anonymous data
            await loadFromServer();
            
            // Periodic sync to server
            const interval = setInterval(() => {
              syncToServer();
            }, 30000); // every 30 seconds
            
            return () => clearInterval(interval);
          }
        } else {
          // Not logged in - anonymous mode, no server sync needed
        }
      } catch (error) {
        console.error('Anonymous init error:', error);
      }
    };
    
    init();
  }, [loadFromServer, syncToServer]);

  return <>{children}</>;
}