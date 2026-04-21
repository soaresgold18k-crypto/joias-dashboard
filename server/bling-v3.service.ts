/**
 * Serviço de chamadas à API Bling v3
 *
 * Usa um helper centralizado `ensureFreshToken` que:
 *  1. Verifica se o access_token está prestes a expirar (< 15 min)
 *  2. Se sim, usa o refresh_token para obter um novo par de tokens
 *  3. Salva o novo access_token e refresh_token no banco
 *  4. Em caso de erro 401 durante uma chamada, tenta refresh imediato antes de falhar
 */
import { getBlingTokenByUserId, upsertBlingToken } from "./db";
import {
  refreshAccessToken,
  calculateExpirationDate,
  calculateRefreshTokenExpirationDate,
  isTokenExpired,
  BlingRefreshTokenExpiredError,
} from "./bling-oauth.service";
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
 * Garante que o token Bling está fresco antes de fazer chamadas à API
 * Renova automaticamente se necessário
 * Lança BlingRefreshTokenExpiredError se o refresh_token expirou
 */
async function ensureFreshToken(userId: number) {
  let blingToken = await getBlingTokenByUserId(userId);

  if (!blingToken) {
    throw new Error("Usuário não autorizado no Bling. Faça login primeiro.");
  }

  // Verificar se o access_token precisa ser renovado (expira nos próximos 15 min)
  if (isTokenExpired(blingToken.expiresAt)) {
    if (!blingToken.refreshToken) {
      throw new Error("Sem refresh_token disponível. Reconecte o Bling.");
    }

    console.log("[Bling V3] 🔄 Renovando access_token antes da chamada...");

    const refreshedToken = await refreshAccessToken(blingToken.refreshToken);
    const expiresAt = calculateExpirationDate(refreshedToken.expires_in);
    const newRefreshToken = refreshedToken.refresh_token || blingToken.refreshToken;
    const refreshTokenExpiresAt = refreshedToken.refresh_token
      ? calculateRefreshTokenExpirationDate()
      : blingToken.refreshTokenExpiresAt;

    await upsertBlingToken({
      userId,
      accessToken: refreshedToken.access_token,
      refreshToken: newRefreshToken,
      expiresAt,
      refreshTokenExpiresAt: refreshTokenExpiresAt ?? undefined,
      refreshFailCount: 0,
    });

    const updatedToken = await getBlingTokenByUserId(userId);
    if (!updatedToken) throw new Error("Falha ao atualizar token no banco");
    blingToken = updatedToken;
    console.log("[Bling V3] ✅ Token renovado com sucesso");
  }

  return blingToken;
}

/**
 * Faz uma requisição à API Bling com retry automático em caso de 401
 */
async function blingFetch(url: string, accessToken: string, userId: number): Promise<Response> {
  const response = await fetch(url, {
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Accept": "application/json",
    },
  });

  // Se receber 401, tentar renovar o token e repetir a requisição
  if (response.status === 401) {
    console.warn("[Bling V3] Recebeu 401 — tentando renovar token e repetir...");

    const blingToken = await getBlingTokenByUserId(userId);
    if (!blingToken?.refreshToken) {
      throw new Error("Token do Bling expirou e não há refresh_token. Reconecte o Bling.");
    }

    // Pode lançar BlingRefreshTokenExpiredError se o refresh_token também expirou
    const refreshedToken = await refreshAccessToken(blingToken.refreshToken);
    const expiresAt = calculateExpirationDate(refreshedToken.expires_in);
    const newRefreshToken = refreshedToken.refresh_token || blingToken.refreshToken;

    await upsertBlingToken({
      userId,
      accessToken: refreshedToken.access_token,
      refreshToken: newRefreshToken,
      expiresAt,
      refreshTokenExpiresAt: refreshedToken.refresh_token
        ? calculateRefreshTokenExpirationDate()
        : blingToken.refreshTokenExpiresAt ?? undefined,
      refreshFailCount: 0,
    });

    console.log("[Bling V3] ✅ Token renovado após 401, repetindo requisição...");

    // Repetir a requisição com o novo token
    return fetch(url, {
      headers: {
        "Authorization": `Bearer ${refreshedToken.access_token}`,
        "Accept": "application/json",
      },
    });
  }

  return response;
}

/**
 * Sincroniza produtos da API v3 do Bling usando token OAuth
 */
export async function syncProductsFromBlingV3(userId: number): Promise<InsertProduct[]> {
  const blingToken = await ensureFreshToken(userId);
  const accessToken = blingToken.accessToken;

  try {
    const url = `https://api.bling.com.br/Api/v3/produtos?limite=100`;
    const response = await blingFetch(url, accessToken, userId);

    if (!response.ok) {
      const errorData = await response.text();
      console.error("[Bling V3] API Error:", errorData);
      throw new Error(`Bling API v3 Error: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as BlingV3Response<BlingV3Product>;

    if (!data.data || data.data.length === 0) {
      console.log("[Bling V3] Nenhum produto encontrado");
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
    // Propagar BlingRefreshTokenExpiredError diretamente para que o scheduler possa identificar
    if (error instanceof BlingRefreshTokenExpiredError) {
      throw error;
    }
    console.error("[Bling V3 Service] Erro ao buscar produtos:", error);
    throw error;
  }
}

/**
 * Busca pedidos de venda do Bling com paginação completa e refresh automático
 */
export async function fetchOrdersFromBlingV3(
  userId: number,
  startDate?: Date,
  endDate?: Date
): Promise<
  Array<{
    id: string;
    total: number;
    date?: string;
    items: Array<{
      productId: string;
      quantity: number;
      price: number;
    }>;
  }>
> {
  const blingToken = await ensureFreshToken(userId);
  let accessToken = blingToken.accessToken;

  try {
    let todosPedidos: any[] = [];
    let pagina = 1;
    let temMais = true;

    const dataInicio = startDate ? startDate.toISOString().split("T")[0] : undefined;
    const dataFim = endDate ? endDate.toISOString().split("T")[0] : undefined;

    // Loop de paginação para buscar TODOS os pedidos
    while (temMais) {
      // Aguardar 500ms entre requisições para evitar rate limiting
      if (pagina > 1) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }

      let url = `https://api.bling.com.br/Api/v3/pedidos/vendas?limite=100&pagina=${pagina}&situacao=9`;

      if (dataInicio) url += `&dataInicial=${dataInicio}`;
      if (dataFim) url += `&dataFinal=${dataFim}`;

      console.log(`[Bling V3] Buscando pagina ${pagina}...`);

      const response = await blingFetch(url, accessToken, userId);

      // Atualizar accessToken caso tenha sido renovado pelo blingFetch
      const freshToken = await getBlingTokenByUserId(userId);
      if (freshToken) accessToken = freshToken.accessToken;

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

    return todosPedidos.map((pedido: any) => ({
      id: String(pedido.id),
      total: pedido.total || 0,
      date: pedido.dataEmissao || pedido.data || new Date().toISOString().split("T")[0],
      items: [
        {
          productId: "venda_total",
          quantity: 1,
          price: pedido.total || 0,
        },
      ],
    })) as any;
  } catch (error) {
    // Propagar BlingRefreshTokenExpiredError diretamente para que o scheduler possa identificar
    if (error instanceof BlingRefreshTokenExpiredError) {
      throw error;
    }
    console.error("[Bling V3 Service] Erro ao buscar pedidos:", error);
    throw error;
  }
}
