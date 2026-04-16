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
    
    const allData: FacebookDailySpend[] = [];
    
    // Estratégia: Primeiro puxar dados de hoje com date_preset=today (em tempo real)
    // Depois puxar dados históricos
    
    // 1. Puxar dados de HOJE em tempo real
    console.log(`[Facebook] Fetching TODAY's data (real-time)`);
    
    const todayUrl = `https://graph.facebook.com/v25.0/${formattedAdAccountId}/insights?` +
      `fields=spend,impressions,clicks,conversions,date_start&` +
      `date_preset=today&` +
      `time_increment=1&` +
      `access_token=${ENV.facebookClientToken}`;
    
    const todayResponse = await fetch(todayUrl);

    if (todayResponse.ok) {
      const todayData = await todayResponse.json();
      console.log(`[Facebook] Today API returned ${todayData.data?.length || 0} entries`);
      if (todayData.data && todayData.data.length > 0) {
        console.log(`[Facebook] Today's spend data:`, todayData.data);
        
        allData.push(...todayData.data.map((item: any) => ({
          date: item.date_start || new Date().toISOString().split("T")[0],
          spend: parseFloat(item.spend) || 0,
          impressions: parseInt(item.impressions) || 0,
          clicks: parseInt(item.clicks) || 0,
          conversions: parseInt(item.conversions) || 0,
        })));
      }
    } else {
      console.warn(`[Facebook] Failed to fetch today's data: ${todayResponse.statusText}`);
    }
    
    // 2. Puxar dados históricos (últimos 30 dias, excluindo hoje)
    const thirtyDaysAgo = new Date(endDate);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const historicalStartDate = thirtyDaysAgo > startDate ? thirtyDaysAgo : startDate;
    
    // Excluir hoje dos dados históricos
    const yesterday = new Date(endDate);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (historicalStartDate <= yesterday) {
      console.log(`[Facebook] Fetching historical data from ${formatDate(historicalStartDate)} to ${formatDate(yesterday)}`);
      
      const historicalUrl = `https://graph.facebook.com/v25.0/${formattedAdAccountId}/insights?` +
        `fields=spend,impressions,clicks,conversions,date_start,date_stop&` +
        `time_range={"since":"${formatDate(historicalStartDate)}","until":"${formatDate(yesterday)}"}` +
        `&time_increment=1&` +
        `access_token=${ENV.facebookClientToken}`;
      
      const historicalResponse = await fetch(historicalUrl);
      
      if (historicalResponse.ok) {
        const historicalData = await historicalResponse.json();
        console.log(`[Facebook] Historical API returned ${historicalData.data?.length || 0} days`);
        if (historicalData.data && historicalData.data.length > 0) {
          console.log(`[Facebook] Historical data - First day: ${historicalData.data[0].date_start}, Last day: ${historicalData.data[historicalData.data.length - 1].date_start}`);
          
          allData.push(...historicalData.data.map((item: any) => ({
            date: item.date_start || new Date().toISOString().split("T")[0],
            spend: parseFloat(item.spend) || 0,
            impressions: parseInt(item.impressions) || 0,
            clicks: parseInt(item.clicks) || 0,
            conversions: parseInt(item.conversions) || 0,
          })));
        }
      }
    }
    
    if (allData.length === 0) {
      console.warn("[Facebook] No spending data found");
      return [];
    }
    
    // Ordenar por data e remover duplicatas
    const uniqueData = new Map<string, FacebookDailySpend>();
    allData.forEach(item => {
      uniqueData.set(item.date, item);
    });
    
    return Array.from(uniqueData.values()).sort((a, b) => a.date.localeCompare(b.date));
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
  // profit is in centavos, spend is in reais
  // Convert spend to centavos: spend * 100
  const spendInCents = spend * 100;
  return Math.round((profit / spendInCents) * 100 * 100) / 100; // 2 casas decimais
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


/**
 * Interface para campanha do Facebook
 */
interface FacebookCampaign {
  id: string;
  name: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
}

/**
 * Busca campanhas de uma conta de anúncios
 */
export async function getFacebookCampaigns(
  adAccountId: string,
  startDate: Date,
  endDate: Date
): Promise<FacebookCampaign[]> {
  try {
    const formatDate = (date: Date) => date.toISOString().split("T")[0];
    
    // Formatar Ad Account ID com prefixo 'act_' se necessário
    const formattedAdAccountId = adAccountId.startsWith('act_') 
      ? adAccountId 
      : `act_${adAccountId}`;
    
    const url = `https://graph.facebook.com/v25.0/${formattedAdAccountId}/campaigns?` +
      `fields=id,name,insights.time_range({"since":"${formatDate(startDate)}","until":"${formatDate(endDate)}"})` +
      `{spend,impressions,clicks,conversions}&` +
      `access_token=${ENV.facebookClientToken}`;
    
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Facebook API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (!data.data || !Array.isArray(data.data)) {
      console.warn("[Facebook] No campaigns found");
      return [];
    }

    return data.data.map((campaign: any) => {
      const insights = campaign.insights?.data?.[0] || {};
      return {
        id: campaign.id,
        name: campaign.name || "Unnamed Campaign",
        spend: parseFloat(insights.spend) || 0,
        impressions: parseInt(insights.impressions) || 0,
        clicks: parseInt(insights.clicks) || 0,
        conversions: parseInt(insights.conversions) || 0,
      };
    });
  } catch (error) {
    console.error("[Facebook] Error fetching campaigns:", error);
    throw error;
  }
}

/**
 * Função de matching automático entre nome da campanha e nome do produto
 * Retorna score de similaridade (0-100)
 */
export function calculateSimilarity(str1: string, str2: string): number {
  // Normalizar strings
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();
  
  // Se forem iguais, retorna 100
  if (s1 === s2) return 100;
  
  // Se um contém o outro, retorna 80
  if (s1.includes(s2) || s2.includes(s1)) return 80;
  
  // Algoritmo de Levenshtein simplificado
  const longer = s1.length > s2.length ? s1 : s2;
  const shorter = s1.length > s2.length ? s2 : s1;
  
  if (longer.length === 0) return 100;
  
  const editDistance = getEditDistance(longer, shorter);
  const maxLength = longer.length;
  
  return Math.round(((maxLength - editDistance) / maxLength) * 100);
}

/**
 * Calcula distância de edição entre duas strings
 */
function getEditDistance(s1: string, s2: string): number {
  const costs: number[] = [];
  
  for (let i = 0; i <= s1.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= s2.length; j++) {
      if (i === 0) {
        costs[j] = j;
      } else if (j > 0) {
        let newValue = costs[j - 1];
        if (s1.charAt(i - 1) !== s2.charAt(j - 1)) {
          newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
        }
        costs[j - 1] = lastValue;
        lastValue = newValue;
      }
    }
    if (i > 0) costs[s2.length] = lastValue;
  }
  
  return costs[s2.length];
}
