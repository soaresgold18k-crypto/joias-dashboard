// server/_core/index.ts
import "dotenv/config";
import express2 from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";

// shared/const.ts
var COOKIE_NAME = "app_session_id";
var ONE_YEAR_MS = 1e3 * 60 * 60 * 24 * 365;
var AXIOS_TIMEOUT_MS = 3e4;
var UNAUTHED_ERR_MSG = "Please login (10001)";
var NOT_ADMIN_ERR_MSG = "You do not have required permission (10002)";

// server/db.ts
import { and, count, eq, gte, lte, sum } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { sql } from "drizzle-orm";

// drizzle/schema.ts
import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
var users = mysqlTable("users", {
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
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull()
});
var products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  blingId: varchar("blingId", { length: 64 }).notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  costPrice: int("costPrice").notNull(),
  // Armazenado em centavos (ex: 10000 = R$ 100,00)
  salePrice: int("salePrice").notNull(),
  // Armazenado em centavos
  profitMargin: int("profitMargin"),
  // Percentual de margem (ex: 50 = 50%)
  lastSyncedAt: timestamp("lastSyncedAt").defaultNow(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var sales = mysqlTable("sales", {
  id: int("id").autoincrement().primaryKey(),
  blingOrderId: varchar("blingOrderId", { length: 64 }).notNull().unique(),
  productId: int("productId").notNull(),
  quantity: int("quantity").notNull().default(1),
  salePrice: int("salePrice").notNull(),
  // Preço de venda em centavos
  costPrice: int("costPrice").notNull(),
  // Preço de custo em centavos
  profit: int("profit").notNull(),
  // Lucro em centavos (salePrice - costPrice) * quantity
  profitMargin: int("profitMargin"),
  // Percentual de margem
  saleDate: timestamp("saleDate").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull()
});
var reports = mysqlTable("reports", {
  id: int("id").autoincrement().primaryKey(),
  month: varchar("month", { length: 7 }).notNull(),
  // Formato: YYYY-MM
  totalSales: int("totalSales").notNull(),
  // Total de vendas em centavos
  totalCost: int("totalCost").notNull(),
  // Custo total em centavos
  totalProfit: int("totalProfit").notNull(),
  // Lucro total em centavos
  totalItems: int("totalItems").notNull(),
  // Quantidade total de itens vendidos
  pdfUrl: text("pdfUrl"),
  // URL do PDF armazenado em S3
  pdfKey: text("pdfKey"),
  // Chave do arquivo em S3
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var settings = mysqlTable("settings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  highValueThreshold: int("highValueThreshold").default(5e4),
  // Limiar de venda de alto valor em centavos (padrão R$ 500)
  dailyProfitTarget: int("dailyProfitTarget").default(1e5),
  // Meta de lucro diário em centavos (padrão R$ 1000)
  notificationEmail: varchar("notificationEmail", { length: 320 }),
  enableEmailNotifications: int("enableEmailNotifications").default(1),
  // 0 ou 1
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var facebookSpends = mysqlTable("facebookSpends", {
  id: int("id").autoincrement().primaryKey(),
  date: varchar("date", { length: 10 }).notNull(),
  // Formato: YYYY-MM-DD
  spend: int("spend").notNull(),
  // Gasto em centavos
  impressions: int("impressions").default(0),
  clicks: int("clicks").default(0),
  conversions: int("conversions").default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var blingTokens = mysqlTable("blingTokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  accessToken: text("accessToken").notNull(),
  refreshToken: text("refreshToken"),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});

// server/_core/env.ts
var ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  blingApiKey: process.env.BLING_API_KEY ?? "",
  blingClientSecret: process.env.BLING_CLIENT_SECRET ?? "",
  facebookClientToken: process.env.FACEBOOK_CLIENT_TOKEN ?? "",
  facebookAdAccountId: process.env.FACEBOOK_AD_ACCOUNT_ID ?? "",
  facebookPixelId: process.env.FACEBOOK_PIXEL_ID ?? ""
};

// server/db.ts
var _db = null;
async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}
async function upsertUser(user) {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }
  try {
    const values = {
      openId: user.openId
    };
    const updateSet = {};
    const textFields = ["name", "email", "loginMethod"];
    const assignNullable = (field) => {
      const value = user[field];
      if (value === void 0) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== void 0) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== void 0) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }
    if (!values.lastSignedIn) {
      values.lastSignedIn = /* @__PURE__ */ new Date();
    }
    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = /* @__PURE__ */ new Date();
    }
    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}
async function getUserByOpenId(openId) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return void 0;
  }
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : void 0;
}
async function getAllProducts() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(products);
}
async function upsertProduct(product) {
  const db = await getDb();
  if (!db) return;
  await db.insert(products).values(product).onDuplicateKeyUpdate({
    set: {
      name: product.name,
      description: product.description,
      costPrice: product.costPrice,
      salePrice: product.salePrice,
      profitMargin: product.profitMargin,
      lastSyncedAt: /* @__PURE__ */ new Date()
    }
  });
}
async function getSalesByDateRange(startDate, endDate) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(sales).where(and(
    gte(sales.saleDate, startDate),
    lte(sales.saleDate, endDate)
  ));
}
async function getSalesMetrics(startDate, endDate) {
  const db = await getDb();
  if (!db) return null;
  const salesData = await db.select({
    totalSales: sum(sales.salePrice),
    totalCost: sum(sales.costPrice),
    totalProfit: sum(sales.profit),
    totalItems: count()
  }).from(sales).where(and(
    gte(sales.saleDate, startDate),
    lte(sales.saleDate, endDate)
  ));
  return salesData.length > 0 ? salesData[0] : null;
}
async function upsertFacebookSpend(spend) {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select().from(facebookSpends).where(eq(facebookSpends.date, spend.date)).limit(1);
  if (existing.length > 0) {
    await db.update(facebookSpends).set({
      spend: spend.spend,
      impressions: spend.impressions,
      clicks: spend.clicks,
      conversions: spend.conversions
    }).where(eq(facebookSpends.date, spend.date));
  } else {
    await db.insert(facebookSpends).values(spend);
  }
}
async function getFacebookSpendsByDateRange(startDate, endDate) {
  const db = await getDb();
  if (!db) return [];
  const formatDate = (date) => date.toISOString().split("T")[0];
  const startStr = formatDate(startDate);
  const endStr = formatDate(endDate);
  return db.select({
    date: facebookSpends.date,
    spend: sql`CAST(COALESCE(SUM(${facebookSpends.spend}), 0) AS SIGNED)`,
    impressions: sql`COALESCE(SUM(${facebookSpends.impressions}), 0)`,
    clicks: sql`COALESCE(SUM(${facebookSpends.clicks}), 0)`,
    conversions: sql`COALESCE(SUM(${facebookSpends.conversions}), 0)`
  }).from(facebookSpends).where(and(
    gte(facebookSpends.date, startStr),
    lte(facebookSpends.date, endStr)
  )).groupBy(facebookSpends.date).orderBy(facebookSpends.date);
}
async function getFacebookSpendMetrics(startDate, endDate) {
  const db = await getDb();
  if (!db) return null;
  const formatDate = (date) => date.toISOString().split("T")[0];
  const startStr = formatDate(startDate);
  const endStr = formatDate(endDate);
  const spendData = await db.select({
    totalSpend: sum(facebookSpends.spend),
    totalImpressions: sum(facebookSpends.impressions),
    totalClicks: sum(facebookSpends.clicks),
    totalConversions: sum(facebookSpends.conversions)
  }).from(facebookSpends).where(and(
    gte(facebookSpends.date, startStr),
    lte(facebookSpends.date, endStr)
  ));
  return spendData.length > 0 ? spendData[0] : null;
}
async function getBlingTokenByUserId(userId) {
  const db = await getDb();
  if (!db) return void 0;
  const result = await db.select().from(blingTokens).where(eq(blingTokens.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : void 0;
}
async function upsertBlingToken(token) {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select().from(blingTokens).where(eq(blingTokens.userId, token.userId)).limit(1);
  if (existing.length > 0) {
    await db.update(blingTokens).set({
      accessToken: token.accessToken,
      refreshToken: token.refreshToken,
      expiresAt: token.expiresAt
    }).where(eq(blingTokens.userId, token.userId));
  } else {
    await db.insert(blingTokens).values(token);
  }
}

// server/_core/cookies.ts
function isSecureRequest(req) {
  if (req.protocol === "https") return true;
  const forwardedProto = req.headers["x-forwarded-proto"];
  if (!forwardedProto) return false;
  const protoList = Array.isArray(forwardedProto) ? forwardedProto : forwardedProto.split(",");
  return protoList.some((proto) => proto.trim().toLowerCase() === "https");
}
function getSessionCookieOptions(req) {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "none",
    secure: isSecureRequest(req)
  };
}

// shared/_core/errors.ts
var HttpError = class extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.name = "HttpError";
  }
};
var ForbiddenError = (msg) => new HttpError(403, msg);

