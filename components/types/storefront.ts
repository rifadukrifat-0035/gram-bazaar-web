import type { DeliveryRules } from "@/lib/shipping-rules";
import type { GalleryImage } from "@/lib/gallery";
export type Language = "bn" | "en";
export type Translator = (bengali: string, english: string) => string;
export type Href = (slug?: string) => string;

export interface Product {
  id: string;
  en: string;
  bn: string;
  image: string;
  gallery?: GalleryImage[];
  category: string;
  status: string;
  stock: number;
  price: number;
  weights: number[];
  package_value?: number;
  package_unit?: "kg" | "g" | "l" | "ml" | "piece";
  shipping_weight_grams?: number | null;
  min_quantity?: number;
  max_quantity?: number;
  quantity_step?: number;
  threshold?: number;
  delivery_rules?: DeliveryRules;
  featured?: boolean;
  description_en?: string;
  description_bn?: string;
}

export interface CartItem {
  id: string;
  weight: number;
  quantity: number;
  seenPrice?: number;
}

export interface CartLine extends CartItem {
  p?: Product;
}

export interface CheckoutData {
  requireMerchantFulfillmentEvidence?: boolean;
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
