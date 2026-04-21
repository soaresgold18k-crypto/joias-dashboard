import { ENV } from "./_core/env";

/**
 * Métricas de insight do Instagram
 */
export interface InstagramInsight {
  metric: string;
  value: number;
  period: string;
  breakdown?: Record<string, number>;
}

/**
 * Dados de conta de negócio do Instagram
 */
export interface InstagramBusinessAccount {
  id: string;
  username: string;
  name: string;
  biography: string;
  followerCount: number;
  followingCount: number;
  mediaCount: number;
  websiteUrl?: string;
  profilePictureUrl?: string;
}

/**
 * Dados de mídia do Instagram
 */
export interface InstagramMedia {
  id: string;
  caption: string;
  mediaType: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  mediaProductType: "FEED" | "STORY" | "REELS";
  timestamp: string;
  permalink: string;
  likes?: number;
  comments?: number;
  views?: number;
  shares?: number;
  saves?: number;
}

/**
 * Busca informações de conta de negócio do Instagram (Business Discovery)
 * Permite análise de concorrentes
 */
export async function getInstagramBusinessAccount(
  businessAccountId: string
): Promise<InstagramBusinessAccount> {
  try {
    const url = `https://graph.instagram.com/v25.0/${businessAccountId}?` +
      `fields=id,username,name,biography,follower_count,following_count,media_count,website,profile_picture_url&` +
      `access_token=${ENV.facebookClientToken}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Instagram API error: ${response.statusText}`);
    }

    const data = await response.json();

    return {
      id: data.id,
      username: data.username || "",
      name: data.name || "",
      biography: data.biography || "",
      followerCount: data.follower_count || 0,
      followingCount: data.following_count || 0,
      mediaCount: data.media_count || 0,
      websiteUrl: data.website,
      profilePictureUrl: data.profile_picture_url,
    };
  } catch (error) {
    console.error("[Instagram] Error fetching business account:", error);
    throw error;
  }
}

/**
 * Busca insights de conta de negócio do Instagram
 * Métricas: accounts_engaged, views, total_interactions, follower_demographics, etc
 */
export async function getInstagramAccountInsights(
  businessAccountId: string,
  metrics: string[] = [
    "accounts_engaged",
    "views",
    "total_interactions",
    "follower_demographics",
    "reach",
    "likes",
    "comments",
    "saves",
    "shares",
  ]
): Promise<InstagramInsight[]> {
  try {
    const metricsParam = metrics.join(",");

    const url = `https://graph.instagram.com/v25.0/${businessAccountId}/insights?` +
      `metric=${metricsParam}&` +
      `period=day&` +
      `access_token=${ENV.facebookClientToken}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Instagram Insights API error: ${response.statusText}`);
    }

    const data = await response.json();

    if (!data.data || !Array.isArray(data.data)) {
      console.warn("[Instagram] No insights data found");
      return [];
    }

    return data.data.map((item: any) => ({
      metric: item.name,
      value: item.total_value || item.value || 0,
      period: "day",
      breakdown: item.breakdown || undefined,
    }));
  } catch (error) {
    console.error("[Instagram] Error fetching account insights:", error);
    throw error;
  }
}

/**
 * Busca as últimas mídias de uma conta de negócio
 * Útil para analisar conteúdo de concorrentes
 */
export async function getInstagramMediaList(
  businessAccountId: string,
  limit: number = 10
): Promise<InstagramMedia[]> {
  try {
    const url = `https://graph.instagram.com/v25.0/${businessAccountId}/media?` +
      `fields=id,caption,media_type,media_product_type,timestamp,permalink,insights.metric(likes,comments,views,shares,saves)&` +
      `limit=${limit}&` +
      `access_token=${ENV.facebookClientToken}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Instagram Media API error: ${response.statusText}`);
    }

    const data = await response.json();

    if (!data.data || !Array.isArray(data.data)) {
      console.warn("[Instagram] No media found");
      return [];
    }

    return data.data.map((item: any) => {
      const insights = item.insights?.data || [];
      const insightMap: Record<string, number> = {};

      insights.forEach((insight: any) => {
        insightMap[insight.name] = insight.values?.[0]?.value || 0;
      });

      return {
        id: item.id,
        caption: item.caption || "",
        mediaType: item.media_type,
        mediaProductType: item.media_product_type,
        timestamp: item.timestamp,
        permalink: item.permalink,
        likes: insightMap.likes,
        comments: insightMap.comments,
        views: insightMap.views,
        shares: insightMap.shares,
        saves: insightMap.saves,
      };
    });
  } catch (error) {
    console.error("[Instagram] Error fetching media list:", error);
    throw error;
  }
}