// server/_core/sdk.ts
import axios from "axios";
import { parse as parseCookieHeader } from "cookie";
import { SignJWT, jwtVerify } from "jose";
var isNonEmptyString = (value) => typeof value === "string" && value.length > 0;
var EXCHANGE_TOKEN_PATH = `/webdev.v1.WebDevAuthPublicService/ExchangeToken`;
var GET_USER_INFO_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfo`;
var GET_USER_INFO_WITH_JWT_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;
var OAuthService = class {
  constructor(client) {
    this.client = client;
    console.log("[OAuth] Initialized with baseURL:", ENV.oAuthServerUrl);
    if (!ENV.oAuthServerUrl) {
      console.error(
        "[OAuth] ERROR: OAUTH_SERVER_URL is not configured! Set OAUTH_SERVER_URL environment variable."
      );
    }
  }
  decodeState(state) {
    const redirectUri = atob(state);
    return redirectUri;
  }
  async getTokenByCode(code, state) {
    const payload = {
      clientId: ENV.appId,
      grantType: "authorization_code",
      code,
      redirectUri: this.decodeState(state)
    };
    const { data } = await this.client.post(
      EXCHANGE_TOKEN_PATH,
      payload
    );
    return data;
  }
  async getUserInfoByToken(token) {
    const { data } = await this.client.post(
      GET_USER_INFO_PATH,
      {
        accessToken: token.accessToken
      }
    );
    return data;
  }
};
var createOAuthHttpClient = () => axios.create({
  baseURL: ENV.oAuthServerUrl,
  timeout: AXIOS_TIMEOUT_MS
});
var SDKServer = class {
  client;
  oauthService;
  constructor(client = createOAuthHttpClient()) {
    this.client = client;
    this.oauthService = new OAuthService(this.client);
  }
  deriveLoginMethod(platforms, fallback) {
    if (fallback && fallback.length > 0) return fallback;
    if (!Array.isArray(platforms) || platforms.length === 0) return null;
    const set = new Set(
      platforms.filter((p) => typeof p === "string")
    );
    if (set.has("REGISTERED_PLATFORM_EMAIL")) return "email";
    if (set.has("REGISTERED_PLATFORM_GOOGLE")) return "google";
    if (set.has("REGISTERED_PLATFORM_APPLE")) return "apple";
    if (set.has("REGISTERED_PLATFORM_MICROSOFT") || set.has("REGISTERED_PLATFORM_AZURE"))
      return "microsoft";
    if (set.has("REGISTERED_PLATFORM_GITHUB")) return "github";
    const first = Array.from(set)[0];
    return first ? first.toLowerCase() : null;
  }
  /**
   * Exchange OAuth authorization code for access token
   * @example
   * const tokenResponse = await sdk.exchangeCodeForToken(code, state);
   */
  async exchangeCodeForToken(code, state) {
    return this.oauthService.getTokenByCode(code, state);
  }
  /**
   * Get user information using access token
   * @example
   * const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
   */
  async getUserInfo(accessToken) {
    const data = await this.oauthService.getUserInfoByToken({
      accessToken
    });
    const loginMethod = this.deriveLoginMethod(
      data?.platforms,
      data?.platform ?? data.platform ?? null
    );
    return {
      ...data,
      platform: loginMethod,
      loginMethod
    };
  }
  parseCookies(cookieHeader) {
    if (!cookieHeader) {
      return /* @__PURE__ */ new Map();
    }
    const parsed = parseCookieHeader(cookieHeader);
    return new Map(Object.entries(parsed));
  }
  getSessionSecret() {
    const secret = ENV.cookieSecret;
    return new TextEncoder().encode(secret);
  }
  /**
   * Create a session token for a Manus user openId
   * @example
   * const sessionToken = await sdk.createSessionToken(userInfo.openId);
   */
  async createSessionToken(openId, options = {}) {
    return this.signSession(
      {
        openId,
        appId: ENV.appId,
        name: options.name || ""
      },
      options
    );
  }
  async signSession(payload, options = {}) {
    const issuedAt = Date.now();
    const expiresInMs = options.expiresInMs ?? ONE_YEAR_MS;
    const expirationSeconds = Math.floor((issuedAt + expiresInMs) / 1e3);
    const secretKey = this.getSessionSecret();
    return new SignJWT({
      openId: payload.openId,
      appId: payload.appId,
      name: payload.name
    }).setProtectedHeader({ alg: "HS256", typ: "JWT" }).setExpirationTime(expirationSeconds).sign(secretKey);
  }
  async verifySession(cookieValue) {
    if (!cookieValue) {
      console.warn("[Auth] Missing session cookie");
      return null;
    }
    try {
      const secretKey = this.getSessionSecret();
      const { payload } = await jwtVerify(cookieValue, secretKey, {
        algorithms: ["HS256"]
      });
      const { openId, appId, name } = payload;
      if (!isNonEmptyString(openId) || !isNonEmptyString(appId) || !isNonEmptyString(name)) {
        console.warn("[Auth] Session payload missing required fields");
        return null;
      }
      return {
        openId,
        appId,
        name
      };
    } catch (error) {
      console.warn("[Auth] Session verification failed", String(error));
      return null;
    }
  }
  async getUserInfoWithJwt(jwtToken) {
    const payload = {
      jwtToken,
      projectId: ENV.appId
    };
    const { data } = await this.client.post(
      GET_USER_INFO_WITH_JWT_PATH,
      payload
    );
    const loginMethod = this.deriveLoginMethod(
      data?.platforms,
      data?.platform ?? data.platform ?? null
    );
    return {
      ...data,
      platform: loginMethod,
      loginMethod
    };
  }
  async authenticateRequest(req) {
    const cookies = this.parseCookies(req.headers.cookie);
    const sessionCookie = cookies.get(COOKIE_NAME);
    const session = await this.verifySession(sessionCookie);
    if (!session) {
      throw ForbiddenError("Invalid session cookie");
    }
    const sessionUserId = session.openId;
    const signedInAt = /* @__PURE__ */ new Date();
    let user = await getUserByOpenId(sessionUserId);
    if (!user) {
      try {
        const userInfo = await this.getUserInfoWithJwt(sessionCookie ?? "");
        await upsertUser({
          openId: userInfo.openId,
          name: userInfo.name || null,
          email: userInfo.email ?? null,
          loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
          lastSignedIn: signedInAt
        });
        user = await getUserByOpenId(userInfo.openId);
      } catch (error) {
        console.error("[Auth] Failed to sync user from OAuth:", error);
        throw ForbiddenError("Failed to sync user info");
      }
    }
    if (!user) {
      throw ForbiddenError("User not found");
    }
    await upsertUser({
      openId: user.openId,
      lastSignedIn: signedInAt
    });
    return user;
  }
};
var sdk = new SDKServer();

// server/_core/oauth.ts
function getQueryParam(req, key) {
  const value = req.query[key];
  return typeof value === "string" ? value : void 0;
}
function registerOAuthRoutes(app) {
  app.get("/api/oauth/callback", async (req, res) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");
    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }
    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }
      await upsertUser({
        openId: userInfo.openId,
        name: userInfo.name || null,
        email: userInfo.email ?? null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        lastSignedIn: /* @__PURE__ */ new Date()
      });
      const sessionToken = await sdk.createSessionToken(userInfo.openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS
      });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error);
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}

// server/routers.ts
import { z as z2 } from "zod";

// server/_core/systemRouter.ts
import { z } from "zod";

// server/_core/notification.ts
import { TRPCError } from "@trpc/server";
var TITLE_MAX_LENGTH = 1200;
var CONTENT_MAX_LENGTH = 2e4;
var trimValue = (value) => value.trim();
var isNonEmptyString2 = (value) => typeof value === "string" && value.trim().length > 0;
var buildEndpointUrl = (baseUrl) => {
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(
    "webdevtoken.v1.WebDevService/SendNotification",
    normalizedBase
  ).toString();
};
var validatePayload = (input) => {
  if (!isNonEmptyString2(input.title)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Notification title is required."
    });
  }
  if (!isNonEmptyString2(input.content)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Notification content is required."
    });
  }
  const title = trimValue(input.title);
  const content = trimValue(input.content);
  if (title.length > TITLE_MAX_LENGTH) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Notification title must be at most ${TITLE_MAX_LENGTH} characters.`
    });
  }
  if (content.length > CONTENT_MAX_LENGTH) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Notification content must be at most ${CONTENT_MAX_LENGTH} characters.`
    });
  }
  return { title, content };
};
async function notifyOwner(payload) {
  const { title, content } = validatePayload(payload);
  if (!ENV.forgeApiUrl) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service URL is not configured."
    });
  }
  if (!ENV.forgeApiKey) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service API key is not configured."
    });
  }
  const endpoint = buildEndpointUrl(ENV.forgeApiUrl);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${ENV.forgeApiKey}`,
        "content-type": "application/json",
        "connect-protocol-version": "1"
      },
      body: JSON.stringify({ title, content })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(
        `[Notification] Failed to notify owner (${response.status} ${response.statusText})${detail ? `: ${detail}` : ""}`
      );
      return false;
    }
    return true;
  } catch (error) {
    console.warn("[Notification] Error calling notification service:", error);
    return false;
  }
}

