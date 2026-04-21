import { describe, it, expect, vi, beforeEach } from "vitest";
import { syncProductsFromBlingV3, fetchOrdersFromBlingV3 } from "./bling-v3.service";
import * as db from "./db";
import * as oauth from "./bling-oauth.service";

// Mock das dependências
vi.mock("./db");
vi.mock("./bling-oauth.service");

describe("Bling V3 Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("syncProductsFromBlingV3", () => {
    it("deve sincronizar produtos com token OAuth válido", async () => {
      const userId = 1;
      const mockToken = {
        accessToken: "valid_token_123",
        refreshToken: "refresh_token_123",
        expiresAt: new Date(Date.now() + 3600000), // 1 hora no futuro
      };

      vi.mocked(db.getBlingTokenByUserId).mockResolvedValue(mockToken as any);

      // Mock da resposta da API do Bling
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [
            {
              id: 1,
              nome: "Anel de Ouro",
              valor: 150.0,
              custo: 100.0,
              descricao: "Anel em ouro 18k",
            },
          ],
        }),
      });

      const result = await syncProductsFromBlingV3(userId);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe("Anel de Ouro");
      expect(result[0].salePrice).toBe(15000); // 150 * 100
      expect(result[0].costPrice).toBe(10000); // 100 * 100
    });

    it("deve lançar erro quando usuário não está autorizado", async () => {
      const userId = 999;
      vi.mocked(db.getBlingTokenByUserId).mockResolvedValue(null);

      await expect(syncProductsFromBlingV3(userId)).rejects.toThrow(
        "Usuário não autorizado no Bling"
      );
    });

    it("deve renovar token expirado automaticamente", async () => {
      const userId = 1;
      const expiredToken = {
        accessToken: "expired_token",
        refreshToken: "refresh_token_123",
        expiresAt: new Date(Date.now() - 3600000), // 1 hora no passado
      };

      const newTokenData = {
        access_token: "new_valid_token",
        refresh_token: "new_refresh_token",
        expires_in: 3600,
        token_type: "Bearer",
      };

      const updatedToken = {
        accessToken: "new_valid_token",
        refreshToken: "new_refresh_token",
        expiresAt: new Date(Date.now() + 3600000),
        refreshTokenExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        refreshFailCount: 0,
      };

      // Simular que o token está expirado
      vi.mocked(oauth.isTokenExpired).mockReturnValue(true);

      // Primeira chamada retorna token expirado, segunda retorna token atualizado
      vi.mocked(db.getBlingTokenByUserId)
        .mockResolvedValueOnce(expiredToken as any)
        .mockResolvedValueOnce(updatedToken as any);
      vi.mocked(oauth.refreshAccessToken).mockResolvedValue(newTokenData);
      vi.mocked(oauth.calculateExpirationDate).mockReturnValue(
        new Date(Date.now() + 3600000)
      );
      vi.mocked(db.upsertBlingToken).mockResolvedValue(undefined);

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [
            {
              id: 1,
              nome: "Anel de Ouro",
              valor: 150.0,
              custo: 100.0,
            },
          ],
        }),
      });

      const result = await syncProductsFromBlingV3(userId);

      expect(oauth.refreshAccessToken).toHaveBeenCalledWith("refresh_token_123");
      expect(db.upsertBlingToken).toHaveBeenCalled();
      expect(result).toHaveLength(1);
    });

    it("deve lançar erro quando API retorna 401", async () => {
      const userId = 1;
      const mockToken = {
        accessToken: "invalid_token",
        refreshToken: "refresh_token_123",
        expiresAt: new Date(Date.now() + 3600000),
      };

      vi.mocked(db.getBlingTokenByUserId).mockResolvedValue(mockToken as any);

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        text: async () => '{"error":{"message":"invalid_token"}}',
      });

      await expect(syncProductsFromBlingV3(userId)).rejects.toThrow(
        "Bling API v3 Error: 401 Unauthorized"
      );
    });
  });

  describe("fetchOrdersFromBlingV3", () => {
    it("deve buscar pedidos com token OAuth válido", async () => {
      const userId = 1;
      const mockToken = {
        accessToken: "valid_token_123",
        refreshToken: "refresh_token_123",
        expiresAt: new Date(Date.now() + 3600000),
      };

      vi.mocked(db.getBlingTokenByUserId).mockResolvedValue(mockToken as any);

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [
            {
              id: 1,
              total: 150.0,
              itens: [
                {
                  produto: { id: 1 },
                  quantidade: 1,
                  valor: 150.0,
                },
              ],
            },
          ],
        }),
      });

      const result = await fetchOrdersFromBlingV3(userId);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("1");
      expect(result[0].total).toBe(150.0);
      expect(result[0].items).toHaveLength(1);
    });

    it("deve retornar array vazio quando não há pedidos", async () => {
      const userId = 1;
      const mockToken = {
        accessToken: "valid_token_123",
        refreshToken: "refresh_token_123",
        expiresAt: new Date(Date.now() + 3600000),
      };

      vi.mocked(db.getBlingTokenByUserId).mockResolvedValue(mockToken as any);

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [],
        }),
      });

      const result = await fetchOrdersFromBlingV3(userId);

      expect(result).toHaveLength(0);
    });
  });
});
