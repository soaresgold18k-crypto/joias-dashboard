import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { getAllProducts, getSalesMetrics, upsertProduct } from "./db";
import { syncProductsFromBling } from "./bling.service";
import { generateMonthlyReportData, formatReportHTML, notifyHighValueSale, notifyDailyProfitTarget } from "./reports.service";

export const appRouter = router({
  system: systemRouter,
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

    sync: protectedProcedure.mutation(async () => {
      try {
        const blingProducts = await syncProductsFromBling();
        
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
  }),

  dashboard: router({
    summary: publicProcedure
      .input(
        z.object({
          startDate: z.date(),
          endDate: z.date(),
        })
      )
      .query(async ({ input }) => {
        const metrics = await getSalesMetrics(input.startDate, input.endDate);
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
});

export type AppRouter = typeof appRouter;