// server/_core/trpc.ts
import { initTRPC, TRPCError as TRPCError2 } from "@trpc/server";
import superjson from "superjson";
var t = initTRPC.context().create({
  transformer: superjson
});
var router = t.router;
var publicProcedure = t.procedure;
var requireUser = t.middleware(async (opts) => {
  const { ctx, next } = opts;
  if (!ctx.user) {
    throw new TRPCError2({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user
    }
  });
});
var protectedProcedure = t.procedure.use(requireUser);
var adminProcedure = t.procedure.use(
  t.middleware(async (opts) => {
    const { ctx, next } = opts;
    if (!ctx.user || ctx.user.role !== "admin") {
      throw new TRPCError2({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user
      }
    });
  })
);

// server/_core/systemRouter.ts
var systemRouter = router({
  health: publicProcedure.input(
    z.object({
      timestamp: z.number().min(0, "timestamp cannot be negative")
    })
  ).query(() => ({
    ok: true
  })),
  notifyOwner: adminProcedure.input(
    z.object({
      title: z.string().min(1, "title is required"),
      content: z.string().min(1, "content is required")
    })
  ).mutation(async ({ input }) => {
    const delivered = await notifyOwner(input);
    return {
      success: delivered
    };
  })
});

// server/daily-sales.service.ts
import { and as and2, gte as gte2, lte as lte2, sql as sql2 } from "drizzle-orm";
async function getDailySales(startDate, endDate) {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[Daily Sales] Database connection failed!");
      return [];
    }
    const adjustedEndDate = new Date(endDate);
    adjustedEndDate.setHours(23, 59, 59, 999);
    console.log("[Daily Sales] Buscando vendas de", startDate.toISOString(), "at\xE9", adjustedEndDate.toISOString());
    const result = await db.select({
      date: sql2`ANY_VALUE(CAST(${sales.saleDate} AS DATE))`.as("date"),
      totalSales: sql2`SUM(${sales.salePrice})`.as("totalSales"),
      totalCost: sql2`SUM(${sales.costPrice})`.as("totalCost"),
      totalProfit: sql2`SUM(${sales.profit})`.as("totalProfit"),
      quantity: sql2`COUNT(*)`.as("quantity")
    }).from(sales).where(
      and2(
        gte2(sales.saleDate, startDate),
        lte2(sales.saleDate, adjustedEndDate)
      )
    ).groupBy(sql2`CAST(${sales.saleDate} AS DATE)`).orderBy(sql2`CAST(${sales.saleDate} AS DATE) ASC`);
    const mapped = result.map((row) => ({
      date: row.date || "",
      totalSales: Number(row.totalSales) || 0,
      totalCost: Number(row.totalCost) || 0,
      totalProfit: Number(row.totalProfit) || 0,
      quantity: Number(row.quantity) || 0
    }));
    return mapped;
  } catch (error) {
    console.error("[Daily Sales] Error fetching daily sales:", error);
    return [];
  }
}
async function getTotalSalesByPeriod(startDate, endDate) {
  try {
    const db = await getDb();
    if (!db) return null;
    const result = await db.select({
      totalSales: sql2`SUM(${sales.salePrice})`.as("totalSales"),
      totalCost: sql2`SUM(${sales.costPrice})`.as("totalCost"),
      totalProfit: sql2`SUM(${sales.profit})`.as("totalProfit"),
      quantity: sql2`COUNT(*)`.as("quantity")
    }).from(sales).where(
      and2(
        gte2(sales.saleDate, startDate),
        lte2(sales.saleDate, endDate)
      )
    );
    return result.length > 0 ? {
      totalSales: Number(result[0].totalSales) || 0,
      totalCost: Number(result[0].totalCost) || 0,
      totalProfit: Number(result[0].totalProfit) || 0,
      quantity: Number(result[0].quantity) || 0
    } : null;
  } catch (error) {
    console.error("[Daily Sales] Error fetching total sales:", error);
    return null;
  }
}

// server/bling-oauth.service.ts
var BLING_OAUTH_URL = "https://www.bling.com.br/Api/v3/oauth/authorize";
var BLING_TOKEN_URL = "https://api.bling.com.br/Api/v3/oauth/token";
var BLING_CLIENT_ID = "45b1239648db1a14278914df32a94e4c55db6c95";
function generateBlingAuthorizationUrl(redirectUri, state) {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: BLING_CLIENT_ID,
    redirect_uri: redirectUri,
    state: state || Math.random().toString(36).substring(7),
    scope: "product:read product:write order:read order:write"
  });
  return `${BLING_OAUTH_URL}?${params.toString()}`;
}
async function exchangeCodeForToken(code, redirectUri) {
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri
  });
  const credentials = Buffer.from(
    `${BLING_CLIENT_ID}:${ENV.blingClientSecret}`
  ).toString("base64");
  const response = await fetch(BLING_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Authorization": `Basic ${credentials}`
    },
    body: params.toString()
  });
  if (!response.ok) {
    const error = await response.text();
    console.error("[Bling OAuth] Token exchange failed:", error);
    throw new Error(`Failed to exchange code for token: ${error}`);
  }
  return response.json();
}
async function refreshAccessToken(refreshToken, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const params = new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: BLING_CLIENT_ID,
        client_secret: ENV.blingClientSecret
      });
      const response = await fetch(BLING_TOKEN_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: params.toString()
      });
      if (!response.ok) {
        const errorText = await response.text();
        const errorData = tryParseJSON(errorText);
        console.error(`[Bling OAuth] Token refresh attempt ${attempt}/${retries} failed:`, errorData);
        if (errorData?.error === "invalid_grant" && attempt < retries) {
          console.log(`[Bling OAuth] Retrying token refresh (attempt ${attempt + 1}/${retries})...`);
          await new Promise((resolve) => setTimeout(resolve, 1e3 * attempt));
          continue;
        }
        throw new Error(`Failed to refresh token: ${errorData?.error_description || errorText}`);
      }
      const result = await response.json();
      console.log("[Bling OAuth] Token refreshed successfully");
      return result;
    } catch (error) {
      if (attempt === retries) {
        throw error;
      }
      console.log(`[Bling OAuth] Retry attempt ${attempt + 1}/${retries}...`);
      await new Promise((resolve) => setTimeout(resolve, 1e3 * attempt));
    }
  }
  throw new Error("Failed to refresh token after all retries");
}
function tryParseJSON(text2) {
  try {
    return JSON.parse(text2);
  } catch {
    return null;
  }
}
function isTokenExpired(expiresAt) {
  if (!expiresAt) return true;
  return /* @__PURE__ */ new Date() >= expiresAt;
}
function calculateExpirationDate(expiresIn) {
  const expirationMs = (expiresIn - 300) * 1e3;
  return new Date(Date.now() + expirationMs);
}

