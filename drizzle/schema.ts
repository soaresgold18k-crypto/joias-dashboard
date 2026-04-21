import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Produtos sincronizados da API do Bling
 */
export const products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  blingId: varchar("blingId", { length: 64 }).notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  costPrice: int("costPrice").notNull(), // Armazenado em centavos (ex: 10000 = R$ 100,00)
  salePrice: int("salePrice").notNull(), // Armazenado em centavos
  profitMargin: int("profitMargin"), // Percentual de margem (ex: 50 = 50%)
  lastSyncedAt: timestamp("lastSyncedAt").defaultNow(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;

/**
 * Vendas registradas (sincronizadas do Bling)
 */
export const sales = mysqlTable("sales", {
  id: int("id").autoincrement().primaryKey(),
  blingOrderId: varchar("blingOrderId", { length: 64 }).notNull().unique(),
  productId: int("productId").notNull(),
  quantity: int("quantity").notNull().default(1),
  salePrice: int("salePrice").notNull(), // Preço de venda em centavos
  costPrice: int("costPrice").notNull(), // Preço de custo em centavos
  profit: int("profit").notNull(), // Lucro em centavos (salePrice - costPrice) * quantity
  profitMargin: int("profitMargin"), // Percentual de margem
  saleDate: timestamp("saleDate").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Sale = typeof sales.$inferSelect;
export type InsertSale = typeof sales.$inferInsert;

/**
 * Relatórios mensais de lucro
 */
export const reports = mysqlTable("reports", {
  id: int("id").autoincrement().primaryKey(),
  month: varchar("month", { length: 7 }).notNull(), // Formato: YYYY-MM
  totalSales: int("totalSales").notNull(), // Total de vendas em centavos
  totalCost: int("totalCost").notNull(), // Custo total em centavos
  totalProfit: int("totalProfit").notNull(), // Lucro total em centavos
  totalItems: int("totalItems").notNull(), // Quantidade total de itens vendidos
  pdfUrl: text("pdfUrl"), // URL do PDF armazenado em S3
  pdfKey: text("pdfKey"), // Chave do arquivo em S3
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Report = typeof reports.$inferSelect;
export type InsertReport = typeof reports.$inferInsert;

/**
 * Configurações de notificações e metas
 */
export const settings = mysqlTable("settings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  highValueThreshold: int("highValueThreshold").default(50000), // Limiar de venda de alto valor em centavos (padrão R$ 500)
  dailyProfitTarget: int("dailyProfitTarget").default(100000), // Meta de lucro diário em centavos (padrão R$ 1000)
  notificationEmail: varchar("notificationEmail", { length: 320 }),
  enableEmailNotifications: int("enableEmailNotifications").default(1), // 0 ou 1
  averageDeliveryCost: int("averageDeliveryCost").default(4000), // Custo medio de entrega em centavos (padrao R$ 40,00)
  taxRate: int("taxRate").default(10), // Taxa percentual (padrao 10%)
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Setting = typeof settings.$inferSelect;
export type InsertSetting = typeof settings.$inferInsert;
/**
 * Gastos diários do Facebook Ads
 */
export const facebookSpends = mysqlTable("facebookSpends", {
  id: int("id").autoincrement().primaryKey(),
  date: varchar("date", { length: 10 }).notNull(), // Formato: YYYY-MM-DD
  spend: int("spend").notNull(), // Gasto em centavos
  impressions: int("impressions").default(0),
  clicks: int("clicks").default(0),
  conversions: int("conversions").default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type FacebookSpend = typeof facebookSpends.$inferSelect;
export type InsertFacebookSpend = typeof facebookSpends.$inferInsert;

/**
 * Tokens OAuth do Bling
 */
export const blingTokens = mysqlTable("blingTokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  accessToken: text("accessToken").notNull(),
  refreshToken: text("refreshToken"),
  expiresAt: timestamp("expiresAt"),
  refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt"), // refresh_token expira em ~30 dias
  lastRefreshAttempt: timestamp("lastRefreshAttempt"),       // última tentativa de refresh
  refreshFailCount: int("refreshFailCount").default(0),      // falhas consecutivas de refresh
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type BlingToken = typeof blingTokens.$inferSelect;
export type InsertBlingToken = typeof blingTokens.$inferInsert;

/**
 * Trocas de produtos (rastreamento de devoluções e trocas)
 */
export const exchanges = mysqlTable("exchanges", {
  id: int("id").autoincrement().primaryKey(),
  blingOrderId: varchar("blingOrderId", { length: 64 }).notNull(),
  productId: int("productId").notNull().default(0),
  productName: varchar("productName", { length: 255 }), // Nome livre do produto
  quantity: int("quantity").notNull().default(1),
  costPrice: int("costPrice").notNull(), // Custo da troca em centavos
  reason: text("reason"), // Motivo da troca (defeito, tamanho, cor, etc)
  exchangeDate: timestamp("exchangeDate").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Exchange = typeof exchanges.$inferSelect;
export type InsertExchange = typeof exchanges.$inferInsert;
