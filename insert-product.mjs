import { drizzle } from "drizzle-orm/mysql2";
import { products } from "./drizzle/schema.js";
import { eq } from "drizzle-orm";

const db = drizzle(process.env.DATABASE_URL);

async function insertVirtualProduct() {
  try {
    // Verificar se já existe
    const existing = await db.select().from(products).where(eq(products.blingId, "venda_total"));
    
    if (existing.length > 0) {
      console.log("✅ Produto virtual já existe");
      return;
    }

    // Inserir novo produto
    await db.insert(products).values({
      blingId: "venda_total",
      name: "Venda Total",
      description: "Produto virtual para sincronização de vendas totais",
      costPrice: 0,
      salePrice: 0,
      profitMargin: 0,
    });

    console.log("✅ Produto virtual inserido com sucesso!");
  } catch (error) {
    console.error("❌ Erro ao inserir produto:", error);
  }
}

insertVirtualProduct();