// server/bling-v3.service.ts
async function syncProductsFromBlingV3(userId) {
  let blingToken = await getBlingTokenByUserId(userId);
  if (!blingToken) {
    throw new Error("Usu\xE1rio n\xE3o autorizado no Bling. Fa\xE7a login primeiro.");
  }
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
          expiresAt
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
        "Accept": "application/json"
      }
    });
    if (response.status === 401) {
      console.error("[Bling V3] Token expirado ou inv\xE1lido (401), tentando renovar...");
      if (blingToken.refreshToken) {
        try {
          const refreshedToken = await refreshAccessToken(blingToken.refreshToken);
          const expiresAt = calculateExpirationDate(refreshedToken.expires_in);
          await upsertBlingToken({
            userId,
            accessToken: refreshedToken.access_token,
            refreshToken: refreshedToken.refresh_token || blingToken.refreshToken,
            expiresAt
          });
          const updatedToken = await getBlingTokenByUserId(userId);
          if (updatedToken) {
            blingToken = updatedToken;
            accessToken = blingToken.accessToken;
          }
          console.log("[Bling V3] Token renovado, tentando novamente...");
          const retryResponse = await fetch(url, {
            headers: {
              "Authorization": `Bearer ${accessToken}`,
              "Accept": "application/json"
            }
          });
          if (!retryResponse.ok) {
            const errorData = await retryResponse.text();
            console.error("[Bling V3] API Error after refresh:", errorData);
            throw new Error(`Bling API v3 Error: ${retryResponse.status} ${retryResponse.statusText}`);
          }
          const data2 = await retryResponse.json();
          if (!data2.data || data2.data.length === 0) {
            console.log("[Bling V3] No products found");
            return [];
          }
          console.log(`[Bling V3] Sincronizados ${data2.data.length} produtos`);
          return data2.data.map((produto) => {
            const costPrice = produto.custo ? Math.round(produto.custo * 100) : 0;
            const salePrice = Math.round(produto.valor * 100);
            const profitMargin = costPrice > 0 ? Math.round((salePrice - costPrice) / salePrice * 100) : 0;
            return {
              blingId: String(produto.id),
              name: produto.nome,
              description: produto.descricao || null,
              costPrice,
              salePrice,
              profitMargin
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
    const data = await response.json();
    if (!data.data || data.data.length === 0) {
      console.log("[Bling V3] No products found");
      return [];
    }
    console.log(`[Bling V3] Sincronizados ${data.data.length} produtos`);
    return data.data.map((produto) => {
      const costPrice = produto.custo ? Math.round(produto.custo * 100) : 0;
      const salePrice = Math.round(produto.valor * 100);
      const profitMargin = costPrice > 0 ? Math.round((salePrice - costPrice) / salePrice * 100) : 0;
      return {
        blingId: String(produto.id),
        name: produto.nome,
        description: produto.descricao || null,
        costPrice,
        salePrice,
        profitMargin
      };
    });
  } catch (error) {
    console.error("[Bling V3 Service] Error fetching products:", error);
    throw error;
  }
}
async function fetchOrdersFromBlingV3(userId, startDate, endDate) {
  let blingToken = await getBlingTokenByUserId(userId);
  if (!blingToken) {
    throw new Error("Usu\xE1rio n\xE3o autorizado no Bling. Fa\xE7a login primeiro.");
  }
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
          expiresAt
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
    let todosPedidos = [];
    let pagina = 1;
    let temMais = true;
    const dataInicio = startDate ? startDate.toISOString().split("T")[0] : void 0;
    const dataFim = endDate ? endDate.toISOString().split("T")[0] : void 0;
    while (temMais) {
      if (pagina > 1) {
        await new Promise((resolve) => setTimeout(resolve, 500));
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
          "Accept": "application/json"
        }
      });
      if (response.status === 401) {
        console.error("[Bling V3] Token expirado ou inv\xE1lido (401), tentando renovar...");
        if (blingToken.refreshToken) {
          try {
            const refreshedToken = await refreshAccessToken(blingToken.refreshToken);
            const expiresAt = calculateExpirationDate(refreshedToken.expires_in);
            await upsertBlingToken({
              userId,
              accessToken: refreshedToken.access_token,
              refreshToken: refreshedToken.refresh_token || blingToken.refreshToken,
              expiresAt
            });
            const updatedToken = await getBlingTokenByUserId(userId);
            if (updatedToken) {
              blingToken = updatedToken;
              accessToken = blingToken.accessToken;
            }
            console.log("[Bling V3] Token renovado, tentando novamente...");
            const retryResponse = await fetch(url, {
              headers: {
                "Authorization": `Bearer ${accessToken}`,
                "Accept": "application/json"
              }
            });
            if (!retryResponse.ok) {
              const errorData = await retryResponse.text();
              console.error("[Bling V3] API Error after refresh:", errorData);
              throw new Error(`Bling API v3 Error: ${retryResponse.status} ${retryResponse.statusText}`);
            }
            const data2 = await retryResponse.json();
            const pedidos2 = data2.data || [];
            if (pedidos2.length === 0) {
              temMais = false;
              break;
            }
            todosPedidos = [...todosPedidos, ...pedidos2];
            temMais = pedidos2.length === 100;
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
      const data = await response.json();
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
    return todosPedidos.map((pedido) => ({
      id: String(pedido.id),
      total: pedido.total || 0,
      date: pedido.dataEmissao || pedido.data || (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
      items: [
        {
          productId: "venda_total",
          quantity: 1,
          price: pedido.total || 0
        }
      ]
    }));
  } catch (error) {
    console.error("[Bling V3 Service] Error fetching orders:", error);
    throw error;
  }
}

// server/bling-sales.service.ts
import { eq as eq2 } from "drizzle-orm";
async function syncSalesFromBling(userId, startDate, endDate) {
  try {
    const blingToken = await getBlingTokenByUserId(userId);
    if (!blingToken) {
      throw new Error("Usu\xE1rio n\xE3o autorizado no Bling.");
    }
    const end = endDate || /* @__PURE__ */ new Date();
    const start = startDate || new Date(end.getTime() - 90 * 24 * 60 * 60 * 1e3);
    const orders = await fetchOrdersFromBlingV3(userId, start, end);
    if (orders.length === 0) return 0;
    const db = await getDb();
    if (!db) return 0;
    let syncedCount = 0;
    for (const order of orders) {
      try {
        const orderId = String(order.id || order.numero);
        const orderDate = order.date ? new Date(order.date) : /* @__PURE__ */ new Date();
        const salePriceCents = Math.round(Number(order.total || 0) * 100);
        const existing = await db.select().from(sales).where(eq2(sales.blingOrderId, orderId));
        if (existing.length > 0) {
          await db.update(sales).set({ salePrice: salePriceCents, profit: salePriceCents }).where(eq2(sales.blingOrderId, orderId));
        } else {
          await db.insert(sales).values({
            blingOrderId: orderId,
            productId: 1,
            quantity: 1,
            salePrice: salePriceCents,
            costPrice: 0,
            profit: salePriceCents,
            profitMargin: 100,
            saleDate: orderDate
          });
        }
        syncedCount++;
      } catch (error) {
        console.error(`Erro ao salvar pedido ${order.id}:`, error);
      }
    }
    return syncedCount;
  } catch (error) {
    console.error("[Bling Sales] Erro:", error);
    throw error;
  }
}

// server/reports.service.ts
async function generateMonthlyReportData(year, month) {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);
  const sales2 = await getSalesByDateRange(startDate, endDate);
  if (!sales2 || sales2.length === 0) {
    return null;
  }
  const totalSales = sales2.reduce((sum2, s) => sum2 + s.salePrice, 0);
  const totalCost = sales2.reduce((sum2, s) => sum2 + s.costPrice, 0);
  const totalProfit = sales2.reduce((sum2, s) => sum2 + s.profit, 0);
  const totalItems = sales2.length;
  const productMap = /* @__PURE__ */ new Map();
  sales2.forEach((sale) => {
    const existing = productMap.get(sale.productId);
    if (existing) {
      existing.profit += sale.profit;
    } else {
      productMap.set(sale.productId, {
        name: "",
        // Será preenchido depois
        profit: sale.profit,
        margin: sale.profitMargin || 0
      });
    }
  });
  const topProducts = Array.from(productMap.values()).sort((a, b) => b.profit - a.profit).slice(0, 5);
  const monthStr = `${year}-${String(month).padStart(2, "0")}`;
  return {
    month: monthStr,
    totalSales,
    totalCost,
    totalProfit,
    totalItems,
    topProducts
  };
}
function formatReportHTML(data) {
  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL"
    }).format(value / 100);
  };
  const topProductsHTML = data.topProducts.map(
    (p, i) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #ddd;">${i + 1}</td>
      <td style="padding: 12px; border-bottom: 1px solid #ddd;">${p.name}</td>
      <td style="padding: 12px; border-bottom: 1px solid #ddd; text-align: right;">${formatCurrency(p.profit)}</td>
      <td style="padding: 12px; border-bottom: 1px solid #ddd; text-align: right;">${p.margin}%</td>
    </tr>
  `
  ).join("");
  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Relat\xF3rio de Lucro - ${data.month}</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      background-color: #f5f5f5;
      color: #333;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
      background-color: white;
      padding: 40px;
      border-radius: 8px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    .header {
      text-align: center;
      margin-bottom: 40px;
      border-bottom: 3px solid #0066cc;
      padding-bottom: 20px;
    }
    .header h1 {
      margin: 0;
      color: #0066cc;
      font-size: 32px;
    }
    .header p {
      margin: 5px 0 0 0;
      color: #666;
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 20px;
      margin-bottom: 40px;
    }
    .metric-card {
      background: linear-gradient(135deg, #0066cc 0%, #ff8c00 100%);
      color: white;
      padding: 20px;
      border-radius: 8px;
      text-align: center;
    }
    .metric-label {
      font-size: 12px;
      opacity: 0.9;
      margin-bottom: 10px;
    }
    .metric-value {
      font-size: 24px;
      font-weight: bold;
    }
    .section {
      margin-bottom: 40px;
    }
    .section h2 {
      color: #0066cc;
      border-bottom: 2px solid #0066cc;
      padding-bottom: 10px;
      margin-bottom: 20px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 20px;
    }
    table th {
      background-color: #0066cc;
      color: white;
      padding: 12px;
      text-align: left;
      font-weight: bold;
    }
    table td {
      padding: 12px;
      border-bottom: 1px solid #ddd;
    }
    .footer {
      text-align: center;
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #ddd;
      color: #666;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Relat\xF3rio de Lucro</h1>
      <p>Per\xEDodo: ${data.month}</p>
    </div>

    <div class="metrics">
      <div class="metric-card">
        <div class="metric-label">Total de Vendas</div>
        <div class="metric-value">${formatCurrency(data.totalSales)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Custo Total</div>
        <div class="metric-value">${formatCurrency(data.totalCost)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Lucro Total</div>
        <div class="metric-value">${formatCurrency(data.totalProfit)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Total de Itens</div>
        <div class="metric-value">${data.totalItems}</div>
      </div>
    </div>

    <div class="section">
      <h2>Top 5 Produtos Mais Lucrativos</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Produto</th>
            <th style="text-align: right;">Lucro</th>
            <th style="text-align: right;">Margem</th>
          </tr>
        </thead>
        <tbody>
          ${topProductsHTML}
        </tbody>
      </table>
    </div>

    <div class="footer">
      <p>Este relat\xF3rio foi gerado automaticamente pelo Dashboard de Lucro.</p>
      <p>Data de Gera\xE7\xE3o: ${(/* @__PURE__ */ new Date()).toLocaleString("pt-BR")}</p>
    </div>
  </div>
</body>
</html>
  `;
}
async function notifyHighValueSale(productName, saleAmount, profit) {
  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL"
    }).format(value / 100);
  };
  await notifyOwner({
    title: "\u{1F389} Venda de Alto Valor Registrada",
    content: `Produto: ${productName}
Valor: ${formatCurrency(saleAmount)}
Lucro: ${formatCurrency(profit)}`
  });
}
async function notifyDailyProfitTarget(dailyProfit, target) {
  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL"
    }).format(value / 100);
  };
  await notifyOwner({
    title: "\u{1F3AF} Meta de Lucro Di\xE1rio Atingida!",
    content: `Lucro do dia: ${formatCurrency(dailyProfit)}
Meta: ${formatCurrency(target)}
Resultado: ${formatCurrency(dailyProfit - target)} acima da meta`
  });
}

