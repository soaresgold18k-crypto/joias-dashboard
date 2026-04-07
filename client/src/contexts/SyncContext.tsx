import React, { createContext, useContext, useEffect, useRef, useCallback } from 'react';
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
  const syncIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Mutations para sincronizar dados
  const { mutate: syncSales } = trpc.products.syncSales.useMutation({
    onSuccess: () => {
      utils.dashboard.summary.invalidate();
      utils.dashboard.dailySales.invalidate();
    },
  });

  const { mutate: syncFacebookSpends } = trpc.facebook.syncSpends.useMutation({
    onSuccess: () => {
      utils.facebook.metrics.invalidate();
      utils.facebook.dailySpends.invalidate();
    },
  });

  // Funcao para sincronizar dados
  const performSync = useCallback(() => {
    if (isSyncingRef.current || !isAuthenticated) return;

    isSyncingRef.current = true;
    try {
      const startDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
      const endDate = new Date().getTime();

      // Chamar mutacoes de sincronizacao
      syncSales({ startDate, endDate });
      syncFacebookSpends({ startDate, endDate });

      lastSyncRef.current = Date.now();
      console.log('[Global Sync] Sincronizacao iniciada com sucesso');
    } catch (error) {
      console.error('[Global Sync] Erro durante sincronizacao:', error);
    } finally {
      isSyncingRef.current = false;
    }
  }, [isAuthenticated, syncSales, syncFacebookSpends]);

  // Configurar intervalo de sincronizacao automatica (5 minutos)
  useEffect(() => {
    if (!isAuthenticated) {
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
      return;
    }

    // Sincronizacao inicial
    performSync();

    // Sincronizacao a cada 5 minutos
    syncIntervalRef.current = setInterval(() => {
      console.log('[Global Sync] Executando sincronizacao automatica...');
      performSync();
    }, 5 * 60 * 1000);

    return () => {
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
    };
  }, [isAuthenticated, performSync]);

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
