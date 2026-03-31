import { getBlingTokenByUserId, getDb } from "./db";
import { fetchOrdersFromBlingV3 } from "./bling-v3.service";
import { sales } from "../drizzle/schema";
import { eq, and, gte, lte } from "drizzle-orm";

/**
 * Sincroniza vendas do Bling para o banco de dados
 * Busca pedidos com status "Atendido" da API v3 do Bling
 * Salva apenas o valor total por dia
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

    // DELETAR vendas antigas no período para evitar duplicação
    console.log(`[Bling Sales] Deletando vendas antigas de ${start.toISOString().split('T')[0]} a ${end.toISOString().split('T')[0]}...`);
    await db.delete(sales)
      .where(and(
        gte(sales.saleDate, start),
        lte(sales.saleDate, end)
      ));
    console.log(`[Bling Sales] Vendas antigas deletadas`);

    // Agrupar vendas por dia
    const salesByDay: Record<string, number> = {};

    for (const order of orders as any[]) {
      // Usar data do pedido (ou data atual se não houver)
      const orderDate = (order as any).date ? new Date((order as any).date) : new Date();
      const dateKey = orderDate.toISOString().split('T')[0];

      // Somar o total do pedido ao dia
      if (!salesByDay[dateKey]) {
        salesByDay[dateKey] = 0;
      }
      salesByDay[dateKey] += order.total;
    }

    console.log(`[Bling Sales] Total de vendas agrupadas por dia:`, salesByDay);

    // Salvar no banco de dados
    const db = await getDb();
    if (!db) {
      console.error("[Bling Sales] Database not available");
      return 0;
    }

    let syncedCount = 0;

    for (const [dateStr, totalValue] of Object.entries(salesByDay)) {
      try {
        const saleDate = new Date(dateStr);
        const salePrice = Math.round(totalValue * 100); // Converter para centavos

        // Verificar se já existe venda para esse dia
        const existingSale = await db
          .select()
          .from(sales)
          .where(
            eq(sales.blingOrderId, dateStr)
          );

        if (existingSale.length > 0) {
          console.log(`[Bling Sales] Venda para ${dateStr} já existe, atualizando...`);
          // Atualizar venda existente
          await db.update(sales)
            .set({
              salePrice,
              profit: salePrice,
            })
            .where(eq(sales.blingOrderId, dateStr));
          syncedCount++;
          continue;
        }

        // Inserir venda do dia
        await db.insert(sales).values({
          blingOrderId: dateStr,
          productId: 1, // ID do produto virtual (será criado)
          quantity: 1,
          salePrice,
          costPrice: 0,
          profit: salePrice,
          profitMargin: 100,
          saleDate,
        });

        console.log(`[Bling Sales] Venda inserida para ${dateStr}: R$ ${(totalValue).toFixed(2)}`);
        syncedCount++;
      } catch (error) {
        console.error(`[Bling Sales] Erro ao salvar venda para ${dateStr}:`, error);
      }
    }

    console.log(`[Bling Sales] Sincronizadas ${syncedCount} vendas`);
    return syncedCount;
  } catch (error) {
    console.error("[Bling Sales] Error syncing sales:", error);
    throw error;
  }
}