// server/facebook.service.ts
async function getFacebookAdAccounts() {
  try {
    if (ENV.facebookAdAccountId) {
      const adAccountId = ENV.facebookAdAccountId.startsWith("act_") ? ENV.facebookAdAccountId : `act_${ENV.facebookAdAccountId}`;
      const response2 = await fetch(
        `https://graph.facebook.com/v25.0/${adAccountId}?fields=id,name&access_token=${ENV.facebookClientToken}`
      );
      if (!response2.ok) {
        throw new Error(`Facebook API error: ${response2.statusText}`);
      }
      const data2 = await response2.json();
      return [{
        id: data2.id,
        name: data2.name || "Unnamed Account",
        spend: 0
        // Spend será buscado via insights
      }];
    }
    const response = await fetch(
      `https://graph.facebook.com/v25.0/me/adaccounts?fields=id,name&access_token=${ENV.facebookClientToken}`
    );
    if (!response.ok) {
      throw new Error(`Facebook API error: ${response.statusText}`);
    }
    const data = await response.json();
    if (!data.data || !Array.isArray(data.data)) {
      console.warn("[Facebook] No ad accounts found");
      return [];
    }
    return data.data.map((account) => ({
      id: account.id,
      name: account.name || "Unnamed Account",
      spend: 0
      // Spend será buscado via insights
    }));
  } catch (error) {
    console.error("[Facebook] Error fetching ad accounts:", error);
    throw error;
  }
}
async function getDailySpend(adAccountId, startDate, endDate) {
  try {
    const formatDate = (date) => date.toISOString().split("T")[0];
    const formattedAdAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
    const allData = [];
    console.log(`[Facebook] Fetching TODAY's data (real-time)`);
    const todayUrl = `https://graph.facebook.com/v25.0/${formattedAdAccountId}/insights?fields=spend,impressions,clicks,conversions,date_start&date_preset=today&time_increment=1&access_token=${ENV.facebookClientToken}`;
    const todayResponse = await fetch(todayUrl);
    if (todayResponse.ok) {
      const todayData = await todayResponse.json();
      console.log(`[Facebook] Today API returned ${todayData.data?.length || 0} entries`);
      if (todayData.data && todayData.data.length > 0) {
        console.log(`[Facebook] Today's spend data:`, todayData.data);
        allData.push(...todayData.data.map((item) => ({
          date: item.date_start || (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
          spend: parseFloat(item.spend) || 0,
          impressions: parseInt(item.impressions) || 0,
          clicks: parseInt(item.clicks) || 0,
          conversions: parseInt(item.conversions) || 0
        })));
      }
    } else {
      console.warn(`[Facebook] Failed to fetch today's data: ${todayResponse.statusText}`);
    }
    const thirtyDaysAgo = new Date(endDate);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const historicalStartDate = thirtyDaysAgo > startDate ? thirtyDaysAgo : startDate;
    const yesterday = new Date(endDate);
    yesterday.setDate(yesterday.getDate() - 1);
    if (historicalStartDate <= yesterday) {
      console.log(`[Facebook] Fetching historical data from ${formatDate(historicalStartDate)} to ${formatDate(yesterday)}`);
      const historicalUrl = `https://graph.facebook.com/v25.0/${formattedAdAccountId}/insights?fields=spend,impressions,clicks,conversions,date_start,date_stop&time_range={"since":"${formatDate(historicalStartDate)}","until":"${formatDate(yesterday)}"}&time_increment=1&access_token=${ENV.facebookClientToken}`;
      const historicalResponse = await fetch(historicalUrl);
      if (historicalResponse.ok) {
        const historicalData = await historicalResponse.json();
        console.log(`[Facebook] Historical API returned ${historicalData.data?.length || 0} days`);
        if (historicalData.data && historicalData.data.length > 0) {
          console.log(`[Facebook] Historical data - First day: ${historicalData.data[0].date_start}, Last day: ${historicalData.data[historicalData.data.length - 1].date_start}`);
          allData.push(...historicalData.data.map((item) => ({
            date: item.date_start || (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
            spend: parseFloat(item.spend) || 0,
            impressions: parseInt(item.impressions) || 0,
            clicks: parseInt(item.clicks) || 0,
            conversions: parseInt(item.conversions) || 0
          })));
        }
      }
    }
    if (allData.length === 0) {
      console.warn("[Facebook] No spending data found");
      return [];
    }
    const uniqueData = /* @__PURE__ */ new Map();
    allData.forEach((item) => {
      uniqueData.set(item.date, item);
    });
    return Array.from(uniqueData.values()).sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    console.error("[Facebook] Error fetching daily spend:", error);
    throw error;
  }
}
function calculateROI(profit, spend) {
  if (spend === 0) return 0;
  const spendInCents = spend * 100;
  return Math.round(profit / spendInCents * 100 * 100) / 100;
}

// server/facebook-pixel.service.ts
async function getPixelRealTimeData() {
  try {
    if (!ENV.facebookPixelId) {
      throw new Error("Facebook Pixel ID not configured");
    }
    console.log(`[Facebook Pixel] Fetching real-time data for pixel ${ENV.facebookPixelId}`);
    const url = `https://graph.facebook.com/v25.0/${ENV.facebookPixelId}?fields=events,creation_time&access_token=${ENV.facebookClientToken}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Facebook Pixel API error: ${response.statusText}`);
    }
    const data = await response.json();
    console.log(`[Facebook Pixel] Pixel data retrieved successfully`);
    let totalSpend = 0;
    let totalEvents = 0;
    if (data.events && Array.isArray(data.events)) {
      totalEvents = data.events.length;
      data.events.forEach((event) => {
        if (event.custom_data?.value) {
          totalSpend += parseFloat(event.custom_data.value);
        }
      });
    }
    return {
      pixelId: ENV.facebookPixelId,
      totalEvents,
      totalSpend,
      lastUpdated: (/* @__PURE__ */ new Date()).toISOString()
    };
  } catch (error) {
    console.error("[Facebook Pixel] Error fetching real-time data:", error);
    throw error;
  }
}
async function getPixelEventsByDateRange(startDate, endDate) {
  try {
    if (!ENV.facebookPixelId) {
      throw new Error("Facebook Pixel ID not configured");
    }
    const formatDate = (date) => Math.floor(date.getTime() / 1e3);
    console.log(`[Facebook Pixel] Fetching events from ${startDate} to ${endDate}`);
    const url = `https://graph.facebook.com/v25.0/${ENV.facebookPixelId}/events?fields=event_name,event_time,event_id,user_data,custom_data&start_time=${formatDate(startDate)}&end_time=${formatDate(endDate)}&access_token=${ENV.facebookClientToken}`;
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
async function getPixelDailySpend(startDate, endDate) {
  try {
    const events = await getPixelEventsByDateRange(startDate, endDate);
    const dailySpend = /* @__PURE__ */ new Map();
    events.forEach((event) => {
      const eventDate = new Date(event.event_time * 1e3).toISOString().split("T")[0];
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

// server/routers.ts
import { eq as eq3, and as and3, gte as gte3, lte as lte3 } from "drizzle-orm";
var appRouter = router({
  system: systemRouter,
  admin: router({
    deleteSales: protectedProcedure.mutation(async ({ ctx }) => {
      try {
        if (ctx.user?.role !== "admin") {
          return { success: false, message: "Apenas admin pode deletar vendas" };
        }
        const db = await getDb();
        if (!db) return { success: false, message: "Database not available" };
        console.log("[Admin] Deletando TODAS as vendas...");
        await db.delete(sales);
        console.log("[Admin] Vendas deletadas com sucesso");
        return { success: true, message: "Todas as vendas foram deletadas" };
      } catch (error) {
        console.error("[Admin] Erro ao deletar vendas:", error);
        return { success: false, message: String(error) };
      }
    })
  }),
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true
      };
    })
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
            message: "Usu\xE1rio n\xE3o autenticado"
          };
        }
        const blingProducts = await syncProductsFromBlingV3(ctx.user.id);
        for (const product of blingProducts) {
          await upsertProduct(product);
        }
        return {
          success: true,
          count: blingProducts.length,
          message: `Sincronizados ${blingProducts.length} produtos do Bling`
        };
      } catch (error) {
        console.error("[Products Sync] Error:", error);
        return {
          success: false,
          count: 0,
          message: `Erro ao sincronizar produtos: ${error instanceof Error ? error.message : "Erro desconhecido"}`
        };
      }
    }),
    syncSales: protectedProcedure.input(
      z2.object({
        startDate: z2.number().optional(),
        endDate: z2.number().optional()
      })
    ).mutation(async ({ input, ctx }) => {
      try {
        if (!ctx.user?.id) {
          return {
            success: false,
            count: 0,
            message: "Usu\xE1rio n\xE3o autenticado"
          };
        }
        const startDate = input.startDate ? new Date(input.startDate) : void 0;
        const endDate = input.endDate ? new Date(input.endDate) : void 0;
        const count2 = await syncSalesFromBling(ctx.user.id, startDate, endDate);
        return {
          success: true,
          count: count2,
          message: `Sincronizadas ${count2} vendas do Bling`
        };
      } catch (error) {
        console.error("[Sales Sync] Error:", error);
        return {
          success: false,
          count: 0,
          message: `Erro ao sincronizar vendas: ${error instanceof Error ? error.message : "Erro desconhecido"}`
        };
      }
    })
  }),
  dashboard: router({
    summary: publicProcedure.input(
      z2.object({
        startDate: z2.number(),
        endDate: z2.number()
      })
    ).query(async ({ input }) => {
      const startDate = new Date(input.startDate);
      const endDate = new Date(input.endDate);
      const metrics = await getSalesMetrics(startDate, endDate);
      const products2 = await getAllProducts();
      if (!metrics) {
        return {
          totalSales: 0,
          totalCost: 0,
          totalProfit: 0,
          totalItems: 0,
          averageProfitMargin: 0,
          topProducts: []
        };
      }
      const totalSales = Number(metrics.totalSales) || 0;
      const totalCost = Number(metrics.totalCost) || 0;
      const totalProfit = Number(metrics.totalProfit) || 0;
      const totalItems = Number(metrics.totalItems) || 0;
      const averageProfitMargin = totalSales > 0 ? Math.round(totalProfit / totalSales * 100) : 0;
      const topProducts = products2.sort((a, b) => {
        const profitA = b.salePrice - b.costPrice;
        const profitB = a.salePrice - a.costPrice;
        return profitB - profitA;
      }).slice(0, 5).map((p) => ({
        id: p.id,
        name: p.name,
        costPrice: p.costPrice,
        salePrice: p.salePrice,
        profit: p.salePrice - p.costPrice,
        profitMargin: p.profitMargin
      }));
      return {
        totalSales,
        totalCost,
        totalProfit,
        totalItems,
        averageProfitMargin,
        topProducts
      };
    }),
    dailySales: publicProcedure.input(
      z2.object({
        startDate: z2.number(),
        endDate: z2.number()
      })
    ).query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const startDate = new Date(input.startDate);
      const endDate = new Date(input.endDate);
      const allSales = await db.select({
        id: sales.id,
        blingOrderId: sales.blingOrderId,
        saleDate: sales.saleDate,
        salePrice: sales.salePrice,
        quantity: sales.quantity
      }).from(sales).where(and3(
        gte3(sales.saleDate, startDate),
        lte3(sales.saleDate, endDate)
      )).orderBy(sales.saleDate);
      const byDay = {};
      for (const sale of allSales) {
        const dateKey = new Date(sale.saleDate).toISOString().split("T")[0];
        if (!byDay[dateKey]) {
          byDay[dateKey] = { date: dateKey, orders: [], total: 0, count: 0 };
        }
        byDay[dateKey].orders.push({
          id: sale.blingOrderId,
          value: Number(sale.salePrice)
        });
        byDay[dateKey].total += Number(sale.salePrice);
        byDay[dateKey].count += 1;
      }
      return Object.values(byDay).sort((a, b) => b.date.localeCompare(a.date));
    })
  }),
  reports: router({
    generateMonthly: protectedProcedure.input(
      z2.object({
        year: z2.number().int().min(2020).max(2100),
        month: z2.number().int().min(1).max(12)
      })
    ).mutation(async ({ input }) => {
      try {
        const reportData = await generateMonthlyReportData(input.year, input.month);
        if (!reportData) {
          return {
            success: false,
            message: "Nenhum dado de vendas encontrado para este per\xEDodo"
          };
        }
        const htmlContent = formatReportHTML(reportData);
        return {
          success: true,
          message: "Relat\xF3rio gerado com sucesso",
          html: htmlContent,
          data: reportData
        };
      } catch (error) {
        console.error("[Reports] Error generating monthly report:", error);
        return {
          success: false,
          message: `Erro ao gerar relat\xF3rio: ${error instanceof Error ? error.message : "Erro desconhecido"}`
        };
      }
    }),
    notifyHighValue: protectedProcedure.input(
      z2.object({
        productName: z2.string(),
        saleAmount: z2.number(),
        profit: z2.number()
      })
    ).mutation(async ({ input }) => {
      try {
        await notifyHighValueSale(input.productName, input.saleAmount, input.profit);
        return { success: true, message: "Notifica\xE7\xE3o enviada" };
      } catch (error) {
        console.error("[Reports] Error sending high value notification:", error);
        return { success: false, message: "Erro ao enviar notifica\xE7\xE3o" };
      }
    }),
    notifyDailyTarget: protectedProcedure.input(
      z2.object({
        dailyProfit: z2.number(),
        target: z2.number()
      })
    ).mutation(async ({ input }) => {
      try {
        if (input.dailyProfit >= input.target) {
          await notifyDailyProfitTarget(input.dailyProfit, input.target);
          return { success: true, message: "Notifica\xE7\xE3o de meta enviada" };
        }
        return { success: false, message: "Meta n\xE3o atingida" };
      } catch (error) {
        console.error("[Reports] Error sending daily target notification:", error);
        return { success: false, message: "Erro ao enviar notifica\xE7\xE3o" };
      }
    })
  }),
  bling: router({
    getAuthorizationUrl: publicProcedure.input(
      z2.object({
        redirectUri: z2.string().url()
      })
    ).query(({ input }) => {
      const authUrl = generateBlingAuthorizationUrl(input.redirectUri);
      return { authUrl };
    }),
    authorize: protectedProcedure.input(
      z2.object({
        code: z2.string(),
        redirectUri: z2.string().url()
      })
    ).mutation(async ({ input, ctx }) => {
      try {
        if (!ctx.user?.id) {
          return {
            success: false,
            message: "Usu\xE1rio n\xE3o autenticado"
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
          expiresAt
        });
        return {
          success: true,
          message: "Autoriza\xE7\xE3o conclu\xEDda com sucesso"
        };
      } catch (error) {
        console.error("[Bling OAuth] Authorization error:", error);
        return {
          success: false,
          message: `Erro na autoriza\xE7\xE3o: ${error instanceof Error ? error.message : "Erro desconhecido"}`
        };
      }
    }),
    getToken: protectedProcedure.query(async ({ ctx }) => {
      if (!ctx.user?.id) {
        return { token: null };
      }
      const token = await getBlingTokenByUserId(ctx.user.id);
      return { token: token ? { accessToken: token.accessToken } : null };
    }),
    disconnect: protectedProcedure.mutation(async ({ ctx }) => {
      if (!ctx.user?.id) {
        return {
          success: false,
          message: "Usu\xE1rio n\xE3o autenticado"
        };
      }
      try {
        const db = await getDb();
        if (!db) {
          throw new Error("Database not available");
        }
        await db.delete(blingTokens).where(
          eq3(blingTokens.userId, ctx.user.id)
        );
        return {
          success: true,
          message: "Desconectado do Bling com sucesso"
        };
      } catch (error) {
        console.error("[Bling] Disconnect error:", error);
        return {
          success: false,
          message: `Erro ao desconectar: ${error instanceof Error ? error.message : "Erro desconhecido"}`
        };
      }
    }),
    testConnection: protectedProcedure.query(async ({ ctx }) => {
      if (!ctx.user?.id) {
        return {
          connected: false,
          message: "Usuario nao autenticado"
        };
      }
      try {
        const token = await getBlingTokenByUserId(ctx.user.id);
        if (!token) {
          return {
            connected: false,
            message: "Usuario nao autorizado no Bling"
          };
        }
        const response = await fetch("https://api.bling.com.br/Api/v3/produtos?limite=1", {
          headers: {
            "Authorization": `Bearer ${token.accessToken}`,
            "Accept": "application/json"
          }
        });
        if (response.ok) {
          return {
            connected: true,
            message: "Conectado ao Bling com sucesso"
          };
        } else if (response.status === 401) {
          return {
            connected: false,
            message: "Token invalido ou expirado. Autorize novamente."
          };
        } else {
          return {
            connected: false,
            message: `Erro ao conectar ao Bling: ${response.status} ${response.statusText}`
          };
        }
      } catch (error) {
        return {
          connected: false,
          message: `Erro ao testar conexao: ${error instanceof Error ? error.message : "Erro desconhecido"}`
        };
      }
    })
  }),
  facebook: router({
    syncSpends: protectedProcedure.input(
      z2.object({
        startDate: z2.number().optional(),
        endDate: z2.number().optional()
      })
    ).mutation(async ({ input }) => {
      try {
        const endDate = input.endDate ? new Date(input.endDate) : /* @__PURE__ */ new Date();
        const startDate = input.startDate ? new Date(input.startDate) : new Date(endDate.getTime() - 90 * 24 * 60 * 60 * 1e3);
        const accounts = await getFacebookAdAccounts();
        if (accounts.length === 0) {
          return {
            success: false,
            message: "Nenhuma conta de an\xFAncios encontrada"
          };
        }
        let totalSpends = 0;
        for (const account of accounts) {
          const dailySpends = await getDailySpend(account.id, startDate, endDate);
          for (const spend of dailySpends) {
            await upsertFacebookSpend({
              date: spend.date,
              spend: Math.round(spend.spend * 100),
              // Facebook returns in reais, convert to centavos
              impressions: spend.impressions,
              clicks: spend.clicks,
              conversions: spend.conversions
            });
            totalSpends += spend.spend;
          }
        }
        return {
          success: true,
          message: `Sincronizados gastos de ${accounts.length} conta(s)`,
          totalSpends
        };
      } catch (error) {
        console.error("[Facebook] Error syncing spends:", error);
        return {
          success: false,
          message: `Erro ao sincronizar gastos: ${error instanceof Error ? error.message : "Erro desconhecido"}`
        };
      }
    }),
    metrics: publicProcedure.input(
      z2.object({
        startDate: z2.number(),
        endDate: z2.number()
      })
    ).query(async ({ input }) => {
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
          costPerClick: totalSpend > 0 ? Math.round(totalSpend / (Number(spendMetrics?.totalClicks) || 1) * 100) / 100 : 0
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
          costPerClick: 0
        };
      }
    }),
    dailySpends: publicProcedure.input(
      z2.object({
        startDate: z2.number(),
        endDate: z2.number()
      })
    ).query(async ({ input }) => {
      try {
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);
        const dailySpends = await getFacebookSpendsByDateRange(startDate, endDate);
        const mapped = dailySpends.map((spend) => ({
          date: spend.date,
          spend: Number(spend.spend) || 0,
          impressions: Number(spend.impressions) || 0,
          clicks: Number(spend.clicks) || 0,
          conversions: Number(spend.conversions) || 0
        }));
        console.log("[ROI] Daily Facebook spends mapped:", mapped);
        return mapped;
      } catch (error) {
        console.error("[Facebook] Error fetching daily spends:", error);
        return [];
      }
    }),
    pixelRealTime: publicProcedure.query(async () => {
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
          lastUpdated: (/* @__PURE__ */ new Date()).toISOString()
        };
      }
    }),
    pixelDailySpends: publicProcedure.input(
      z2.object({
        startDate: z2.number(),
        endDate: z2.number()
      })
    ).query(async ({ input }) => {
      try {
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);
        console.log("[Pixel] Fetching daily spends from", startDate, "to", endDate);
        const dailySpendMap = await getPixelDailySpend(startDate, endDate);
        const mapped = Array.from(dailySpendMap.entries()).map(([date, spend]) => ({
          date,
          spend: Math.round(spend * 100) / 100
        }));
        console.log("[Pixel] Daily spends mapped:", mapped);
        return mapped;
      } catch (error) {
        console.error("[Pixel] Error fetching daily spends:", error);
        return [];
      }
    })
  }),
  sales: router({
    deleteAll: protectedProcedure.mutation(async () => {
      try {
        const db = await getDb();
        if (!db) throw new Error("Database connection failed");
        await db.execute(`DELETE FROM sales`);
        console.log("\u2705 Todas as vendas foram deletadas!");
        return { success: true, message: "Todas as vendas foram deletadas!" };
      } catch (error) {
        console.error("[Sales] Error deleting sales:", error);
        return { success: false, message: "Erro ao deletar vendas" };
      }
    }),
    dailySales: publicProcedure.input(
      z2.object({
        startDate: z2.number(),
        endDate: z2.number()
      })
    ).query(async ({ input }) => {
      try {
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);
        const dailySales = await getDailySales(startDate, endDate);
        const mapped = dailySales.map((sale) => ({
          date: sale.date,
          totalSales: sale.totalSales,
          totalCost: sale.totalCost,
          totalProfit: sale.totalProfit,
          quantity: sale.quantity
        }));
        return mapped;
      } catch (error) {
        console.error("[Sales] Error fetching daily sales:", error);
        return [];
      }
    }),
    summary: publicProcedure.input(
      z2.object({
        startDate: z2.number(),
        endDate: z2.number()
      })
    ).query(async ({ input }) => {
      try {
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);
        const salesMetrics = await getTotalSalesByPeriod(startDate, endDate);
        return salesMetrics || {
          totalSales: 0,
          totalCost: 0,
          totalProfit: 0,
          quantity: 0
        };
      } catch (error) {
        console.error("[Sales] Error fetching sales summary:", error);
        return {
          totalSales: 0,
          totalCost: 0,
          totalProfit: 0,
          quantity: 0
        };
      }
    })
  })
});

