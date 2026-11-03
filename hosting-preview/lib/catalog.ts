import { query, ensureDemo } from "./db";
export async function getCatalog() {
  await ensureDemo();
  const products = (
    await query(
      "SELECT id,sku,en,bn,description_en,description_bn,category,price,stock-reserved AS stock,threshold,status,weights,image,featured FROM products WHERE status NOT IN ('draft','discontinued') ORDER BY created_at,id",
    )
  ).rows;
  const settings = (await query("SELECT * FROM settings")).rows;
  return {
    products,
    categories: (await query("SELECT * FROM categories ORDER BY id")).rows,
    ...Object.fromEntries(settings.map((s: any) => [s.key, s.value])),
  };
}
