import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { getAllProducts, getSalesMetrics, upsertProduct, getFacebookSpendMetrics, getFacebookSpendsByDateRange, upsertFacebookSpend, getBlingTokenByUserId, upsertBlingToken, getDb, getProductsSoldByDateRange, getProductsSoldDetail, getCampaignsWithProducts, getSalesForProduct, getDetailedProfitMetrics, getExchangeMetrics, getExchangesByPeriod, getExchangeRateByPeriod, upsertExchange } from "./db";
import { getDailySales, getTotalSalesByPeriod } from "./daily-sales.service";
import { syncProductsFromBlingV3 } from "./bling-v3.service";
import { syncSalesFromBling } from "./bling-sales.service";
import { chat } from "./ai.service";
import { generateMonthlyReportData, formatReportHTML, notifyHighValueSale, notifyDailyProfitTarget } from "./reports.service";
import { getTotalSpend, calculateROI, getDailySpend, getFacebookAdAccounts, getFacebookCampaigns } from "./facebook.service";
import { getPixelRealTimeData, getPixelDailySpend } from "./facebook-pixel.service";
import { performMarketResearch, generateObjectionBreakingContent, analyzeCompetitorStrategy, generatePricingRecommendations, type ResearchCategory } from "./perplexity.service";
import { getInstagramBusinessAccount, getInstagramAccountInsights, getInstagramMediaList, analyzeCompetitorContent, calculateEngagementRate } from "./instagram-insights.service";
import { generateBlingAuthorizationUrl, exchangeCodeForToken, calculateExpirationDate } from "./bling-oauth.service";
import { blingTokens, sales, exchanges } from "../drizzle/schema";
import { eq, and, gte, lte } from "drizzle-orm";