// server/_core/context.ts
async function createContext(opts) {
  let user = null;
  try {
    user = await sdk.authenticateRequest(opts.req);
  } catch (error) {
    user = null;
  }
  return {
    req: opts.req,
    res: opts.res,
    user
  };
}

// server/_core/vite.ts
import express from "express";
import fs2 from "fs";
import { nanoid } from "nanoid";
import path2 from "path";
import { createServer as createViteServer } from "vite";

// vite.config.ts
import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import { vitePluginManusRuntime } from "vite-plugin-manus-runtime";
var PROJECT_ROOT = import.meta.dirname;
var LOG_DIR = path.join(PROJECT_ROOT, ".manus-logs");
var MAX_LOG_SIZE_BYTES = 1 * 1024 * 1024;
var TRIM_TARGET_BYTES = Math.floor(MAX_LOG_SIZE_BYTES * 0.6);
function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}
function trimLogFile(logPath, maxSize) {
  try {
    if (!fs.existsSync(logPath) || fs.statSync(logPath).size <= maxSize) {
      return;
    }
    const lines = fs.readFileSync(logPath, "utf-8").split("\n");
    const keptLines = [];
    let keptBytes = 0;
    const targetSize = TRIM_TARGET_BYTES;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineBytes = Buffer.byteLength(`${lines[i]}
`, "utf-8");
      if (keptBytes + lineBytes > targetSize) break;
      keptLines.unshift(lines[i]);
      keptBytes += lineBytes;
    }
    fs.writeFileSync(logPath, keptLines.join("\n"), "utf-8");
  } catch {
  }
}
function writeToLogFile(source, entries) {
  if (entries.length === 0) return;
  ensureLogDir();
  const logPath = path.join(LOG_DIR, `${source}.log`);
  const lines = entries.map((entry) => {
    const ts = (/* @__PURE__ */ new Date()).toISOString();
    return `[${ts}] ${JSON.stringify(entry)}`;
  });
  fs.appendFileSync(logPath, `${lines.join("\n")}
`, "utf-8");
  trimLogFile(logPath, MAX_LOG_SIZE_BYTES);
}
function vitePluginManusDebugCollector() {
  return {
    name: "manus-debug-collector",
    transformIndexHtml(html) {
      if (process.env.NODE_ENV === "production") {
        return html;
      }
      return {
        html,
        tags: [
          {
            tag: "script",
            attrs: {
              src: "/__manus__/debug-collector.js",
              defer: true
            },
            injectTo: "head"
          }
        ]
      };
    },
    configureServer(server) {
      server.middlewares.use("/__manus__/logs", (req, res, next) => {
        if (req.method !== "POST") {
          return next();
        }
        const handlePayload = (payload) => {
          if (payload.consoleLogs?.length > 0) {
            writeToLogFile("browserConsole", payload.consoleLogs);
          }
          if (payload.networkRequests?.length > 0) {
            writeToLogFile("networkRequests", payload.networkRequests);
          }
          if (payload.sessionEvents?.length > 0) {
            writeToLogFile("sessionReplay", payload.sessionEvents);
          }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true }));
        };
        const reqBody = req.body;
        if (reqBody && typeof reqBody === "object") {
          try {
            handlePayload(reqBody);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
          return;
        }
        let body = "";
        req.on("data", (chunk) => {
          body += chunk.toString();
        });
        req.on("end", () => {
          try {
            const payload = JSON.parse(body);
            handlePayload(payload);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
        });
      });
    }
  };
}
var plugins = [react(), tailwindcss(), jsxLocPlugin(), vitePluginManusRuntime(), vitePluginManusDebugCollector()];
var vite_config_default = defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets")
    }
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true
  },
  server: {
    host: true,
    allowedHosts: [
      ".manuspre.computer",
      ".manus.computer",
      ".manus-asia.computer",
      ".manuscomputer.ai",
      ".manusvm.computer",
      "localhost",
      "127.0.0.1"
    ],
    fs: {
      strict: true,
      deny: ["**/.*"]
    }
  }
});

