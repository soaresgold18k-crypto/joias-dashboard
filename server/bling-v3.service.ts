import { getBlingTokenByUserId, upsertBlingToken } from "./db";
import { refreshAccessToken, calculateExpirationDate, isTokenExpired } from "./bling-oauth.service";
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
  let blingToken = await getBlingTokenByUserId(userId);
  
  if (!blingToken) {
    throw new Error("Usuário não autorizado no Bling. Faça login primeiro.");
  }

  // Verificar se token está expirado e renovar se necessário
  if (blingToken.expiresAt && isTokenExpired(blingToken.expiresAt)) {
    console.log("[Bling V3] Token expirado, renovando...");
    if (blingToken.refreshToken) {
      try {
        const refreshedToken = await refreshAccessToken(blingToken.refreshToken);
        const expiresAt = calculateExpirationDate(refreshedToken.expires_in);
        
        await upsertBlingToken({
          userId,
          accessToken: refreshedToken.access_token,
          refreshToken: refreshedToken.refresh_token || blingToken.refreshToken,
          expiresAt,
        });
        
        const updatedToken = await getBlingTokenByUserId(userId);
        if (!updatedToken) throw new Error("Failed to update token");
        blingToken = updatedToken;
        console.log("[Bling V3] Token renovado com sucesso");
      } catch (error) {
        console.error("[Bling V3] Erro ao renovar token:", error);
        throw new Error("Token do Bling expirou. Por favor, reconecte sua conta.");
      }
    }
  }

  let accessToken = blingToken.accessToken;

  try {
    const url = `https://api.bling.com.br/Api/v3/produtos?limite=100`;
    
    const response = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Accept": "application/json",
      },
    });

    if (response.status === 401) {
      console.error("[Bling V3] Token expirado ou inválido (401), tentando renovar...");
      if (blingToken.refreshToken) {
        try {
          const refreshedToken = await refreshAccessToken(blingToken.refreshToken);
          const expiresAt = calculateExpirationDate(refreshedToken.expires_in);
          
          await upsertBlingToken({
            userId,
            accessToken: refreshedToken.access_token,
            refreshToken: refreshedToken.refresh_token || blingToken.refreshToken,
            expiresAt,
          });
          
          const updatedToken = await getBlingTokenByUserId(userId);
          if (updatedToken) {
            blingToken = updatedToken;
            accessToken = blingToken.accessToken;
          }
          console.log("[Bling V3] Token renovado, tentando novamente...");
          
          // Retry a requisição com o novo token
          const retryResponse = await fetch(url, {
            headers: {
              "Authorization": `Bearer ${accessToken}`,
              "Accept": "application/json",
            },
          });
          
          if (!retryResponse.ok) {
            const errorData = await retryResponse.text();
            console.error("[Bling V3] API Error after refresh:", errorData);
            throw new Error(`Bling API v3 Error: ${retryResponse.status} ${retryResponse.statusText}`);
          }
          
          const data = (await retryResponse.json()) as BlingV3Response<BlingV3Product>;
          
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
          console.error("[Bling V3] Erro ao renovar token:", error);
          throw new Error("Token do Bling expirou. Por favor, reconecte sua conta.");
        }
      } else {
        throw new Error("Token do Bling expirou. Por favor, reconecte sua conta.");
      }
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
 * Busca pedidos de venda do Bling com paginacao completa e refresh automático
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
  let blingToken = await getBlingTokenByUserId(userId);
  
  if (!blingToken) {
    throw new Error("Usuário não autorizado no Bling. Faça login primeiro.");
  }

  // Verificar se token está expirado e renovar se necessário
  if (blingToken.expiresAt && isTokenExpired(blingToken.expiresAt)) {
    console.log("[Bling V3] Token expirado, renovando...");
    if (blingToken.refreshToken) {
      try {
        const refreshedToken = await refreshAccessToken(blingToken.refreshToken);
        const expiresAt = calculateExpirationDate(refreshedToken.expires_in);
        
        await upsertBlingToken({
          userId,
          accessToken: refreshedToken.access_token,
          refreshToken: refreshedToken.refresh_token || blingToken.refreshToken,
          expiresAt,
        });
        
        const updatedToken = await getBlingTokenByUserId(userId);
        if (!updatedToken) throw new Error("Failed to update token");
        blingToken = updatedToken;
        console.log("[Bling V3] Token renovado com sucesso");
      } catch (error) {
        console.error("[Bling V3] Erro ao renovar token:", error);
        throw new Error("Token do Bling expirou. Por favor, reconecte sua conta.");
      }
    }
  }

  let accessToken = blingToken.accessToken;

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
        console.error("[Bling V3] Token expirado ou inválido (401), tentando renovar...");
        if (blingToken.refreshToken) {
          try {
            const refreshedToken = await refreshAccessToken(blingToken.refreshToken);
            const expiresAt = calculateExpirationDate(refreshedToken.expires_in);
            
            await upsertBlingToken({
              userId,
              accessToken: refreshedToken.access_token,
              refreshToken: refreshedToken.refresh_token || blingToken.refreshToken,
              expiresAt,
            });
            
            const updatedToken = await getBlingTokenByUserId(userId);
            if (updatedToken) {
              blingToken = updatedToken;
              accessToken = blingToken.accessToken;
            }
            console.log("[Bling V3] Token renovado, tentando novamente...");
            
            // Retry a requisição com o novo token
            const retryResponse = await fetch(url, {
              headers: {
                "Authorization": `Bearer ${accessToken}`,
                "Accept": "application/json",
              },
            });
            
            if (!retryResponse.ok) {
              const errorData = await retryResponse.text();
              console.error("[Bling V3] API Error after refresh:", errorData);
              throw new Error(`Bling API v3 Error: ${retryResponse.status} ${retryResponse.statusText}`);
            }
            
            const data = (await retryResponse.json()) as BlingV3Response<any>;
            const pedidos = data.data || [];

            if (pedidos.length === 0) {
              temMais = false;
              break;
            }

            todosPedidos = [...todosPedidos, ...pedidos];
            temMais = pedidos.length === 100;
            pagina++;
            continue;
          } catch (error) {
            console.error("[Bling V3] Erro ao renovar token:", error);
            throw new Error("Token do Bling expirou. Por favor, reconecte sua conta.");
          }
        } else {
          throw new Error("Token do Bling expirou. Por favor, reconecte sua conta.");
        }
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
