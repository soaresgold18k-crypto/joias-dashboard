/**
 * Scheduler de sincronizações automáticas
 *
 * Estratégia de renovação do token Bling:
 *  - Verifica tokens a cada 30 minutos
 *  - Renova o access_token quando faltam menos de 15 minutos para expirar
 *  - Salva sempre o novo refresh_token retornado pelo Bling
 *  - Conta falhas consecutivas; após 3 falhas envia notificação ao owner
 *  - Se o refresh_token expirou (invalid_grant), notifica o owner para reconexão manual
 *  - Registra refreshTokenExpiresAt (~30 dias) para alertar antes de expirar
 */
import { syncSalesFromBling } from "../bling-sales.service";
import { getFacebookAdAccounts, getDailySpend } from "../facebook.service";
import { getDb, getBlingTokenByUserId, upsertBlingToken } from "../db";
import { users } from "../../drizzle/schema";
import {
  refreshAccessToken,
  calculateExpirationDate,
  calculateRefreshTokenExpirationDate,
  isTokenExpired,
  isRefreshTokenExpiringSoon,
  BlingRefreshTokenExpiredError,
} from "../bling-oauth.service";
import { notifyOwner } from "./notification";

let blingTokenRefreshInterval: NodeJS.Timeout | null = null;
let blingInterval: NodeJS.Timeout | null = null;
let facebookInterval: NodeJS.Timeout | null = null;

// Número máximo de falhas consecutivas antes de notificar o owner
const MAX_REFRESH_FAIL_COUNT = 3;

/**
 * Renova o token do Bling automaticamente para todos os usuários
 *
 * Lógica:
 * 1. Verifica se o access_token vai expirar nos próximos 15 minutos
 * 2. Se sim, usa o refresh_token para obter um novo par de tokens
 * 3. Salva o novo access_token E o novo refresh_token (o Bling rotaciona o refresh_token)
 * 4. Registra a data de expiração do refresh_token (~30 dias)
 * 5. Se o refresh_token vai expirar em menos de 7 dias, avisa o owner
 * 6. Se o refresh_token expirou (invalid_grant), notifica o owner para reconexão manual
 */
async function refreshBlingTokensForAllUsers() {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[Scheduler] Database connection failed");
      return;
    }

    const allUsers = await db.select().from(users);

    for (const user of allUsers) {
      try {
        const blingToken = await getBlingTokenByUserId(user.id);

        if (!blingToken || !blingToken.refreshToken) {
          // Usuário ainda não autorizou o Bling — normal, não é erro
          continue;
        }

        // Verificar se o refresh_token vai expirar em breve (menos de 7 dias)
        if (blingToken.refreshTokenExpiresAt && isRefreshTokenExpiringSoon(blingToken.refreshTokenExpiresAt)) {
          console.warn(`[Scheduler] ⚠️ Refresh token do Bling do usuário ${user.id} expira em menos de 7 dias!`);
          await notifyOwner({
            title: "⚠️ Bling: Refresh Token expirando em breve",
            content: `O refresh_token do Bling expira em menos de 7 dias (${new Date(blingToken.refreshTokenExpiresAt).toLocaleDateString("pt-BR")}). Acesse o dashboard e clique em "Reconectar Bling" para renovar antes que expire.`,
          }).catch(() => {});
        }

        // Verificar se o access_token precisa ser renovado (expira nos próximos 15 min)
        if (!isTokenExpired(blingToken.expiresAt)) {
          const expiresAt = blingToken.expiresAt ? new Date(blingToken.expiresAt) : null;
          const minutesLeft = expiresAt ? Math.round((expiresAt.getTime() - Date.now()) / 60000) : 0;
          console.log(`[Scheduler] ✅ Token Bling do usuário ${user.id} válido por mais ${minutesLeft} minutos`);
          continue;
        }

        console.log(`[Scheduler] 🔄 Renovando token Bling do usuário ${user.id}...`);

        // Registrar tentativa de refresh
        await upsertBlingToken({
          userId: user.id,
          accessToken: blingToken.accessToken,
          refreshToken: blingToken.refreshToken,
          expiresAt: blingToken.expiresAt,
          lastRefreshAttempt: new Date(),
        });

        try {
          const refreshedToken = await refreshAccessToken(blingToken.refreshToken);
          const newExpiresAt = calculateExpirationDate(refreshedToken.expires_in);
          // O Bling rotaciona o refresh_token a cada renovação — sempre salvar o novo
          const newRefreshToken = refreshedToken.refresh_token || blingToken.refreshToken;
          // Calcular nova data de expiração do refresh_token (~30 dias)
          const newRefreshTokenExpiresAt = refreshedToken.refresh_token
            ? calculateRefreshTokenExpirationDate()
            : blingToken.refreshTokenExpiresAt;

          await upsertBlingToken({
            userId: user.id,
            accessToken: refreshedToken.access_token,
            refreshToken: newRefreshToken,
            expiresAt: newExpiresAt,
            refreshTokenExpiresAt: newRefreshTokenExpiresAt ?? undefined,
            lastRefreshAttempt: new Date(),
            refreshFailCount: 0, // Reset contador de falhas após sucesso
          });

          console.log(
            `[Scheduler] ✅ Token Bling do usuário ${user.id} renovado! Novo access_token expira em: ${newExpiresAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`
          );
        } catch (refreshError) {
          const newFailCount = (blingToken.refreshFailCount ?? 0) + 1;

          // Salvar contagem de falhas
          await upsertBlingToken({
            userId: user.id,
            accessToken: blingToken.accessToken,
            refreshToken: blingToken.refreshToken,
            expiresAt: blingToken.expiresAt,
            lastRefreshAttempt: new Date(),
            refreshFailCount: newFailCount,
          });

          if (refreshError instanceof BlingRefreshTokenExpiredError) {
            // Refresh token expirou — reconexão manual obrigatória
            console.error(
              `[Scheduler] ❌ Refresh token do Bling do usuário ${user.id} expirou. Reconexão manual necessária.`
            );
            await notifyOwner({
              title: "🔴 Bling: Reconexão necessária",
              content: `O refresh_token do Bling expirou (após 30 dias sem renovação). Acesse o dashboard e clique em "Reconectar Bling" para restaurar a sincronização automática.`,
            }).catch(() => {});
          } else {
            // Falha temporária (rede, servidor Bling indisponível, etc.)
            console.error(
              `[Scheduler] ❌ Falha ${newFailCount}/${MAX_REFRESH_FAIL_COUNT} ao renovar token Bling do usuário ${user.id}:`,
              refreshError
            );

            if (newFailCount >= MAX_REFRESH_FAIL_COUNT) {
              await notifyOwner({
                title: "⚠️ Bling: Falhas repetidas no refresh de token",
                content: `O sistema tentou renovar o token do Bling ${newFailCount} vezes sem sucesso. Verifique a conexão com a API do Bling. Se o problema persistir, reconecte manualmente no dashboard.`,
              }).catch(() => {});
            }
          }
        }
      } catch (error) {
        console.error(`[Scheduler] Erro ao processar token Bling do usuário ${user.id}:`, error);
      }
    }
  } catch (error) {
    console.error("[Scheduler] Erro ao renovar tokens Bling:", error);
  }
}