/**
 * Busca insights de mídia específica (post/reel)
 * Útil para entender o que funciona
 */
export async function getInstagramMediaInsights(
  mediaId: string,
  metrics: string[] = [
    "engagement",
    "impressions",
    "reach",
    "saved",
    "video_views",
  ]
): Promise<InstagramInsight[]> {
  try {
    const metricsParam = metrics.join(",");

    const url = `https://graph.instagram.com/v25.0/${mediaId}/insights?` +
      `metric=${metricsParam}&` +
      `access_token=${ENV.facebookClientToken}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Instagram Media Insights API error: ${response.statusText}`);
    }

    const data = await response.json();

    if (!data.data || !Array.isArray(data.data)) {
      return [];
    }

    return data.data.map((item: any) => ({
      metric: item.name,
      value: item.total_value || item.value || 0,
      period: "lifetime",
    }));
  } catch (error) {
    console.error("[Instagram] Error fetching media insights:", error);
    throw error;
  }
}

/**
 * Busca comentários em uma mídia específica
 * Útil para análise de sentimento e feedback
 */
export async function getInstagramMediaComments(
  mediaId: string,
  limit: number = 50
): Promise<Array<{ id: string; text: string; username: string; timestamp: string }>> {
  try {
    const url = `https://graph.instagram.com/v25.0/${mediaId}/comments?` +
      `fields=id,text,from,timestamp&` +
      `limit=${limit}&` +
      `access_token=${ENV.facebookClientToken}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Instagram Comments API error: ${response.statusText}`);
    }

    const data = await response.json();

    if (!data.data || !Array.isArray(data.data)) {
      return [];
    }

    return data.data.map((item: any) => ({
      id: item.id,
      text: item.text,
      username: item.from?.username || "unknown",
      timestamp: item.timestamp,
    }));
  } catch (error) {
    console.error("[Instagram] Error fetching media comments:", error);
    return [];
  }
}

/**
 * Calcula engagement rate de uma conta
 * Métrica importante para avaliar qualidade de audiência
 */
export async function calculateEngagementRate(
  businessAccountId: string
): Promise<number> {
  try {
    const account = await getInstagramBusinessAccount(businessAccountId);
    const insights = await getInstagramAccountInsights(businessAccountId, [
      "total_interactions",
      "accounts_engaged",
    ]);

    if (account.followerCount === 0) return 0;

    const totalInteractions = insights.find(i => i.metric === "total_interactions")?.value || 0;
    const engagementRate = (totalInteractions / account.followerCount) * 100;

    return Math.round(engagementRate * 100) / 100;
  } catch (error) {
    console.error("[Instagram] Error calculating engagement rate:", error);
    return 0;
  }
}

/**
 * Analisa conteúdo de concorrente para entender estratégia
 */
export async function analyzeCompetitorContent(
  competitorBusinessAccountId: string
): Promise<{
  account: InstagramBusinessAccount;
  topPosts: InstagramMedia[];
  engagementRate: number;
  averagePostsPerWeek: number;
  contentTypes: Record<string, number>;
}> {
  try {
    const account = await getInstagramBusinessAccount(competitorBusinessAccountId);
    const media = await getInstagramMediaList(competitorBusinessAccountId, 30);
    const engagementRate = await calculateEngagementRate(competitorBusinessAccountId);

    // Calcular média de posts por semana
    const topPosts = media
      .sort((a, b) => {
        const aEngagement = (a.likes || 0) + (a.comments || 0) + (a.saves || 0);
        const bEngagement = (b.likes || 0) + (b.comments || 0) + (b.saves || 0);
        return bEngagement - aEngagement;
      })
      .slice(0, 5);

    // Contar tipos de conteúdo
    const contentTypes: Record<string, number> = {};
    media.forEach(m => {
      contentTypes[m.mediaProductType] = (contentTypes[m.mediaProductType] || 0) + 1;
    });

    // Calcular frequência de posts
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const postsInLastWeek = media.filter(
      m => new Date(m.timestamp) > sevenDaysAgo
    ).length;
    const averagePostsPerWeek = postsInLastWeek;

    return {
      account,
      topPosts,
      engagementRate,
      averagePostsPerWeek,
      contentTypes,
    };
  } catch (error) {
    console.error("[Instagram] Error analyzing competitor content:", error);
    throw error;
  }
}
