import { syncSalesFromBling } from "../bling-sales.service";
import { getFacebookAdAccounts, getDailySpend } from "../facebook.service";
import { getDb } from "../db";
import { users } from "../../drizzle/schema";

let blingInterval: NodeJS.Timeout | null = null;
let facebookInterval: NodeJS.Timeout | null = null;

/**
 * Sincroniza vendas do Bling para o usuário atual
 */
async function syncBlingForCurrentUser() {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[Scheduler] Database connection failed");
      return;
    }

    // Buscar todos os usuários do banco de dados
    const allUsers = await db.select().from(users);

    for (const user of allUsers) {
      try {
        console.log(`[Scheduler] Sincronizando Bling para usuário ${user.id}`);
        await syncSalesFromBling(user.id);
      } catch (error) {
        console.error(`[Scheduler] Erro ao sincronizar Bling para usuário ${user.id}:`, error);
      }
    }
  } catch (error) {
    console.error("[Scheduler] Erro ao sincronizar Bling:", error);
  }
}

/**
 * Sincroniza gastos do Facebook Ads
 */
async function syncFacebookForCurrentUser() {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[Scheduler] Database connection failed");
      return;
    }

    // Buscar todos os usuários do banco de dados
    const allUsers = await db.select().from(users);

    for (const user of allUsers) {
      try {
        console.log(`[Scheduler] Sincronizando Facebook Ads para usuário ${user.id}`);
        
        // Buscar contas de anúncios do Facebook
        const accounts = await getFacebookAdAccounts();
        
        if (accounts.length === 0) {
          console.log("[Scheduler] Nenhuma conta de anúncios encontrada");
          continue;
        }

        // Sincronizar gastos para cada conta
        const endDate = new Date();
        const startDate = new Date(endDate.getTime() - 90 * 24 * 60 * 60 * 1000); // Últimos 90 dias

        for (const account of accounts) {
          try {
            console.log(`[Scheduler] Sincronizando gastos para conta ${account.id}`);
            await getDailySpend(account.id, startDate, endDate);
          } catch (error) {
            console.error(`[Scheduler] Erro ao sincronizar gastos para conta ${account.id}:`, error);
          }
        }
      } catch (error) {
        console.error(`[Scheduler] Erro ao sincronizar Facebook para usuário ${user.id}:`, error);
      }
    }
  } catch (error) {
    console.error("[Scheduler] Erro ao sincronizar Facebook:", error);
  }
}

/**
 * Inicia o agendamento automático de sincronizações
 */
export function startScheduler() {
  console.log("[Scheduler] Iniciando agendador de sincronizações automáticas");

  // Sincronizar Bling a cada 30 minutos (1800000 ms)
  blingInterval = setInterval(async () => {
    try {
      console.log("[Scheduler] Iniciando sincronização do Bling...");
      await syncBlingForCurrentUser();
      console.log("[Scheduler] Bling sincronizado com sucesso");
    } catch (error: unknown) {
      console.error("[Scheduler] Erro ao sincronizar Bling:", error);
    }
  }, 30 * 60 * 1000); // 30 minutos

  // Sincronizar Facebook Ads a cada 5 minutos (300000 ms)
  facebookInterval = setInterval(async () => {
    try {
      console.log("[Scheduler] Iniciando sincronização do Facebook Ads...");
      await syncFacebookForCurrentUser();
      console.log("[Scheduler] Facebook Ads sincronizado com sucesso");
    } catch (error: unknown) {
      console.error("[Scheduler] Erro ao sincronizar Facebook Ads:", error);
    }
  }, 5 * 60 * 1000); // 5 minutos

  // Executar uma sincronização inicial imediatamente
  console.log("[Scheduler] Executando sincronização inicial...");
  syncBlingForCurrentUser().catch((error: unknown) =>
    console.error("[Scheduler] Erro na sincronização inicial do Bling:", error)
  );
  syncFacebookForCurrentUser().catch((error: unknown) =>
    console.error("[Scheduler] Erro na sincronização inicial do Facebook:", error)
  );
}

/**
 * Para o agendamento automático de sincronizações
 */
export function stopScheduler() {
  console.log("[Scheduler] Parando agendador de sincronizações automáticas");
  if (blingInterval) {
    clearInterval(blingInterval);
    blingInterval = null;
  }
  if (facebookInterval) {
    clearInterval(facebookInterval);
    facebookInterval = null;
  }
}
