import { ENV } from "./_core/env";
import { InsertProduct } from "../drizzle/schema";

interface BlingV3Product {
  id: number;
  nome: string;
  descricao?: string;
  valor: number;
  custo?: number;
  estoque?: {
    quantidade: number;
  };
}

interface BlingV3Response<T> {
  data: T[];
  meta?: {
    pagination?: {
      total: number;
      count: number;
      per_page: number;
      current_page: number;
      total_pages: number;
    };
  };
}

/**
 * Sincroniza produtos da API v3 do Bling
 */
export async function syncProductsFromBlingV3(): Promise<InsertProduct[]> {
  if (!ENV.blingApiKey) {
    throw new Error("BLING_API_KEY not configured");
  }

  try {
    const url = `https://api.bling.com.br/Api/v3/produtos?limite=100`;
    
    const response = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${ENV.blingApiKey}`,
        "Accept": "application/json",
      },
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error("[Bling V3] API Error:", errorData);
      throw new Error(`Bling API v3 Error: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as BlingV3Response<BlingV3Product>;

    if (!data.data || data.data.length === 0) {
      console.log("[Bling V3] No products found");
      return [];
    }

    return data.data.map((produto) => {
      const costPrice = produto.custo ? Math.round(produto.custo * 100) : 0;
      const salePrice = Math.round(produto.valor * 100);
      const profitMargin = costPrice > 0 ? Math.round(((salePrice - costPrice) / salePrice) * 100) : 0;

      return {
        blingId: String(produto.id),
        name: produto.nome,
        description: produto.descricao || null,
        costPrice,
        salePrice,
        profitMargin,
        lastSyncedAt: new Date(),
      };
    });
  } catch (error) {
    console.error("[Bling V3 Service] Error syncing products:", error);
    throw error;
  }
}

/**
 * Busca pedidos da API v3 do Bling
 */
export async function fetchOrdersFromBlingV3(
  startDate?: Date,
  endDate?: Date
): Promise<
  Array<{
    id: string;
    total: number;
    items: Array<{
      productId: string;
      quantity: number;
      price: number;
    }>;
  }>
> {
  if (!ENV.blingApiKey) {
    throw new Error("BLING_API_KEY not configured");
  }

  try {
    let url = `https://api.bling.com.br/Api/v3/pedidos?limite=100`;

    if (startDate) {
      url += `&dataEmissaoInicio=${startDate.toISOString()}`;
    }
    if (endDate) {
      url += `&dataEmissaoFim=${endDate.toISOString()}`;
    }

    const response = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${ENV.blingApiKey}`,
        "Accept": "application/json",
      },
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error("[Bling V3] API Error:", errorData);
      throw new Error(`Bling API v3 Error: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as BlingV3Response<any>;

    if (!data.data || data.data.length === 0) {
      return [];
    }

    return data.data.map((pedido) => ({
      id: String(pedido.id),
      total: pedido.total || 0,
      items: (pedido.itens || []).map((item: any) => ({
        productId: String(item.produto?.id || item.produtoId || ""),
        quantity: item.quantidade || 1,
        price: item.valor || 0,
      })),
    }));
  } catch (error) {
    console.error("[Bling V3 Service] Error fetching orders:", error);
    throw error;
  }
}
