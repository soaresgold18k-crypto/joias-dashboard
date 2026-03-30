import { ENV } from "./_core/env";

interface FacebookAdAccount {
  id: string;
  name: string;
  spend: number;
}

interface FacebookDailySpend {
  date: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
}

/**
 * Busca as contas de anúncios do usuário no Facebook
 */
export async function getFacebookAdAccounts(): Promise<FacebookAdAccount[]> {
  try {
    // Se houver um Ad Account ID específico configurado, use-o
    if (ENV.facebookAdAccountId) {
      // Formatar Ad Account ID com prefixo 'act_' se necessário
      const adAccountId = ENV.facebookAdAccountId.startsWith('act_') 
        ? ENV.facebookAdAccountId 
        : `act_${ENV.facebookAdAccountId}`;
      
      const response = await fetch(
        `https://graph.facebook.com/v25.0/${adAccountId}?fields=id,name&access_token=${ENV.facebookClientToken}`
      );

      if (!response.ok) {
        throw new Error(`Facebook API error: ${response.statusText}`);
      }

      const data = await response.json();
      return [{
        id: data.id,
        name: data.name || "Unnamed Account",
        spend: 0, // Spend será buscado via insights
      }];
    }

    // Caso contrário, busca todas as contas
    const response = await fetch(
      `https://graph.facebook.com/v25.0/me/adaccounts?fields=id,name&access_token=${ENV.facebookClientToken}`
    );

    if (!response.ok) {
      throw new Error(`Facebook API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (!data.data || !Array.isArray(data.data)) {
      console.warn("[Facebook] No ad accounts found");
      return [];
    }

    return data.data.map((account: any) => ({
      id: account.id,
      name: account.name || "Unnamed Account",
      spend: 0, // Spend será buscado via insights
    }));
  } catch (error) {
    console.error("[Facebook] Error fetching ad accounts:", error);
    throw error;
  }
}

/**
 * Busca gastos diários de uma conta de anúncios
 */
export async function getDailySpend(
  adAccountId: string,
  startDate: Date,
  endDate: Date
): Promise<FacebookDailySpend[]> {
  try {
    const formatDate = (date: Date) => date.toISOString().split("T")[0];
    
    // Formatar Ad Account ID com prefixo 'act_' se necessário
    const formattedAdAccountId = adAccountId.startsWith('act_') 
      ? adAccountId 
      : `act_${adAccountId}`;
    
    const url = `https://graph.facebook.com/v25.0/${formattedAdAccountId}/insights?` +
      `fields=spend,impressions,clicks,conversions,date_start,date_stop&` +
      `time_range={"since":"${formatDate(startDate)}","until":"${formatDate(endDate)}"}` +
      `&time_increment=1&` +
      `access_token=${ENV.facebookClientToken}`;
    
    console.log(`[Facebook] Fetching from ${formatDate(startDate)} to ${formatDate(endDate)}`);
    
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Facebook API error: ${response.statusText}`);
    }

    const data = await response.json();
    console.log(`[Facebook] API returned ${data.data?.length || 0} days`);
    if (data.data && data.data.length > 0) {
      console.log(`[Facebook] First day: ${data.data[0].date_start}, Last day: ${data.data[data.data.length - 1].date_start}`);
    }
    
    if (!data.data || !Array.isArray(data.data)) {
      console.warn("[Facebook] No spending data found");
      return [];
    }

    return data.data.map((item: any) => ({
      date: item.date_start || new Date().toISOString().split("T")[0],
      spend: parseFloat(item.spend) || 0,
      impressions: parseInt(item.impressions) || 0,
      clicks: parseInt(item.clicks) || 0,
      conversions: parseInt(item.conversions) || 0,
    }));
  } catch (error) {
    console.error("[Facebook] Error fetching daily spend:", error);
    throw error;
  }
}

/**
 * Busca gastos totais do período
 */
export async function getTotalSpend(
  startDate: Date,
  endDate: Date
): Promise<number> {
  try {
    const accounts = await getFacebookAdAccounts();
    
    if (accounts.length === 0) {
      return 0;
    }

    let totalSpend = 0;

    for (const account of accounts) {
      const dailySpends = await getDailySpend(account.id, startDate, endDate);
      totalSpend += dailySpends.reduce((sum, day) => sum + day.spend, 0);
    }

    return totalSpend;
  } catch (error) {
    console.error("[Facebook] Error calculating total spend:", error);
    return 0;
  }
}

/**
 * Calcula ROI (Retorno do Investimento)
 * ROI = (Lucro / Gastos) * 100
 */
export function calculateROI(profit: number, spend: number): number {
  if (spend === 0) return 0;
  return Math.round((profit / spend) * 100 * 100) / 100; // 2 casas decimais
}

/**
 * Formata valor em centavos para reais
 */
export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}
