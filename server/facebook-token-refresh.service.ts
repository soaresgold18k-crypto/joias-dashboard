// Token refresh service - sem dependências de env

/**
 * Serviço de renovação automática de token do Facebook
 * Gera um token de longa duração que pode ser renovado automaticamente
 */

interface TokenRefreshResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

/**
 * Gera um token de longa duração (60 dias) a partir de um token de curta duração
 * @param shortLivedToken Token de curta duração do Facebook
 * @returns Token de longa duração
 */
export async function generateLongLivedToken(shortLivedToken: string): Promise<string> {
  const appId = process.env.VITE_APP_ID || '';
  const appSecret = process.env.FACEBOOK_CLIENT_SECRET || '';
  
  if (!appId || !appSecret) {
    throw new Error('Missing VITE_APP_ID or FACEBOOK_CLIENT_SECRET environment variables');
  }

  try {
    const url = `https://graph.facebook.com/v25.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${shortLivedToken}`;

    const response = await fetch(url);
    const data = (await response.json()) as TokenRefreshResponse;

    if (!data.access_token) {
      throw new Error('Failed to generate long-lived token');
    }

    console.log(`✅ Long-lived token generated! Expires in: ${data.expires_in} seconds (${Math.floor(data.expires_in / 86400)} days)`);
    return data.access_token;
  } catch (error) {
    console.error('❌ Error generating long-lived token:', error);
    throw error;
  }
}

/**
 * Renova um token de longa duração
 * Tokens de longa duração expiram em 60 dias, mas podem ser renovados
 * @param longLivedToken Token de longa duração do Facebook
 * @returns Token renovado
 */
export async function refreshLongLivedToken(longLivedToken: string): Promise<string> {
  const appId = process.env.VITE_APP_ID || '';
  const appSecret = process.env.FACEBOOK_CLIENT_SECRET || '';
  
  if (!appId || !appSecret) {
    throw new Error('Missing VITE_APP_ID or FACEBOOK_CLIENT_SECRET environment variables');
  }

  try {
    const url = `https://graph.facebook.com/v25.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${longLivedToken}`;

    const response = await fetch(url);
    const data = (await response.json()) as TokenRefreshResponse;

    if (!data.access_token) {
      throw new Error('Failed to refresh token');
    }

    console.log(`✅ Token refreshed! New expiration: ${data.expires_in} seconds (${Math.floor(data.expires_in / 86400)} days)`);
    return data.access_token;
  } catch (error) {
    console.error('❌ Error refreshing token:', error);
    throw error;
  }
}

/**
 * Verifica se um token está próximo de expirar (menos de 7 dias)
 * @param expiresAt Timestamp de expiração do token
 * @returns true se o token está próximo de expirar
 */
export function isTokenExpiringSoon(expiresAt: number): boolean {
  const now = Date.now();
  const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;
  return expiresAt - now < sevenDaysInMs;
}

/**
 * Calcula quando o token irá expirar
 * @param expiresInSeconds Segundos até expiração
 * @returns Timestamp de expiração
 */
export function calculateExpirationTime(expiresInSeconds: number): number {
  return Date.now() + expiresInSeconds * 1000;
}