/**
 * Sincroniza vendas do Bling para todos os usuários
 */
async function syncBlingForCurrentUser() {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[Scheduler] Database connection failed");
      return;
    }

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

    const allUsers = await db.select().from(users);

    for (const user of allUsers) {
      try {
        console.log(`[Scheduler] Sincronizando Facebook Ads para usuário ${user.id}`);

        const accounts = await getFacebookAdAccounts();

        if (accounts.length === 0) {
          console.log("[Scheduler] Nenhuma conta de anúncios encontrada");
          continue;
        }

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
  console.log("[Scheduler] 🚀 Iniciando agendador de sincronizações automáticas");

  // ✅ Renovar token Bling a cada 30 minutos
  // O access_token expira em ~1h; verificar a cada 30min garante que nunca expire
  blingTokenRefreshInterval = setInterval(async () => {
    try {
      console.log("[Scheduler] 🔄 Verificando tokens Bling...");
      await refreshBlingTokensForAllUsers();
    } catch (error: unknown) {
      console.error("[Scheduler] ❌ Erro ao verificar tokens Bling:", error);
    }
  }, 30 * 60 * 1000); // 30 minutos

  // Sincronizar vendas Bling a cada 30 minutos
  blingInterval = setInterval(async () => {
    try {
      console.log("[Scheduler] Iniciando sincronização do Bling...");
      await syncBlingForCurrentUser();
      console.log("[Scheduler] Bling sincronizado com sucesso");
    } catch (error: unknown) {
      console.error("[Scheduler] Erro ao sincronizar Bling:", error);
    }
  }, 30 * 60 * 1000); // 30 minutos

  // Sincronizar Facebook Ads a cada 5 minutos
  facebookInterval = setInterval(async () => {
    try {
      console.log("[Scheduler] Iniciando sincronização do Facebook Ads...");
      await syncFacebookForCurrentUser();
      console.log("[Scheduler] Facebook Ads sincronizado com sucesso");
    } catch (error: unknown) {
      console.error("[Scheduler] Erro ao sincronizar Facebook Ads:", error);
    }
  }, 5 * 60 * 1000); // 5 minutos

  // Executar sincronizações iniciais imediatamente ao iniciar o servidor
  console.log("[Scheduler] Executando verificações iniciais...");

  // Verificar tokens Bling imediatamente (renova se necessário)
  refreshBlingTokensForAllUsers().catch((error: unknown) =>
    console.error("[Scheduler] Erro na verificação inicial de tokens Bling:", error)
  );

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
  if (blingTokenRefreshInterval) {
    clearInterval(blingTokenRefreshInterval);
    blingTokenRefreshInterval = null;
  }
  if (blingInterval) {
    clearInterval(blingInterval);
    blingInterval = null;
  }
  if (facebookInterval) {
    clearInterval(facebookInterval);
    facebookInterval = null;
  }
}
