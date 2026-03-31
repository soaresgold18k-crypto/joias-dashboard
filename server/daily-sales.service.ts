import { getDb } from "./db";
import { sales } from "../drizzle/schema";
import { and, gte, lte, sql } from "drizzle-orm";

export interface DailySale {
  date: string;
  totalSales: number;
  totalCost: number;
  totalProfit: number;
  quantity: number;
}

/**
 * Busca vendas diárias do Bling
 */
export async function getDailySales(startDate: Date, endDate: Date): Promise<DailySale[]> {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[Daily Sales] Database connection failed!");
      return [];
    }
    
    // Ajustar endDate para incluir o dia inteiro (até 23:59:59)
    const adjustedEndDate = new Date(endDate);
    adjustedEndDate.setHours(23, 59, 59, 999);
    
    console.log("[Daily Sales] Buscando vendas de", startDate.toISOString(), "até", adjustedEndDate.toISOString());

    // Usar Drizzle ORM para query com GROUP BY
    // Usar ANY_VALUE() para evitar erro only_full_group_by do MySQL
    const result = await db
      .select({
        date: sql<string>`ANY_VALUE(CAST(${sales.saleDate} AS DATE))`.as('date'),
        totalSales: sql<number>`SUM(${sales.salePrice})`.as('totalSales'),
        totalCost: sql<number>`SUM(${sales.costPrice})`.as('totalCost'),
        totalProfit: sql<number>`SUM(${sales.profit})`.as('totalProfit'),
        quantity: sql<number>`COUNT(*)`.as('quantity'),
      })
      .from(sales)
      .where(
        and(
          gte(sales.saleDate, startDate),
          lte(sales.saleDate, adjustedEndDate)
        )
      )
      .groupBy(sql`CAST(${sales.saleDate} AS DATE)`)
      .orderBy(sql`CAST(${sales.saleDate} AS DATE) ASC`);

    const mapped = result.map(row => ({
      date: row.date || "",
      totalSales: Number(row.totalSales) || 0,
      totalCost: Number(row.totalCost) || 0,
      totalProfit: Number(row.totalProfit) || 0,
      quantity: Number(row.quantity) || 0,
    }));
    return mapped;
  } catch (error) {
    console.error("[Daily Sales] Error fetching daily sales:", error);
    return [];
  }
}

/**
 * Busca total de vendas por período
 */
export async function getTotalSalesByPeriod(startDate: Date, endDate: Date) {
  try {
    const db = await getDb();
    if (!db) return null;

    const result = await db
      .select({
        totalSales: sql<number>`SUM(${sales.salePrice})`.as("totalSales"),
        totalCost: sql<number>`SUM(${sales.costPrice})`.as("totalCost"),
        totalProfit: sql<number>`SUM(${sales.profit})`.as("totalProfit"),
        quantity: sql<number>`COUNT(*)`.as("quantity"),
      })
      .from(sales)
      .where(
        and(
          gte(sales.saleDate, startDate),
          lte(sales.saleDate, endDate)
        )
      );

    return result.length > 0
      ? {
          totalSales: Number(result[0].totalSales) || 0,
          totalCost: Number(result[0].totalCost) || 0,
          totalProfit: Number(result[0].totalProfit) || 0,
          quantity: Number(result[0].quantity) || 0,
        }
      : null;
  } catch (error) {
    console.error("[Daily Sales] Error fetching total sales:", error);
    return null;
  }
}
