import { getBlingTokenByUserId } from "./db";
import type { InsertProduct } from "../drizzle/schema";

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
 * Sincroniza produtos da API v3 do Bling usando token OAuth
 */
export async function syncProductsFromBlingV3(userId: number): Promise<InsertProduct[]> {
  const blingToken = await getBlingTokenByUserId(userId);
  
  if (!blingToken) {
    throw new Error("Usuário não autorizado no Bling. Faça login primeiro.");
  }

  const accessToken = blingToken.accessToken;

  try {
    const url = `https://api.bling.com.br/Api/v3/produtos?limite=100`;
    
    const response = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Accept": "application/json",
      },
    });

    if (response.status === 401) {
      console.error("[Bling V3] Token expirado ou inválido (401)");
      throw new Error("Token do Bling expirou. Por favor, reconecte sua conta.");
    }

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

    console.log(`[Bling V3] Sincronizados ${data.data.length} produtos`);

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
      };
    });
  } catch (error) {
    console.error("[Bling V3 Service] Error fetching products:", error);
    throw error;
  }
}

/**
 * Busca pedidos de venda do Bling com paginacao completa
 */
export async function fetchOrdersFromBlingV3(
  userId: number,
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
  const blingToken = await getBlingTokenByUserId(userId);
  
  if (!blingToken) {
    throw new Error("Usuário não autorizado no Bling. Faça login primeiro.");
  }

  const accessToken = blingToken.accessToken;

  try {
    let todosPedidos: any[] = [];
    let pagina = 1;
    let temMais = true;

    const dataInicio = startDate ? startDate.toISOString().split('T')[0] : undefined;
    const dataFim = endDate ? endDate.toISOString().split('T')[0] : undefined;

    // Loop de paginacao para buscar TODOS os pedidos
    while (temMais) {
      // Aguardar 500ms entre requisicoes para evitar rate limiting
      if (pagina > 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      let url = `https://api.bling.com.br/Api/v3/pedidos/vendas?limite=100&pagina=${pagina}&situacao=9`;

      if (dataInicio) {
        url += `&dataInicial=${dataInicio}`;
      }
      if (dataFim) {
        url += `&dataFinal=${dataFim}`;
      }

      console.log(`[Bling V3] Buscando pagina ${pagina}...`);

      const response = await fetch(url, {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Accept": "application/json",
        },
      });

      if (response.status === 401) {
        console.error("[Bling V3] Token expirado ou inválido (401)");
        throw new Error("Token do Bling expirou. Por favor, reconecte sua conta.");
      }

      if (!response.ok) {
        const errorData = await response.text();
        console.error("[Bling V3] API Error:", errorData);
        throw new Error(`Bling API v3 Error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as BlingV3Response<any>;
      const pedidos = data.data || [];

      if (pedidos.length === 0) {
        temMais = false;
        break;
      }

      todosPedidos = [...todosPedidos, ...pedidos];
      temMais = pedidos.length === 100;
      pagina++;
    }

    console.log(`[Bling V3] Total de ${todosPedidos.length} pedidos buscados com paginacao`);

    if (todosPedidos.length === 0) {
      return [];
    }

    // Retornar pedidos com total
    return todosPedidos.map((pedido: any) => ({
      id: String(pedido.id),
      total: pedido.total || 0,
      date: pedido.dataEmissao || pedido.data || new Date().toISOString().split('T')[0],
      items: [
        {
          productId: "venda_total",
          quantity: 1,
          price: pedido.total || 0,
        },
      ],
    })) as any;
  } catch (error) {
    console.error("[Bling V3 Service] Error fetching orders:", error);
    throw error;
  }
}
