export type Language = "bn" | "en";
export type Translator = (bengali: string, english: string) => string;
export type Href = (slug?: string) => string;

export interface Product {
  id: string;
  en: string;
  bn: string;
  image: string;
  category: string;
  status: string;
  stock: number;
  price: number;
  weights: number[];
  featured?: boolean;
  description_en?: string;
  description_bn?: string;
}

export function isProductPurchaseEligible(
  product: Pick<Product, "status" | "stock" | "weights">,
  weight?: number,
) {
  return (
    product.status === "active" &&
    (weight === undefined
      ? product.weights.some((packageWeight) => product.stock >= packageWeight)
      : product.stock >= weight)
  );
}

export interface CartItem {
  id: string;
  weight: number;
  quantity: number;
}

export interface CartLine extends CartItem {
  p?: Product;
}

export interface CheckoutData {
  shipping: Record<string, { enabled: boolean; [key: string]: unknown }> & {
    hubs: string[];
  };
}

export type SavedAddress = string;

export interface User {
  id?: string;
  name?: string;
  addresses?: string[];
  [key: string]: unknown;
}
