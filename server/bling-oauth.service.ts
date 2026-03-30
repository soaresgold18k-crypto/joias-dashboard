/**
 * Serviço de autenticação OAuth 2.0 do Bling
 * Implementa o fluxo completo de autorização
 */
import { ENV } from "./_core/env";

const BLING_OAUTH_URL = "https://www.bling.com.br/Api/v3/oauth/authorize";
const BLING_TOKEN_URL = "https://api.bling.com.br/Api/v3/oauth/token";

// Client ID do aplicativo registrado no Bling
const BLING_CLIENT_ID = "45b1239648db1a14278914df32a94e4c55db6c95";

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

  // Enviar Client ID e Secret como Basic Auth no header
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
 */
export async function refreshAccessToken(
  refreshToken: string
): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
}> {
  const params = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: BLING_CLIENT_ID,
    client_secret: ENV.blingClientSecret,
  });

  const response = await fetch(BLING_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error("[Bling OAuth] Token refresh failed:", error);
    throw new Error(`Failed to refresh token: ${error}`);
  }

  return response.json();
}

/**
 * Valida se um token ainda é válido
 */
export function isTokenExpired(expiresAt: Date | null): boolean {
  if (!expiresAt) return true;
  return new Date() >= expiresAt;
}

/**
 * Calcula a data de expiração do token
 */
export function calculateExpirationDate(expiresIn: number): Date {
  // Subtrai 5 minutos para renovar antes de expirar
  const expirationMs = (expiresIn - 300) * 1000;
  return new Date(Date.now() + expirationMs);
}
