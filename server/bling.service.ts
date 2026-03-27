import { ENV } from "./_core/env";
import { InsertProduct } from "../drizzle/schema";

interface BlingProduct {
  id: string;
  descricao: string;
  descricaoComplementar?: string;
  preco: number;
  precoCusto?: number;
}

interface BlingProdutoResponse {
  retorno: {
    produtos?: Array<{
      produto: BlingProduct;
    }>;
    erros?: Array<{
      erro?: {
        msg: string;
      };
      msg?: string;
    }>;
  };
}

interface BlingOrder {
  id: string;
  numero: string;
  data: string;
  itens: Array<{
    item: {
      codigo: string;
      descricao: string;
      quantidade: number;
      preco: number;
    };
  }>;
  total: number;
}

interface BlingPedidoResponse {
  retorno: {
    pedidos?: Array<{
      pedido: BlingOrder;
    }>;
    erros?: Array<{
      erro?: {
        msg: string;
      };
      msg?: string;
    }>;
  };
}

/**
 * Sincroniza produtos da API do Bling
 * Retorna um array de produtos formatados para inserção no banco
 */
export async function syncProductsFromBling(): Promise<InsertProduct[]> {
  if (!ENV.blingApiKey) {
    throw new Error("BLING_API_KEY not configured");
  }

  const url = `https://bling.com.br/Api/v2/produtos/json/&apikey=${ENV.blingApiKey}&limite=100`;

  try {
    const response = await fetch(url);
    const data = (await response.json()) as BlingProdutoResponse;

    if (data.retorno.erros && data.retorno.erros.length > 0) {
      const errorMsg = data.retorno.erros[0]?.erro?.msg || data.retorno.erros[0]?.msg || 'Erro desconhecido';
      throw new Error(`Bling API Error: ${errorMsg}`);
    }

    if (!data.retorno.produtos || data.retorno.produtos.length === 0) {
      return [];
    }

    return data.retorno.produtos.map((item) => {
      const produto = item.produto;
      const costPrice = produto.precoCusto ? Math.round(produto.precoCusto * 100) : 0;
      const salePrice = Math.round(produto.preco * 100);
      const profitMargin = costPrice > 0 ? Math.round(((salePrice - costPrice) / salePrice) * 100) : 0;

      return {
        blingId: produto.id,
        name: produto.descricao,
        description: produto.descricaoComplementar,
        costPrice,
        salePrice,
        profitMargin,
      };
    });
  } catch (error) {
    console.error("[Bling Service] Error syncing products:", error);
    throw error;
  }
}

/**
 * Busca pedidos/vendas da API do Bling
 * Retorna array de pedidos do período especificado
 */
export async function fetchOrdersFromBling(startDate: Date, endDate: Date): Promise<BlingOrder[]> {
  if (!ENV.blingApiKey) {
    throw new Error("BLING_API_KEY not configured");
  }

  const formatDate = (date: Date) => date.toISOString().split("T")[0];
  const dataInicio = formatDate(startDate);
  const dataFim = formatDate(endDate);

  const url = `https://bling.com.br/Api/v2/pedidos/json/&apikey=${ENV.blingApiKey}&dataInicio=${dataInicio}&dataFim=${dataFim}&limite=100`;

  try {
    const response = await fetch(url);
    const data = (await response.json()) as BlingPedidoResponse;

    if (data.retorno.erros && data.retorno.erros.length > 0) {
      const errorMsg = data.retorno.erros[0]?.erro?.msg || data.retorno.erros[0]?.msg || 'Erro desconhecido';
      throw new Error(`Bling API Error: ${errorMsg}`);
    }

    if (!data.retorno.pedidos || data.retorno.pedidos.length === 0) {
      return [];
    }

    return data.retorno.pedidos.map((item) => item.pedido);
  } catch (error) {
    console.error("[Bling Service] Error fetching orders:", error);
    throw error;
  }
}

/**
 * Calcula a margem de lucro percentual
 */
export function calculateProfitMargin(costPrice: number, salePrice: number): number {
  if (costPrice <= 0) return 0;
  return Math.round(((salePrice - costPrice) / salePrice) * 100);
}

/**
 * Calcula o lucro em centavos
 */
export function calculateProfit(costPrice: number, salePrice: number, quantity: number = 1): number {
  return (salePrice - costPrice) * quantity;
}
