import { withinRuntimeScope } from "./runtime-scope";
import { query } from "./db";
import { requiresMerchantFulfillmentEvidence } from "./merchant-fulfillment";
export function getCatalog() {
  return withinRuntimeScope({ operation: "catalog", account: null, role: null }, readCatalog);
}
async function readCatalog() {
  const products = (
    await query(
      "SELECT id,sku,en,bn,description_en,description_bn,category,price,stock-reserved AS stock,threshold,status,weights,package_value,package_unit,shipping_weight_grams,image,featured,gallery,min_quantity,max_quantity,quantity_step,delivery_rules FROM products WHERE status NOT IN ('draft','discontinued') ORDER BY created_at,id",
    )
  ).rows;
  const settings = (await query("SELECT * FROM settings WHERE key IN ('shipping','content')")).rows;
  return {
    products,
    requireMerchantFulfillmentEvidence: requiresMerchantFulfillmentEvidence(),
    reviews:(await query("SELECT product_id,rating,message FROM reviews WHERE moderation='approved' ORDER BY created_at DESC LIMIT 24")).rows,
    categories: (await query("SELECT * FROM categories ORDER BY id")).rows,
    ...Object.fromEntries(settings.map((s: any) => [s.key, s.value])),
  };
}
