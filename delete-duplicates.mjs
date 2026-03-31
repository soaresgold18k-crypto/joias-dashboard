import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { sales } from "./drizzle/schema.ts";

const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

const db = drizzle(connection);

// Deletar todas as vendas
await db.execute(`DELETE FROM sales`);

console.log("✅ Todas as vendas foram deletadas!");
await connection.end();
process.exit(0);
