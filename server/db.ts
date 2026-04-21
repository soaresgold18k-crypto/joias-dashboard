import { and, count, eq, gte, lte, sum } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { sql } from "drizzle-orm";
import { InsertProduct, InsertSale, InsertSetting, InsertUser, InsertFacebookSpend, InsertBlingToken, products, reports, sales, settings, users, facebookSpends, blingTokens } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

/**
 * Produtos - Query helpers
 */
export async function getAllProducts() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(products);
}

export async function getProductByBlingId(blingId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(products).where(eq(products.blingId, blingId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function upsertProduct(product: InsertProduct) {
  const db = await getDb();
  if (!db) return;
  await db.insert(products).values(product).onDuplicateKeyUpdate({
    set: {
      name: product.name,
      description: product.description,
      costPrice: product.costPrice,
      salePrice: product.salePrice,
      profitMargin: product.profitMargin,
      lastSyncedAt: new Date(),
    },
  });
}

/**
 * Vendas - Query helpers
 */
export async function upsertSale(sale: InsertSale) {
  const db = await getDb();
  if (!db) return;
  
  const existing = await db.select().from(sales)
    .where(eq(sales.blingOrderId, sale.blingOrderId!))
    .limit(1);
  
  if (existing.length > 0) {
    await db.update(sales)
      .set({
        quantity: sale.quantity,
        salePrice: sale.salePrice,
        costPrice: sale.costPrice,
        profit: sale.profit,
        profitMargin: sale.profitMargin,
        saleDate: sale.saleDate,
      })
      .where(eq(sales.blingOrderId, sale.blingOrderId!));
  } else {
    await db.insert(sales).values(sale);
  }
}

export async function getSalesByDateRange(startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(sales)
    .where(and(
      gte(sales.saleDate, startDate),
      lte(sales.saleDate, endDate)
    ));
}

export async function getSalesMetrics(startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return null;
  
  const salesData = await db.select({
    totalSales: sum(sales.salePrice),
    totalCost: sum(sales.costPrice),
    totalProfit: sum(sales.profit),
    totalItems: count(),
  }).from(sales)
    .where(and(
      gte(sales.saleDate, startDate),
      lte(sales.saleDate, endDate)
    ));
  
  return salesData.length > 0 ? salesData[0] : null;
}

/**
 * Calculate detailed profit metrics including average ticket and profit per sale
 */
export async function getDetailedProfitMetrics(userId: number, startDate: Date, endDate: Date, facebookSpend: number) {
  const salesMetrics = await getSalesMetrics(startDate, endDate);
  const userSettings = await getUserSettings(userId);
  
  if (!salesMetrics) return null;
  
  const totalSales = Number(salesMetrics.totalSales) || 0;
  const totalItems = Number(salesMetrics.totalItems) || 0;
  const averageTicket = totalItems > 0 ? totalSales / totalItems : 0;
  // Use defaults if no settings exist: R$ 40.00 = 4000 centavos, 10% tax
  const averageDeliveryCost = userSettings ? (Number(userSettings.averageDeliveryCost) || 4000) : 4000;
  const taxRate = userSettings ? (Number(userSettings.taxRate) || 10) : 10;
  
  // Calculate taxes
  const totalTaxes = Math.round(totalSales * (taxRate / 100));
  
  // Calculate profit per sale
  const profitPerSale = averageTicket - averageDeliveryCost - (averageTicket * (taxRate / 100)) - (facebookSpend > 0 ? facebookSpend / totalItems : 0);
  
  // Calculate total profit after all deductions
  const totalProfitAfterDeductions = totalSales - totalTaxes - (averageDeliveryCost * totalItems) - facebookSpend;
  
  // Calculate margin
  const marginPercentage = totalSales > 0 ? (totalProfitAfterDeductions / totalSales) * 100 : 0;
  
  return {
    averageTicket,
    profitPerSale,
    totalProfitAfterDeductions,
    marginPercentage,
    totalTaxes,
    totalDeliveryCost: averageDeliveryCost * totalItems,
    ...salesMetrics,
  };
}

/**
 * Configurações - Query helpers
 */
export async function getUserSettings(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(settings).where(eq(settings.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function upsertUserSettings(setting: InsertSetting) {
  const db = await getDb();
  if (!db) return;
  await db.insert(settings).values(setting).onDuplicateKeyUpdate({
    set: {
      highValueThreshold: setting.highValueThreshold,
      dailyProfitTarget: setting.dailyProfitTarget,
      notificationEmail: setting.notificationEmail,
      enableEmailNotifications: setting.enableEmailNotifications,
      averageDeliveryCost: setting.averageDeliveryCost,
      taxRate: setting.taxRate,
    },
  });
}


/**
 * Facebook Ads Spends - Query helpers
 */
export async function upsertFacebookSpend(spend: InsertFacebookSpend) {
  const db = await getDb();
  if (!db) return;
  
  const existing = await db.select().from(facebookSpends)
    .where(eq(facebookSpends.date, spend.date!))
    .limit(1);
  
  if (existing.length > 0) {
    await db.update(facebookSpends)
      .set({
        spend: spend.spend,
        impressions: spend.impressions,
        clicks: spend.clicks,
        conversions: spend.conversions,
      })
      .where(eq(facebookSpends.date, spend.date!));
  } else {
    await db.insert(facebookSpends).values(spend);
  }
}

export async function getFacebookSpendsByDateRange(startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return [];
  
  const formatDate = (date: Date) => date.toISOString().split("T")[0];
  const startStr = formatDate(startDate);
  const endStr = formatDate(endDate);
  
  return db.select({
    date: facebookSpends.date,
    spend: sql<number>`CAST(COALESCE(SUM(${facebookSpends.spend}), 0) AS SIGNED)`,
    impressions: sql<number>`COALESCE(SUM(${facebookSpends.impressions}), 0)`,
    clicks: sql<number>`COALESCE(SUM(${facebookSpends.clicks}), 0)`,
    conversions: sql<number>`COALESCE(SUM(${facebookSpends.conversions}), 0)`,
  }).from(facebookSpends)
    .where(and(
      gte(facebookSpends.date, startStr),
      lte(facebookSpends.date, endStr)
    ))
    .groupBy(facebookSpends.date)
    .orderBy(facebookSpends.date);
}

export async function getFacebookSpendMetrics(startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return null;
  
  const formatDate = (date: Date) => date.toISOString().split("T")[0];
  const startStr = formatDate(startDate);
  const endStr = formatDate(endDate);
  
  const spendData = await db.select({
    totalSpend: sum(facebookSpends.spend),
    totalImpressions: sum(facebookSpends.impressions),
    totalClicks: sum(facebookSpends.clicks),
    totalConversions: sum(facebookSpends.conversions),
  }).from(facebookSpends)
    .where(and(
      gte(facebookSpends.date, startStr),
      lte(facebookSpends.date, endStr)
    ));
  
  return spendData.length > 0 ? spendData[0] : null;
}

/**
 * Bling OAuth Tokens - Query helpers
 */
export async function getBlingTokenByUserId(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(blingTokens).where(eq(blingTokens.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function upsertBlingToken(token: InsertBlingToken) {
  const db = await getDb();
  if (!db) return;
  
  const existing = await db.select().from(blingTokens)
    .where(eq(blingTokens.userId, token.userId!))
    .limit(1);
  
  if (existing.length > 0) {
    await db.update(blingTokens)
      .set({
        accessToken: token.accessToken,
        refreshToken: token.refreshToken,
        expiresAt: token.expiresAt,
        ...(token.refreshTokenExpiresAt !== undefined && { refreshTokenExpiresAt: token.refreshTokenExpiresAt }),
        ...(token.lastRefreshAttempt !== undefined && { lastRefreshAttempt: token.lastRefreshAttempt }),
        ...(token.refreshFailCount !== undefined && { refreshFailCount: token.refreshFailCount }),
      })
      .where(eq(blingTokens.userId, token.userId!));
  } else {
    await db.insert(blingTokens).values(token);
  }
}


/**
 * Produtos vendidos - Query helpers
 */
export async function getProductsSoldByDateRange(startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return [];
  
  const result = await db.select({
    productId: sales.productId,
    productName: products.name,
    quantity: count(),
    totalSales: sum(sales.salePrice),
    totalCost: sum(sales.costPrice),
    totalProfit: sum(sales.profit),
    lastSaleDate: sql<string>`MAX(${sales.saleDate})`,
  }).from(sales)
    .leftJoin(products, eq(sales.productId, products.id))
    .where(and(
      gte(sales.saleDate, startDate),
      lte(sales.saleDate, endDate)
    ))
    .groupBy(sales.productId)
    .orderBy(sql`SUM(${sales.profit}) DESC`);
  
  return result.map(row => ({
    productId: row.productId,
    productName: row.productName || 'Produto Desconhecido',
    quantity: Number(row.quantity) || 0,
    totalSales: Number(row.totalSales) || 0,
    totalCost: Number(row.totalCost) || 0,
    totalProfit: Number(row.totalProfit) || 0,
    lastSaleDate: row.lastSaleDate,
  }));
}

export async function getProductsSoldDetail(startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return [];
  
  const result = await db.select({
    saleId: sales.id,
    blingOrderId: sales.blingOrderId,
    productId: sales.productId,
    productName: products.name,
    quantity: sales.quantity,
    salePrice: sales.salePrice,
    costPrice: sales.costPrice,
    profit: sales.profit,
    profitMargin: sales.profitMargin,
    saleDate: sales.saleDate,
  }).from(sales)
    .leftJoin(products, eq(sales.productId, products.id))
    .where(and(
      gte(sales.saleDate, startDate),
      lte(sales.saleDate, endDate)
    ))
    .orderBy(sales.saleDate);
  
  return result.map(row => ({
    saleId: row.saleId,
    blingOrderId: row.blingOrderId,
    productId: row.productId,
    productName: row.productName || 'Produto Desconhecido',
    quantity: row.quantity,
    salePrice: Number(row.salePrice) || 0,
    costPrice: Number(row.costPrice) || 0,
    profit: Number(row.profit) || 0,
    profitMargin: row.profitMargin,
    saleDate: row.saleDate,
  }));
}


/**
 * Busca campanhas com produtos mapeados automaticamente
 */
export async function getCampaignsWithProducts(
  campaigns: Array<{ id: string; name: string; spend: number; impressions: number; clicks: number; conversions: number }>,
  startDate: Date,
  endDate: Date
) {
  const db = await getDb();
  if (!db) return [];
  
  // Buscar todos os produtos
  const allProducts = await db.select().from(products);
  
  // Para cada campanha, encontrar o produto mais similar
  return campaigns.map(campaign => {
    let bestMatch = null;
    let bestScore = 0;
    
    for (const product of allProducts) {
      // Calcular similaridade entre nome da campanha e nome do produto
      const score = calculateSimilarity(campaign.name, product.name);
      
      if (score > bestScore && score >= 60) { // Mínimo 60% de similaridade
        bestScore = score;
        bestMatch = product;
      }
    }
    
    return {
      campaignId: campaign.id,
      campaignName: campaign.name,
      campaignSpend: campaign.spend,
      campaignImpressions: campaign.impressions,
      campaignClicks: campaign.clicks,
      campaignConversions: campaign.conversions,
      productId: bestMatch?.id,
      productName: bestMatch?.name,
      productCost: bestMatch?.costPrice,
      matchScore: bestScore,
    };
  });
}

/**
 * Função de matching automático entre nome da campanha e nome do produto
 */
function calculateSimilarity(str1: string, str2: string): number {
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();
  
  if (s1 === s2) return 100;
  if (s1.includes(s2) || s2.includes(s1)) return 80;
  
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

/**
 * Busca vendas de um produto específico por período
 */
export async function getSalesForProduct(productId: number, startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return null;
  
  const result = await db.select({
    totalSales: sum(sales.salePrice),
    totalCost: sum(sales.costPrice),
    totalProfit: sum(sales.profit),
    totalItems: count(),
  }).from(sales)
    .where(and(
      eq(sales.productId, productId),
      gte(sales.saleDate, startDate),
      lte(sales.saleDate, endDate)
    ));
  
  return result.length > 0 ? result[0] : null;
}

// ─── Exchange Helpers ────────────────────────────────────────────────────────

import { exchanges, InsertExchange } from "../drizzle/schema";

export async function upsertExchange(exchange: InsertExchange): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    await db.insert(exchanges).values(exchange).onDuplicateKeyUpdate({
      set: {
        quantity: exchange.quantity,
        costPrice: exchange.costPrice,
        reason: exchange.reason,
        exchangeDate: exchange.exchangeDate,
      },
    });
  } catch (error) {
    console.error("[Database] Error upserting exchange:", error);
    throw error;
  }
}

export async function getExchangeMetrics(startDate?: Date, endDate?: Date) {
  const db = await getDb();
  if (!db) return null;

  const start = startDate ?? new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const end = endDate ?? new Date();

  const result = await db.execute(sql`
    SELECT
      COUNT(*) as totalExchanges,
      COALESCE(SUM(e.quantity), 0) as totalQuantity,
      COALESCE(SUM(e.costPrice * e.quantity), 0) as totalCost
    FROM exchanges e
    WHERE e.exchangeDate >= ${start} AND e.exchangeDate <= ${end}
  `);

  const row = (result[0] as unknown as any[])[0] as any;
  return {
    totalExchanges: Number(row?.totalExchanges ?? 0),
    totalQuantity: Number(row?.totalQuantity ?? 0),
    totalCost: Number(row?.totalCost ?? 0),
  };
}

export async function getExchangesByPeriod(startDate?: Date, endDate?: Date) {
  const db = await getDb();
  if (!db) return [];

  const start = startDate ?? new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const end = endDate ?? new Date();

  const result = await db.execute(sql`
    SELECT
      e.id,
      e.blingOrderId,
      e.quantity,
      e.costPrice,
      e.reason,
      e.exchangeDate,
      e.createdAt,
      p.name as productName,
      p.salePrice as productSalePrice
    FROM exchanges e
    LEFT JOIN products p ON e.productId = p.id
    WHERE e.exchangeDate >= ${start} AND e.exchangeDate <= ${end}
    ORDER BY e.exchangeDate DESC
  `);

  return (result[0] as unknown as any[]).map((row: any) => ({
    id: Number(row.id),
    blingOrderId: String(row.blingOrderId),
    quantity: Number(row.quantity),
    costPrice: Number(row.costPrice),
    reason: row.reason ? String(row.reason) : null,
    exchangeDate: new Date(row.exchangeDate),
    createdAt: new Date(row.createdAt),
    productName: row.productName ? String(row.productName) : "Produto desconhecido",
    productSalePrice: Number(row.productSalePrice ?? 0),
  }));
}

export async function getExchangeRateByPeriod(startDate?: Date, endDate?: Date) {
  const db = await getDb();
  if (!db) return { exchangeRate: 0, totalSales: 0, totalExchanges: 0 };

  const start = startDate ?? new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const end = endDate ?? new Date();

  const salesResult = await db.execute(sql`
    SELECT COUNT(*) as totalSales FROM sales
    WHERE saleDate >= ${start} AND saleDate <= ${end}
  `);

  const exchangeResult = await db.execute(sql`
    SELECT COUNT(*) as totalExchanges FROM exchanges
    WHERE exchangeDate >= ${start} AND exchangeDate <= ${end}
  `);

  const totalSales = Number((salesResult[0] as unknown as any[])[0]?.totalSales ?? 0);
  const totalExchanges = Number((exchangeResult[0] as unknown as any[])[0]?.totalExchanges ?? 0);
  const exchangeRate = totalSales > 0 ? (totalExchanges / totalSales) * 100 : 0;

  return { exchangeRate, totalSales, totalExchanges };
}
