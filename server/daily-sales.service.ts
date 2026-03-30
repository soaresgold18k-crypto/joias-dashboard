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
    if (!db) return [];

    // Usar raw query para evitar problemas com GROUP BY
    const result = await db.execute(sql`
      SELECT 
        CAST(${sales.saleDate} AS DATE) as date,
        SUM(${sales.salePrice}) as totalSales,
        SUM(${sales.costPrice}) as totalCost,
        SUM(${sales.profit}) as totalProfit,
        COUNT(*) as quantity
      FROM ${sales}
      WHERE ${sales.saleDate} >= ${startDate} AND ${sales.saleDate} <= ${endDate}
      GROUP BY CAST(${sales.saleDate} AS DATE)
      ORDER BY CAST(${sales.saleDate} AS DATE) ASC
    `);

    return (result as any[]).map(row => ({
      date: row.date ? new Date(row.date).toISOString().split('T')[0] : "",
      totalSales: Number(row.totalSales) || 0,
      totalCost: Number(row.totalCost) || 0,
      totalProfit: Number(row.totalProfit) || 0,
      quantity: Number(row.quantity) || 0,
    }));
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
