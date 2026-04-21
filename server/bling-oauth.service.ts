/**
 * Serviço de autenticação OAuth 2.0 do Bling
 *
 * Ciclo de vida dos tokens (documentação oficial Bling v3):
 *  - authorization_code: expira em 1 minuto (apenas para troca inicial)
 *  - access_token: expira em ~1 hora (campo expires_in em segundos)
 *  - refresh_token: expira em ~30 dias
 *
 * Estratégia de renovação automática:
 *  1. O scheduler verifica tokens a cada 30 minutos
 *  2. Renova o access_token quando faltam menos de 15 minutos para expirar
 *  3. Em caso de erro 401 numa chamada real, tenta refresh imediato antes de falhar
 *  4. Conta falhas consecutivas — após 3 falhas, notifica o owner via push notification
 *  5. Se o refresh_token também expirou (30 dias), notifica o owner para reconexão manual
 */
import { ENV } from "./_core/env";

const BLING_OAUTH_URL = "https://www.bling.com.br/Api/v3/oauth/authorize";
const BLING_TOKEN_URL = "https://api.bling.com.br/Api/v3/oauth/token";

// Client ID do aplicativo registrado no Bling
const BLING_CLIENT_ID = "45b1239648db1a14278914df32a94e4c55db6c95";

// Tempo de vida do refresh_token em dias (documentação Bling: 30 dias)
export const REFRESH_TOKEN_LIFETIME_DAYS = 30;

// Renovar access_token quando faltar menos de X minutos para expirar
export const REFRESH_BEFORE_EXPIRY_MINUTES = 15;

/**
 * Gera a URL de autorização do Bling
 * O usuário será redirecionado para esta URL para autorizar o acesso
 */
export function generateBlingAuthorizationUrl(redirectUri: string, state?: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: BLING_CLIENT_ID,
    redirect_uri: redirectUri,
    state: state || Math.random().toString(36).substring(7),
    scope: "product:read product:write order:read order:write",
  });

  return `${BLING_OAUTH_URL}?${params.toString()}`;
}

/**
 * Troca o código de autorização por um access token
 * O clientSecret é obtido do backend (ENV), não do cliente
 */
export async function exchangeCodeForToken(
  code: string,
  redirectUri: string
): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
}> {
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
  });

  // Enviar Client ID e Secret como Basic Auth no header (padrão OAuth 2.0)
  const credentials = Buffer.from(
    `${BLING_CLIENT_ID}:${ENV.blingClientSecret}`
  ).toString("base64");

  const response = await fetch(BLING_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Authorization": `Basic ${credentials}`,
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error("[Bling OAuth] Token exchange failed:", error);
    throw new Error(`Failed to exchange code for token: ${error}`);
  }

  return response.json();
}

/**
 * Renova um access token usando o refresh token
 *
 * O Bling retorna um NOVO refresh_token a cada renovação — sempre salve o novo.
 * Se o refresh_token expirou (30 dias sem uso), lança BlingRefreshTokenExpiredError.
 */
export async function refreshAccessToken(
  refreshToken: string,
  retries = 3
): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
}> {
  // Usar Basic Auth conforme documentação oficial do Bling
  const credentials = Buffer.from(
    `${BLING_CLIENT_ID}:${ENV.blingClientSecret}`
  ).toString("base64");

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const params = new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      });

      const response = await fetch(BLING_TOKEN_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Authorization": `Basic ${credentials}`,
        },
        body: params.toString(),
      });

      if (!response.ok) {
        const errorText = await response.text();
        const errorData = tryParseJSON(errorText);
        const errorCode = errorData?.error;

        console.error(
          `[Bling OAuth] Token refresh attempt ${attempt}/${retries} failed:`,
          errorData
        );

        // invalid_grant = refresh_token expirado ou revogado → não adianta retry
        if (errorCode === "invalid_grant") {
          throw new BlingRefreshTokenExpiredError(
            "Refresh token do Bling expirou ou foi revogado. Reconexão manual necessária."
          );
        }

        // Outros erros: tentar novamente com backoff exponencial
        if (attempt < retries) {
          const waitMs = 1000 * Math.pow(2, attempt - 1); // 1s, 2s, 4s
          console.log(`[Bling OAuth] Aguardando ${waitMs}ms antes da tentativa ${attempt + 1}...`);
          await new Promise((resolve) => setTimeout(resolve, waitMs));
          continue;
        }

        throw new Error(
          `Failed to refresh token after ${retries} attempts: ${errorData?.error_description || errorText}`
        );
      }

      const result = await response.json();
      console.log("[Bling OAuth] ✅ Token renovado com sucesso");
      return result;
    } catch (error) {
      // Propagar BlingRefreshTokenExpiredError imediatamente (sem retry)
      if (error instanceof BlingRefreshTokenExpiredError) {
        throw error;
      }

      if (attempt === retries) {
        throw error;
      }

      const waitMs = 1000 * Math.pow(2, attempt - 1);
      console.log(`[Bling OAuth] Retry ${attempt + 1}/${retries} em ${waitMs}ms...`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }

  throw new Error("Failed to refresh token after all retries");
}

/**
 * Erro específico para quando o refresh_token expirou
 * Permite distinguir "falha temporária" de "reconexão manual obrigatória"
 */
export class BlingRefreshTokenExpiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlingRefreshTokenExpiredError";
  }
}

/**
 * Tenta fazer parse de JSON, retorna null se falhar
 */
function tryParseJSON(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Verifica se o access_token precisa ser renovado
 * Retorna true se já expirou OU se vai expirar nos próximos REFRESH_BEFORE_EXPIRY_MINUTES
 */
export function isTokenExpired(expiresAt: Date | null): boolean {
  if (!expiresAt) return true;
  const bufferMs = REFRESH_BEFORE_EXPIRY_MINUTES * 60 * 1000;
  return Date.now() + bufferMs >= new Date(expiresAt).getTime();
}

/**
 * Verifica se o refresh_token está próximo de expirar (menos de 7 dias)
 */
export function isRefreshTokenExpiringSoon(refreshTokenExpiresAt: Date | null): boolean {
  if (!refreshTokenExpiresAt) return false;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  return Date.now() + sevenDaysMs >= new Date(refreshTokenExpiresAt).getTime();
}

/**
 * Calcula a data de expiração do access_token
 */
export function calculateExpirationDate(expiresIn: number): Date {
  return new Date(Date.now() + expiresIn * 1000);
}

/**
 * Calcula a data de expiração do refresh_token (~30 dias a partir de agora)
 */
export function calculateRefreshTokenExpirationDate(): Date {
  return new Date(Date.now() + REFRESH_TOKEN_LIFETIME_DAYS * 24 * 60 * 60 * 1000);
}