// server/_core/vite.ts
async function setupVite(app, server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true
  };
  const vite = await createViteServer({
    ...vite_config_default,
    configFile: false,
    server: serverOptions,
    appType: "custom"
  });
  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;
    try {
      const clientTemplate = path2.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );
      let template = await fs2.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e);
      next(e);
    }
  });
}
function serveStatic(app) {
  const distPath = process.env.NODE_ENV === "development" ? path2.resolve(import.meta.dirname, "../..", "dist", "public") : path2.resolve(import.meta.dirname, "public");
  if (!fs2.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }
  app.use(express.static(distPath));
  app.use("*", (_req, res) => {
    res.sendFile(path2.resolve(distPath, "index.html"));
  });
}

// server/_core/scheduler.ts
var blingInterval = null;
var facebookInterval = null;
async function syncBlingForCurrentUser() {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[Scheduler] Database connection failed");
      return;
    }
    const allUsers = await db.select().from(users);
    for (const user of allUsers) {
      try {
        console.log(`[Scheduler] Sincronizando Bling para usu\xE1rio ${user.id}`);
        await syncSalesFromBling(user.id);
      } catch (error) {
        console.error(`[Scheduler] Erro ao sincronizar Bling para usu\xE1rio ${user.id}:`, error);
      }
    }
  } catch (error) {
    console.error("[Scheduler] Erro ao sincronizar Bling:", error);
  }
}
async function syncFacebookForCurrentUser() {
  try {
    const db = await getDb();
    if (!db) {
      console.error("[Scheduler] Database connection failed");
      return;
    }
    const allUsers = await db.select().from(users);
    for (const user of allUsers) {
      try {
        console.log(`[Scheduler] Sincronizando Facebook Ads para usu\xE1rio ${user.id}`);
        const accounts = await getFacebookAdAccounts();
        if (accounts.length === 0) {
          console.log("[Scheduler] Nenhuma conta de an\xFAncios encontrada");
          continue;
        }
        const endDate = /* @__PURE__ */ new Date();
        const startDate = new Date(endDate.getTime() - 90 * 24 * 60 * 60 * 1e3);
        for (const account of accounts) {
          try {
            console.log(`[Scheduler] Sincronizando gastos para conta ${account.id}`);
            await getDailySpend(account.id, startDate, endDate);
          } catch (error) {
            console.error(`[Scheduler] Erro ao sincronizar gastos para conta ${account.id}:`, error);
          }
        }
      } catch (error) {
        console.error(`[Scheduler] Erro ao sincronizar Facebook para usu\xE1rio ${user.id}:`, error);
      }
    }
  } catch (error) {
    console.error("[Scheduler] Erro ao sincronizar Facebook:", error);
  }
}
function startScheduler() {
  console.log("[Scheduler] Iniciando agendador de sincroniza\xE7\xF5es autom\xE1ticas");
  blingInterval = setInterval(async () => {
    try {
      console.log("[Scheduler] Iniciando sincroniza\xE7\xE3o do Bling...");
      await syncBlingForCurrentUser();
      console.log("[Scheduler] Bling sincronizado com sucesso");
    } catch (error) {
      console.error("[Scheduler] Erro ao sincronizar Bling:", error);
    }
  }, 30 * 60 * 1e3);
  facebookInterval = setInterval(async () => {
    try {
      console.log("[Scheduler] Iniciando sincroniza\xE7\xE3o do Facebook Ads...");
      await syncFacebookForCurrentUser();
      console.log("[Scheduler] Facebook Ads sincronizado com sucesso");
    } catch (error) {
      console.error("[Scheduler] Erro ao sincronizar Facebook Ads:", error);
    }
  }, 5 * 60 * 1e3);
  console.log("[Scheduler] Executando sincroniza\xE7\xE3o inicial...");
  syncBlingForCurrentUser().catch(
    (error) => console.error("[Scheduler] Erro na sincroniza\xE7\xE3o inicial do Bling:", error)
  );
  syncFacebookForCurrentUser().catch(
    (error) => console.error("[Scheduler] Erro na sincroniza\xE7\xE3o inicial do Facebook:", error)
  );
}
function stopScheduler() {
  console.log("[Scheduler] Parando agendador de sincroniza\xE7\xF5es autom\xE1ticas");
  if (blingInterval) {
    clearInterval(blingInterval);
    blingInterval = null;
  }
  if (facebookInterval) {
    clearInterval(facebookInterval);
    facebookInterval = null;
  }
}

// server/_core/index.ts
function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}
async function findAvailablePort(startPort = 3e3) {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}
async function startServer() {
  const app = express2();
  const server = createServer(app);
  app.use(express2.json({ limit: "50mb" }));
  app.use(express2.urlencoded({ limit: "50mb", extended: true }));
  registerOAuthRoutes(app);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext
    })
  );
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);
  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }
  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    startScheduler();
  });
  process.on("SIGTERM", () => {
    console.log("[Server] Recebido SIGTERM, parando agendador...");
    stopScheduler();
    process.exit(0);
  });
  process.on("SIGINT", () => {
    console.log("[Server] Recebido SIGINT, parando agendador...");
    stopScheduler();
    process.exit(0);
  });
}
startServer().catch((error) => {
  console.error("[Server] Erro ao iniciar servidor:", error);
  process.exit(1);
});
