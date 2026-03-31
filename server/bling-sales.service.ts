import { getBlingTokenByUserId, getDb } from "./db";
import { fetchOrdersFromBlingV3 } from "./bling-v3.service";
import { sales } from "../drizzle/schema";
import { eq, and, gte, lte } from "drizzle-orm";

/**
 * Sincroniza vendas do Bling para o banco de dados
 * Busca pedidos com status "Atendido" da API v3 do Bling
 * Salva CADA PEDIDO INDIVIDUALMENTE (não agrupa por dia)
 */
export async function syncSalesFromBling(userId: number, startDate?: Date, endDate?: Date): Promise<number> {
  try {
    // Verificar se usuário está autorizado no Bling
    const blingToken = await getBlingTokenByUserId(userId);
    if (!blingToken) {
      throw new Error("Usuário não autorizado no Bling. Faça login primeiro.");
    }

    // Se não houver datas, sincronizar últimos 90 dias
    const end = endDate || new Date();
    const start = startDate || new Date(end.getTime() - 90 * 24 * 60 * 60 * 1000);

    console.log(`[Bling Sales] Sincronizando vendas (Atendido) de ${start.toISOString().split('T')[0]} a ${end.toISOString().split('T')[0]}`);

    // Buscar pedidos do Bling com status "Atendido"
    const orders = await fetchOrdersFromBlingV3(userId, start, end);

    if (orders.length === 0) {
      console.log("[Bling Sales] Nenhum pedido encontrado");
      return 0;
    }

    console.log(`[Bling Sales] Total de ${orders.length} pedidos encontrados`);

    // Salvar no banco de dados
    const db = await getDb();
    if (!db) {
      console.error("[Bling Sales] Database not available");
      return 0;
    }

    let syncedCount = 0;

    // ✅ NOVO: Salvar CADA PEDIDO INDIVIDUALMENTE
    for (const order of orders as any[]) {
      try {
        const orderId = String(order.id);
        const orderDate = order.date ? new Date(order.date) : new Date();
        const orderTotal = order.total || 0;
        const salePrice = Math.round(orderTotal * 100); // Converter para centavos

        console.log(`[Bling Sales] Processando pedido ${orderId}: R$ ${orderTotal.toFixed(2)}`);

        // Verificar se pedido já foi sincronizado
        const existingSale = await db
          .select()
          .from(sales)
          .where(eq(sales.blingOrderId, orderId));

        if (existingSale.length > 0) {
          console.log(`[Bling Sales] Pedido ${orderId} já existe, atualizando...`);
          // Atualizar pedido existente
          await db.update(sales)
            .set({
              salePrice,
              profit: salePrice,
              saleDate: orderDate,
            })
            .where(eq(sales.blingOrderId, orderId));
          syncedCount++;
          continue;
        }

        // ✅ Inserir CADA PEDIDO como uma venda separada
        await db.insert(sales).values({
          blingOrderId: orderId,
          productId: 1, // ID do produto virtual
          quantity: 1,
          salePrice,
          costPrice: 0,
          profit: salePrice,
          profitMargin: 100,
          saleDate: orderDate,
        });

        console.log(`[Bling Sales] Pedido ${orderId} inserido: R$ ${orderTotal.toFixed(2)}`);
        syncedCount++;
      } catch (error) {
        console.error(`[Bling Sales] Erro ao salvar pedido ${order.id}:`, error);
      }
    }

    console.log(`[Bling Sales] Sincronizados ${syncedCount} pedidos individuais`);
    return syncedCount;
  } catch (error) {
    console.error("[Bling Sales] Error syncing sales:", error);
    throw error;
  }
}
