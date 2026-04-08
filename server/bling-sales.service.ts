import { getBlingTokenByUserId, getDb } from "./db";
import { fetchOrdersFromBlingV3 } from "./bling-v3.service";
import { sales } from "../drizzle/schema";
import { eq } from "drizzle-orm";

export async function syncSalesFromBling(userId: number, startDate?: Date, endDate?: Date): Promise<number> {
  try {
    const blingToken = await getBlingTokenByUserId(userId);
    if (!blingToken) {
      throw new Error("Usuário não autorizado no Bling.");
    }

    const end = endDate || new Date();
    const start = startDate || new Date(end.getTime() - 90 * 24 * 60 * 60 * 1000);

    const orders = await fetchOrdersFromBlingV3(userId, start, end);

    if (orders.length === 0) return 0;

    const db = await getDb();
    if (!db) return 0;

    let syncedCount = 0;

    for (const order of orders as any[]) {
      try {
        // USA O ID REAL DO PEDIDO — não agrupa por dia
        const orderId = String(order.id || order.numero);
        const orderDate = order.date ? new Date(order.date) : new Date();
        const salePriceCents = Math.round(Number(order.total || 0) * 100);

        const existing = await db
          .select()
          .from(sales)
          .where(eq(sales.blingOrderId, orderId));

        if (existing.length > 0) {
          await db.update(sales)
            .set({ salePrice: salePriceCents, profit: salePriceCents })
            .where(eq(sales.blingOrderId, orderId));
        } else {
          await db.insert(sales).values({
            blingOrderId: orderId,
            productId: 1,
            quantity: 1,
            salePrice: salePriceCents,
            costPrice: 0,
            profit: salePriceCents,
            profitMargin: 100,
            saleDate: orderDate,
          });
        }

        syncedCount++;
      } catch (error) {
        console.error(`Erro ao salvar pedido ${order.id}:`, error);
      }
    }

    return syncedCount;
  } catch (error) {
    console.error("[Bling Sales] Erro:", error);
    throw error;
  }
}
