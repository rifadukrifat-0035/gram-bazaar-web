export type {
  CartItem,
  CartLine,
  CheckoutData,
  Href,
  Language,
  Product,
  SavedAddress,
  Translator,
  User,
} from "./types/storefront";
import type { Product } from "./types/storefront";

export function isProductPurchaseEligible(
  product: Pick<Product, "status" | "stock" | "weights"> & {min_quantity?:number},
  weight?: number,
) {
  return (
    product.status === "active" &&
    (weight === undefined
      ? product.weights.some((packageWeight) => product.stock >= packageWeight * (product.min_quantity ?? 1))
      : product.stock >= weight)
  );
}
