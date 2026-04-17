import React, { createContext, useContext, useEffect, useRef } from 'react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';

interface SyncContextType {
  lastSync: number | null;
  isSyncing: boolean;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const utils = trpc.useUtils();
  const lastSyncRef = useRef<number | null>(null);
  const isSyncingRef = useRef(false);

  // NOTE: Automatic sync is now handled entirely by the backend scheduler
  // Frontend only invalidates cache to ensure fresh data is displayed
  // This prevents duplicate sync requests and reduces API usage/credits
  
  useEffect(() => {
    if (!isAuthenticated) return;
    
    // Invalidate cache on mount to ensure fresh data
    utils.dashboard.summary.invalidate();
    utils.dashboard.dailySales.invalidate();
    utils.facebook.metrics.invalidate();
    utils.facebook.dailySpends.invalidate();
    utils.sales.dailySales.invalidate();
    
    lastSyncRef.current = Date.now();
    console.log('[Global Sync] Cache invalidated on mount - backend scheduler handles sync');
  }, [isAuthenticated, utils]);

  return (
    <SyncContext.Provider value={{ lastSync: lastSyncRef.current, isSyncing: isSyncingRef.current }}>
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const context = useContext(SyncContext);
  if (!context) {
    throw new Error('useSync deve ser usado dentro de SyncProvider');
  }
  return context;
}