export const appRouter = router({
  system: systemRouter,
  admin: router({
    deleteSales: protectedProcedure.mutation(async ({ ctx }) => {
      try {
        if (ctx.user?.role !== 'admin') {
          return { success: false, message: 'Apenas admin pode deletar vendas' };
        }
        const db = await getDb();
        if (!db) return { success: false, message: 'Database not available' };
        
        console.log('[Admin] Deletando TODAS as vendas...');
        await db.delete(sales);
        console.log('[Admin] Vendas deletadas com sucesso');
        return { success: true, message: 'Todas as vendas foram deletadas' };
      } catch (error) {
        console.error('[Admin] Erro ao deletar vendas:', error);
        return { success: false, message: String(error) };
      }
    }),
  }),
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  products: router({
    list: publicProcedure.query(async () => {
      return getAllProducts();
    }),

    sync: protectedProcedure.mutation(async ({ ctx }) => {
      try {
        if (!ctx.user?.id) {
          return {
            success: false,
            count: 0,
            message: "Usuário não autenticado",
          };
        }

        const blingProducts = await syncProductsFromBlingV3(ctx.user.id);
        
        for (const product of blingProducts) {
          await upsertProduct(product);
        }

        return {
          success: true,
          count: blingProducts.length,
          message: `Sincronizados ${blingProducts.length} produtos do Bling`,
        };
      } catch (error) {
        console.error("[Products Sync] Error:", error);
        return {
          success: false,
          count: 0,
          message: `Erro ao sincronizar produtos: ${error instanceof Error ? error.message : "Erro desconhecido"}`,
        };
      }
    }),

    syncSales: protectedProcedure
      .input(
        z.object({
          startDate: z.number().optional(),
          endDate: z.number().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        try {
          if (!ctx.user?.id) {
            return {
              success: false,
              count: 0,
              message: "Usuário não autenticado",
            };
          }

          const startDate = input.startDate ? new Date(input.startDate) : undefined;
          const endDate = input.endDate ? new Date(input.endDate) : undefined;

          const count = await syncSalesFromBling(ctx.user.id, startDate, endDate);

          return {
            success: true,
            count,
            message: `Sincronizadas ${count} vendas do Bling`,
          };
        } catch (error) {
          console.error("[Sales Sync] Error:", error);
          return {
            success: false,
            count: 0,
            message: `Erro ao sincronizar vendas: ${error instanceof Error ? error.message : "Erro desconhecido"}`,
          };
        }
      }),
  }),

  dashboard: router({
    summary: publicProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
        })
      )
      .query(async ({ input }) => {
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);
        const metrics = await getSalesMetrics(startDate, endDate);
        const products = await getAllProducts();

        if (!metrics) {
          return {
            totalSales: 0,
            totalCost: 0,
            totalProfit: 0,
            totalItems: 0,
            averageProfitMargin: 0,
            topProducts: [],
          };
        }

        const totalSales = Number(metrics.totalSales) || 0;
        const totalCost = Number(metrics.totalCost) || 0;
        const totalProfit = Number(metrics.totalProfit) || 0;
        const totalItems = Number(metrics.totalItems) || 0;

        const averageProfitMargin = totalSales > 0 ? Math.round(((totalProfit) / totalSales) * 100) : 0;

        const topProducts = products
          .sort((a, b) => {
            const profitA = (b.salePrice - b.costPrice);
            const profitB = (a.salePrice - a.costPrice);
            return profitB - profitA;
          })
          .slice(0, 5)
          .map((p) => ({
            id: p.id,
            name: p.name,
            costPrice: p.costPrice,
            salePrice: p.salePrice,
            profit: p.salePrice - p.costPrice,
            profitMargin: p.profitMargin,
          }));

        return {
          totalSales,
          totalCost,
          totalProfit,
          totalItems,
          averageProfitMargin,
          topProducts,
        };
      }),

    dailySales: publicProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
        })
      )
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];

        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);

        const allSales = await db
          .select({
            id: sales.id,
            blingOrderId: sales.blingOrderId,
            saleDate: sales.saleDate,
            salePrice: sales.salePrice,
            quantity: sales.quantity,
          })
          .from(sales)
          .where(and(
            gte(sales.saleDate, startDate),
            lte(sales.saleDate, endDate)
          ))
          .orderBy(sales.saleDate);

        const byDay: Record<string, { date: string; orders: any[]; total: number; count: number }> = {};

        for (const sale of allSales) {
          const dateKey = new Date(sale.saleDate).toISOString().split('T')[0];
          if (!byDay[dateKey]) {
            byDay[dateKey] = { date: dateKey, orders: [], total: 0, count: 0 };
          }
          byDay[dateKey].orders.push({
            id: sale.blingOrderId,
            value: Number(sale.salePrice),
          });
          byDay[dateKey].total += Number(sale.salePrice);
          byDay[dateKey].count += 1;
        }

        return Object.values(byDay).sort((a, b) => b.date.localeCompare(a.date));
      }),

    productsSoldRanking: publicProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
        })
      )
      .query(async ({ input }) => {
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);
        const products = await getProductsSoldByDateRange(startDate, endDate);
        return products.slice(0, 10); // Top 10 produtos
      }),

    productsSoldDetail: publicProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
        })
      )
      .query(async ({ input }) => {
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);
        return await getProductsSoldDetail(startDate, endDate);
      }),

    detailedProfitMetrics: protectedProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
          facebookSpend: z.number().default(0),
        })
      )
      .query(async ({ input, ctx }) => {
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);
        const metrics = await getDetailedProfitMetrics(ctx.user!.id, startDate, endDate, input.facebookSpend);
        
        if (!metrics) {
          return {
            averageTicket: 0,
            profitPerSale: 0,
            totalProfitAfterDeductions: 0,
            marginPercentage: 0,
            totalTaxes: 0,
            totalDeliveryCost: 0,
            totalSales: 0,
            totalCost: 0,
            totalProfit: 0,
            totalItems: 0,
          };
        }
        
        return metrics;
      }),
  }),

  reports: router({
    generateMonthly: protectedProcedure
      .input(
        z.object({
          year: z.number().int().min(2020).max(2100),
          month: z.number().int().min(1).max(12),
        })
      )
      .mutation(async ({ input }) => {
        try {
          const reportData = await generateMonthlyReportData(input.year, input.month);
          
          if (!reportData) {
            return {
              success: false,
              message: "Nenhum dado de vendas encontrado para este período",
            };
          }

          const htmlContent = formatReportHTML(reportData);
          
          return {
            success: true,
            message: "Relatório gerado com sucesso",
            html: htmlContent,
            data: reportData,
          };
        } catch (error) {
          console.error("[Reports] Error generating monthly report:", error);
          return {
            success: false,
            message: `Erro ao gerar relatório: ${error instanceof Error ? error.message : "Erro desconhecido"}`,
          };
        }
      }),

    notifyHighValue: protectedProcedure
      .input(
        z.object({
          productName: z.string(),
          saleAmount: z.number(),
          profit: z.number(),
        })
      )
      .mutation(async ({ input }) => {
        try {
          await notifyHighValueSale(input.productName, input.saleAmount, input.profit);
          return { success: true, message: "Notificação enviada" };
        } catch (error) {
          console.error("[Reports] Error sending high value notification:", error);
          return { success: false, message: "Erro ao enviar notificação" };
        }
      }),

    notifyDailyTarget: protectedProcedure
      .input(
        z.object({
          dailyProfit: z.number(),
          target: z.number(),
        })
      )
      .mutation(async ({ input }) => {
        try {
          if (input.dailyProfit >= input.target) {
            await notifyDailyProfitTarget(input.dailyProfit, input.target);
            return { success: true, message: "Notificação de meta enviada" };
          }
          return { success: false, message: "Meta não atingida" };
        } catch (error) {
          console.error("[Reports] Error sending daily target notification:", error);
          return { success: false, message: "Erro ao enviar notificação" };
        }
      }),
  }),

  bling: router({
    getAuthorizationUrl: publicProcedure
      .input(
        z.object({
          redirectUri: z.string().url(),
        })
      )
      .query(({ input }) => {
        const authUrl = generateBlingAuthorizationUrl(input.redirectUri);
        return { authUrl };
      }),

    authorize: protectedProcedure
      .input(
        z.object({
          code: z.string(),
          redirectUri: z.string().url(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        try {
          if (!ctx.user?.id) {
            return {
              success: false,
              message: "Usuário não autenticado",
            };
          }

          const tokenData = await exchangeCodeForToken(
            input.code,
            input.redirectUri
          );

          const expiresAt = calculateExpirationDate(tokenData.expires_in);

          await upsertBlingToken({
            userId: ctx.user.id,
            accessToken: tokenData.access_token,
            refreshToken: tokenData.refresh_token,
            expiresAt,
          });

          return {
            success: true,
            message: "Autorização concluída com sucesso",
          };
        } catch (error) {
          console.error("[Bling OAuth] Authorization error:", error);
          return {
            success: false,
            message: `Erro na autorização: ${error instanceof Error ? error.message : "Erro desconhecido"}`,
          };
        }
      }),

    getToken: protectedProcedure.query(async ({ ctx }) => {
      if (!ctx.user?.id) {
        return { token: null };
      }

      const token = await getBlingTokenByUserId(ctx.user.id);
      return { token: token ? { accessToken: token.accessToken, expiresAt: token.expiresAt } : null };
    }),

    disconnect: protectedProcedure.mutation(async ({ ctx }) => {
      if (!ctx.user?.id) {
        return {
          success: false,
          message: "Usuário não autenticado",
        };
      }

      try {
        const db = await getDb();
        if (!db) {
          throw new Error("Database not available");
        }
        
        await db.delete(blingTokens).where(
          eq(blingTokens.userId, ctx.user.id)
        );

        return {
          success: true,
          message: "Desconectado do Bling com sucesso",
        };
      } catch (error) {
        console.error("[Bling] Disconnect error:", error);
        return {
          success: false,
          message: `Erro ao desconectar: ${error instanceof Error ? error.message : "Erro desconhecido"}`,
        };
      }
    }),

    testConnection: protectedProcedure.query(async ({ ctx }) => {
      if (!ctx.user?.id) {
        return {
          connected: false,
          message: "Usuario nao autenticado",
        };
      }

      try {
        const token = await getBlingTokenByUserId(ctx.user.id);
        if (!token) {
          return {
            connected: false,
            message: "Usuario nao autorizado no Bling",
          };
        }

        const response = await fetch("https://api.bling.com.br/Api/v3/produtos?limite=1", {
          headers: {
            "Authorization": `Bearer ${token.accessToken}`,
            "Accept": "application/json",
          },
        });

        if (response.ok) {
          return {
            connected: true,
            message: "Conectado ao Bling com sucesso",
          };
        } else if (response.status === 401) {
          return {
            connected: false,
            message: "Token invalido ou expirado. Autorize novamente.",
          };
        } else {
          return {
            connected: false,
            message: `Erro ao conectar ao Bling: ${response.status} ${response.statusText}`,
          };
        }
      } catch (error) {
        return {
          connected: false,
          message: `Erro ao testar conexao: ${error instanceof Error ? error.message : "Erro desconhecido"}`,
        };
      }
    }),
  }),

  facebook: router({
    syncSpends: protectedProcedure
      .input(
        z.object({
          startDate: z.number().optional(),
          endDate: z.number().optional(),
        })
      )
      .mutation(async ({ input }) => {
        try {
          // Se não houver datas, sincronizar apenas os últimos 90 dias
          const endDate = input.endDate ? new Date(input.endDate) : new Date();
          const startDate = input.startDate 
            ? new Date(input.startDate)
            : new Date(endDate.getTime() - 90 * 24 * 60 * 60 * 1000); // 90 dias atrás
          const accounts = await getFacebookAdAccounts();
          
          if (accounts.length === 0) {
            return {
              success: false,
              message: "Nenhuma conta de anúncios encontrada",
            };
          }

          let totalSpends = 0;

          for (const account of accounts) {
            const dailySpends = await getDailySpend(account.id, startDate, endDate);
            
            for (const spend of dailySpends) {
              await upsertFacebookSpend({
                date: spend.date,
                spend: Math.round(spend.spend * 100),  // Facebook returns in reais, convert to centavos
                impressions: spend.impressions,
                clicks: spend.clicks,
                conversions: spend.conversions,
              });
              totalSpends += spend.spend;  // In reais
            }
          }

          return {
            success: true,
            message: `Sincronizados gastos de ${accounts.length} conta(s)`,
            totalSpends,
          };
        } catch (error) {
          console.error("[Facebook] Error syncing spends:", error);
          return {
            success: false,
            message: `Erro ao sincronizar gastos: ${error instanceof Error ? error.message : "Erro desconhecido"}`,
          };
        }
      }),

    metrics: publicProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
        })
      )
      .query(async ({ input }) => {
        try {
          const startDate = new Date(input.startDate);
          const endDate = new Date(input.endDate);
          const spendMetrics = await getFacebookSpendMetrics(startDate, endDate);
          const salesMetrics = await getSalesMetrics(startDate, endDate);

          const totalSpend = (Number(spendMetrics?.totalSpend) || 0) / 100;
          const totalProfit = Number(salesMetrics?.totalProfit) || 0;
          const roi = calculateROI(totalProfit, totalSpend);

          return {
            totalSpend,
            totalImpressions: Number(spendMetrics?.totalImpressions) || 0,
            totalClicks: Number(spendMetrics?.totalClicks) || 0,
            totalConversions: Number(spendMetrics?.totalConversions) || 0,
            totalProfit,
            roi,
            costPerClick: totalSpend > 0 ? Math.round((totalSpend / (Number(spendMetrics?.totalClicks) || 1)) * 100) / 100 : 0,
          };
        } catch (error) {
          console.error("[Facebook] Error fetching metrics:", error);
          return {
            totalSpend: 0,
            totalImpressions: 0,
            totalClicks: 0,
            totalConversions: 0,
            totalProfit: 0,
            roi: 0,
            costPerClick: 0,
          };
        }
      }),

    dailySpends: publicProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
        })
      )
      .query(async ({ input }) => {
        try {
          const startDate = new Date(input.startDate);
          const endDate = new Date(input.endDate);
          const dailySpends = await getFacebookSpendsByDateRange(startDate, endDate);
          
          const mapped = dailySpends.map(spend => ({
            date: spend.date,
            spend: Number(spend.spend) || 0,
            impressions: Number(spend.impressions) || 0,
            clicks: Number(spend.clicks) || 0,
            conversions: Number(spend.conversions) || 0,
          }));
          console.log("[ROI] Daily Facebook spends mapped:", mapped);
          return mapped;
        } catch (error) {
          console.error("[Facebook] Error fetching daily spends:", error);
          return [];
        }
      }),

    campaigns: publicProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
        })
      )
      .query(async ({ input }) => {
        try {
          const startDate = new Date(input.startDate);
          const endDate = new Date(input.endDate);
          
          // Buscar contas de anúncios
          const accounts = await getFacebookAdAccounts();
          if (accounts.length === 0) return [];
          
          // Buscar campanhas de cada conta
          let allCampaigns: any[] = [];
          for (const account of accounts) {
            const campaigns = await getFacebookCampaigns(account.id, startDate, endDate);
            allCampaigns = [...allCampaigns, ...campaigns];
          }
          
          // Mapear campanhas com produtos
          const campaignsWithProducts = await getCampaignsWithProducts(allCampaigns, startDate, endDate);
          
          // Para cada campanha com produto, buscar vendas do produto
          const result = await Promise.all(
            campaignsWithProducts.map(async (campaign) => {
              let productSales = null;
              if (campaign.productId) {
                productSales = await getSalesForProduct(campaign.productId, startDate, endDate);
              }
              
              return {
                campaignId: campaign.campaignId,
                campaignName: campaign.campaignName,
                campaignSpend: campaign.campaignSpend,
                campaignImpressions: campaign.campaignImpressions,
                campaignClicks: campaign.campaignClicks,
                campaignConversions: campaign.campaignConversions,
                productId: campaign.productId || null,
                productName: campaign.productName || null,
                productCost: campaign.productCost || null,
                matchScore: campaign.matchScore,
                productSales: Number(productSales?.totalSales || 0),
                productCostTotal: Number(productSales?.totalCost || 0),
                productProfit: Number(productSales?.totalProfit || 0),
                productQuantity: Number(productSales?.totalItems || 0),
              };
            })
          );
          
          return result;
        } catch (error) {
          console.error("[Facebook] Error fetching campaigns:", error);
          return [];
        }
      }),

    pixelRealTime: publicProcedure
      .query(async () => {
        try {
          console.log("[Pixel] Fetching real-time data...");
          const pixelData = await getPixelRealTimeData();
          console.log("[Pixel] Real-time data:", pixelData);
          return pixelData;
        } catch (error) {
          console.error("[Pixel] Error fetching real-time data:", error);
          return {
            pixelId: "",
            totalEvents: 0,
            totalSpend: 0,
            lastUpdated: new Date().toISOString(),
          };
        }
      }),

    pixelDailySpends: publicProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
        })
      )
      .query(async ({ input }) => {
        try {
          const startDate = new Date(input.startDate);
          const endDate = new Date(input.endDate);
          console.log("[Pixel] Fetching daily spends from", startDate, "to", endDate);
          const dailySpendMap = await getPixelDailySpend(startDate, endDate);
          
          const mapped = Array.from(dailySpendMap.entries()).map(([date, spend]) => ({
            date,
            spend: Math.round(spend * 100) / 100,
          }));
          
          console.log("[Pixel] Daily spends mapped:", mapped);
          return mapped;
        } catch (error) {
          console.error("[Pixel] Error fetching daily spends:", error);
          return [];
        }
      }),
  }),

  sales: router({
    deleteAll: protectedProcedure.mutation(async () => {
      try {
        const db = await getDb();
        if (!db) throw new Error("Database connection failed");
        await db.execute(`DELETE FROM sales`);
        console.log("✅ Todas as vendas foram deletadas!");
        return { success: true, message: "Todas as vendas foram deletadas!" };
      } catch (error) {
        console.error("[Sales] Error deleting sales:", error);
        return { success: false, message: "Erro ao deletar vendas" };
      }
    }),

    dailySales: publicProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
        })
      )
      .query(async ({ input }) => {
        try {
          const startDate = new Date(input.startDate);
          const endDate = new Date(input.endDate);
          const dailySales = await getDailySales(startDate, endDate);
          
          const mapped = dailySales.map(sale => ({
            date: sale.date,
            totalSales: sale.totalSales,
            totalCost: sale.totalCost,
            totalProfit: sale.totalProfit,
            quantity: sale.quantity,
          }));
          return mapped;
        } catch (error) {
          console.error("[Sales] Error fetching daily sales:", error);
          return [];
        }
      }),

    summary: publicProcedure
      .input(
        z.object({
          startDate: z.number(),
          endDate: z.number(),
        })
      )
      .query(async ({ input }) => {
        try {
          const startDate = new Date(input.startDate);
          const endDate = new Date(input.endDate);
          const salesMetrics = await getTotalSalesByPeriod(startDate, endDate);
          
          return salesMetrics || {
            totalSales: 0,
            totalCost: 0,
            totalProfit: 0,
            quantity: 0,
          };
        } catch (error) {
          console.error("[Sales] Error fetching sales summary:", error);
          return {
            totalSales: 0,
            totalCost: 0,
            totalProfit: 0,
            quantity: 0,
          };
        }
      }),
  }),
  exchanges: router({
    // Buscar métricas de trocas
    metrics: protectedProcedure
      .input(z.object({
        period: z.enum(['today', 'week', 'month', 'lastMonth']).default('month'),
      }).optional())
      .query(async ({ input }) => {
        const period = input?.period ?? 'month';
        const now = new Date();
        let startDate: Date;
        let endDate: Date = now;

        if (period === 'today') {
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        } else if (period === 'week') {
          startDate = new Date(now);
          startDate.setDate(now.getDate() - 7);
        } else if (period === 'lastMonth') {
          startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
        } else {
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        }

        const [metrics, rate] = await Promise.all([
          getExchangeMetrics(startDate, endDate),
          getExchangeRateByPeriod(startDate, endDate),
        ]);

        return {
          totalExchanges: metrics?.totalExchanges ?? 0,
          totalQuantity: metrics?.totalQuantity ?? 0,
          totalCostCents: metrics?.totalCost ?? 0,
          totalCost: (metrics?.totalCost ?? 0) / 100,
          exchangeRate: rate.exchangeRate,
          totalSales: rate.totalSales,
        };
      }),

    // Listar trocas com detalhes
    list: protectedProcedure
      .input(z.object({
        period: z.enum(['today', 'week', 'month', 'lastMonth']).default('month'),
      }).optional())
      .query(async ({ input }) => {
        const period = input?.period ?? 'month';
        const now = new Date();
        let startDate: Date;
        let endDate: Date = now;

        if (period === 'today') {
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        } else if (period === 'week') {
          startDate = new Date(now);
          startDate.setDate(now.getDate() - 7);
        } else if (period === 'lastMonth') {
          startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
        } else {
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        }

        const items = await getExchangesByPeriod(startDate, endDate);
        return items.map(e => ({
          ...e,
          costPriceReais: e.costPrice / 100,
          totalCostReais: (e.costPrice * e.quantity) / 100,
        }));
      }),

    // Adicionar troca manualmente
    add: protectedProcedure
      .input(z.object({
        blingOrderId: z.string(),
        productName: z.string(), // nome livre do produto
        quantity: z.number().min(1).default(1),
        costPrice: z.number(), // em reais
        reason: z.string().optional(),
        exchangeDate: z.date().optional(),
      }))
      .mutation(async ({ input }) => {
        await upsertExchange({
          blingOrderId: input.blingOrderId,
          productId: 0, // sem vínculo obrigatório com produto
          productName: input.productName,
          quantity: input.quantity,
          costPrice: Math.round(input.costPrice * 100), // converter para centavos
          reason: input.reason ?? null,
          exchangeDate: input.exchangeDate ?? new Date(),
        });
        return { success: true };
      }),

    // Deletar troca
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) return { success: false };
        await db.delete(exchanges).where(eq(exchanges.id, input.id));
        return { success: true };
      }),
  }),

  ai: router({
    chat: protectedProcedure
      .input(z.object({
        messages: z.array(z.object({
          role: z.enum(["user", "assistant", "system"]),
          content: z.string(),
        })),
      }))
      .mutation(async ({ input, ctx }) => {
        try {
          const response = await chat(ctx.user!.id, input.messages as any);
          return response;
        } catch (error) {
          console.error("[AI Router] Error:", error);
          throw new Error("Falha ao processar chat com IA");
        }
      }),
  }),

  marketIntelligence: router({
    research: protectedProcedure
      .input(z.object({
        query: z.string(),
        category: z.enum(["market_trends", "competitor_analysis", "content_ideas", "pricing_strategy", "customer_insights"]).default("market_trends"),
      }))
      .mutation(async ({ input }) => {
        try {
          const result = await performMarketResearch(input.query, input.category as ResearchCategory);
          return result;
        } catch (error) {
          console.error("[Market Intelligence] Error:", error);
          throw new Error("Falha ao realizar pesquisa de mercado");
        }
      }),

    objectionBreakingContent: protectedProcedure
      .mutation(async () => {
        try {
          const content = await generateObjectionBreakingContent();
          return { content };
        } catch (error) {
          console.error("[Market Intelligence] Error:", error);
          throw new Error("Falha ao gerar conteúdo de quebra de objeção");
        }
      }),

    competitorAnalysis: protectedProcedure
      .input(z.object({
        competitorName: z.string(),
      }))
      .mutation(async ({ input }) => {
        try {
          const analysis = await analyzeCompetitorStrategy(input.competitorName);
          return { analysis };
        } catch (error) {
          console.error("[Market Intelligence] Error:", error);
          throw new Error("Falha ao analisar concorrente");
        }
      }),

    pricingRecommendations: protectedProcedure
      .mutation(async () => {
        try {
          const recommendations = await generatePricingRecommendations();
          return { recommendations };
        } catch (error) {
          console.error("[Market Intelligence] Error:", error);
          throw new Error("Falha ao gerar recomendações de preço");
        }
      }),
  }),

  instagram: router({
    businessAccount: protectedProcedure
      .input(z.object({
        businessAccountId: z.string(),
      }))
      .query(async ({ input }) => {
        try {
          const account = await getInstagramBusinessAccount(input.businessAccountId);
          return account;
        } catch (error) {
          console.error("[Instagram] Error:", error);
          throw new Error("Falha ao buscar conta de negócio do Instagram");
        }
      }),

    accountInsights: protectedProcedure
      .input(z.object({
        businessAccountId: z.string(),
        metrics: z.array(z.string()).optional(),
      }))
      .query(async ({ input }) => {
        try {
          const insights = await getInstagramAccountInsights(input.businessAccountId, input.metrics);
          return insights;
        } catch (error) {
          console.error("[Instagram] Error:", error);
          throw new Error("Falha ao buscar insights da conta");
        }
      }),

    mediaList: protectedProcedure
      .input(z.object({
        businessAccountId: z.string(),
        limit: z.number().default(10),
      }))
      .query(async ({ input }) => {
        try {
          const media = await getInstagramMediaList(input.businessAccountId, input.limit);
          return media;
        } catch (error) {
          console.error("[Instagram] Error:", error);
          throw new Error("Falha ao buscar lista de mídias");
        }
      }),

    engagementRate: protectedProcedure
      .input(z.object({
        businessAccountId: z.string(),
      }))
      .query(async ({ input }) => {
        try {
          const rate = await calculateEngagementRate(input.businessAccountId);
          return { engagementRate: rate };
        } catch (error) {
          console.error("[Instagram] Error:", error);
          throw new Error("Falha ao calcular taxa de engajamento");
        }
      }),

    competitorAnalysis: protectedProcedure
      .input(z.object({
        competitorBusinessAccountId: z.string(),
      }))
      .query(async ({ input }) => {
        try {
          const analysis = await analyzeCompetitorContent(input.competitorBusinessAccountId);
          return analysis;
        } catch (error) {
          console.error("[Instagram] Error:", error);
          throw new Error("Falha ao analisar conteúdo do concorrente");
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
