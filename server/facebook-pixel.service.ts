import { ENV } from "./_core/env";

interface PixelEvent {
  event_name: string;
  event_time: number;
  event_id: string;
  user_data?: {
    em?: string;
    ph?: string;
  };
  custom_data?: {
    currency?: string;
    value?: number;
  };
}

interface PixelAnalytics {
  pixelId: string;
  totalEvents: number;
  totalSpend: number;
  lastUpdated: string;
}

/**
 * Busca dados do Pixel da Meta em tempo real
 * Usa a Graph API do Facebook para acessar eventos do Pixel
 */
export async function getPixelRealTimeData(): Promise<PixelAnalytics> {
  try {
    if (!ENV.facebookPixelId) {
      throw new Error("Facebook Pixel ID not configured");
    }

    console.log(`[Facebook Pixel] Fetching real-time data for pixel ${ENV.facebookPixelId}`);

    // Usar a Graph API para puxar dados do Pixel
    const url = `https://graph.facebook.com/v25.0/${ENV.facebookPixelId}?` +
      `fields=events,creation_time&` +
      `access_token=${ENV.facebookClientToken}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Facebook Pixel API error: ${response.statusText}`);
    }

    const data = await response.json();

    console.log(`[Facebook Pixel] Pixel data retrieved successfully`);

    // Calcular gastos baseado nos eventos
    let totalSpend = 0;
    let totalEvents = 0;

    if (data.events && Array.isArray(data.events)) {
      totalEvents = data.events.length;
      
      // Somar valores de eventos de compra
      data.events.forEach((event: any) => {
        if (event.custom_data?.value) {
          totalSpend += parseFloat(event.custom_data.value);
        }
      });
    }

    return {
      pixelId: ENV.facebookPixelId,
      totalEvents,
      totalSpend,
      lastUpdated: new Date().toISOString(),
    };
  } catch (error) {
    console.error("[Facebook Pixel] Error fetching real-time data:", error);
    throw error;
  }
}

/**
 * Busca eventos do Pixel de um período específico
 */
export async function getPixelEventsByDateRange(
  startDate: Date,
  endDate: Date
): Promise<PixelEvent[]> {
  try {
    if (!ENV.facebookPixelId) {
      throw new Error("Facebook Pixel ID not configured");
    }

    const formatDate = (date: Date) => Math.floor(date.getTime() / 1000);

    console.log(`[Facebook Pixel] Fetching events from ${startDate} to ${endDate}`);

    // Usar a Graph API para puxar eventos do Pixel em um período
    const url = `https://graph.facebook.com/v25.0/${ENV.facebookPixelId}/events?` +
      `fields=event_name,event_time,event_id,user_data,custom_data&` +
      `start_time=${formatDate(startDate)}&` +
      `end_time=${formatDate(endDate)}&` +
      `access_token=${ENV.facebookClientToken}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Facebook Pixel API error: ${response.statusText}`);
    }

    const data = await response.json();

    console.log(`[Facebook Pixel] Retrieved ${data.data?.length || 0} events`);

    return data.data || [];
  } catch (error) {
    console.error("[Facebook Pixel] Error fetching events:", error);
    throw error;
  }
}

/**
 * Calcula gastos diários baseado em eventos do Pixel
 */
export async function getPixelDailySpend(
  startDate: Date,
  endDate: Date
): Promise<Map<string, number>> {
  try {
    const events = await getPixelEventsByDateRange(startDate, endDate);
    const dailySpend = new Map<string, number>();

    events.forEach((event: any) => {
      const eventDate = new Date(event.event_time * 1000).toISOString().split("T")[0];
      const value = parseFloat(event.custom_data?.value) || 0;

      if (value > 0) {
        const currentSpend = dailySpend.get(eventDate) || 0;
        dailySpend.set(eventDate, currentSpend + value);
      }
    });

    console.log(`[Facebook Pixel] Calculated daily spend for ${dailySpend.size} days`);

    return dailySpend;
  } catch (error) {
    console.error("[Facebook Pixel] Error calculating daily spend:", error);
    throw error;
  }
}
