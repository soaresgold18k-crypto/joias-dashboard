import { InsertSale } from "../drizzle/schema";
import { getBlingTokenByUserId, getProductByBlingId, upsertSale } from "./db";
import { fetchOrdersFromBlingV3 } from "./bling-v3.service";

/**
 * Sincroniza vendas do Bling para o banco de dados
 * Busca pedidos da API v3 do Bling e salva como vendas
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

    console.log(`[Bling Sales] Sincronizando vendas de ${start.toISOString().split('T')[0]} a ${end.toISOString().split('T')[0]}`);

    // Buscar pedidos do Bling
    const orders = await fetchOrdersFromBlingV3(userId, start, end);

    if (orders.length === 0) {
      console.log("[Bling Sales] Nenhum pedido encontrado");
      return 0;
    }

    let syncedCount = 0;

    // Processar cada pedido
    for (const order of orders) {
      try {
        // Processar cada item do pedido
        for (const item of order.items) {
          // Buscar produto pelo ID do Bling
          const product = await getProductByBlingId(item.productId);

          if (!product) {
            console.warn(`[Bling Sales] Produto ${item.productId} não encontrado no banco de dados`);
            continue;
          }

          // Calcular valores
          const quantity = item.quantity || 1;
          const salePrice = Math.round(item.price * 100); // Converter para centavos
          const costPrice = product.costPrice;
          const profit = salePrice - (costPrice * quantity);
          const profitMargin = salePrice > 0 ? Math.round((profit / salePrice) * 100) : 0;

          // Criar venda
          const sale: InsertSale = {
            blingOrderId: order.id,
            productId: product.id,
            quantity,
            salePrice,
            costPrice: costPrice * quantity,
            profit,
            profitMargin,
            saleDate: new Date(), // Usar data atual como padrão
          };

          // Salvar venda
          await upsertSale(sale);
          syncedCount++;
        }
      } catch (error) {
        console.error(`[Bling Sales] Erro ao processar pedido ${order.id}:`, error);
      }
    }

    console.log(`[Bling Sales] Sincronizados ${syncedCount} itens de venda`);
    return syncedCount;
  } catch (error) {
    console.error("[Bling Sales] Error syncing sales:", error);
    throw error;
  }
}
