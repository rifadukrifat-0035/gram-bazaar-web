import type { DeliveryRules } from "@/lib/shipping-rules";
import type { GalleryImage } from "@/lib/gallery";
import type { ComponentType } from "react";
import {
  Bell,
  BarChart3,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingBag,
} from "lucide-react";

export type StaffRole = "owner" | "admin" | "inventory" | "customer" | string;
export type AdminTab =
  | "Overview"
  | "Orders"
  | "Products"
  | "Inventory"
  | "Notifications"
  | "Customers"
  | "Reports"
  | "Analytics"
  | "Settings";

export interface AdminUser {
  id?: string;
  name: string;
  role: StaffRole;
}

export interface Customer {
  name: string;
  phone: string;
  address?: string;
  hub?: string;
  district?: string;
}

export interface OrderItem {
  en: string;
  weight: number;
  quantity: number;
  total: number;
}

export interface Shipment {
  courier?: string;
  reference?: string;
  cost?: number;
}

export interface Order {
  id: string;
  status: string;
  payment: string;
  total: number;
  subtotal: number;
  shipping: number;
  cost?: number;
  created_at: string;
  method: string;
  customer: Customer;
  items: OrderItem[];
  history: unknown[];
  shipment: Shipment;
  review_status?: string;
  review_revision?: number;
  review_history?: any[];
  dispatchEligible?: boolean;
  courierBooking?: any;
  courierBookings?: any[];
  bookingSafety?: any;
}

export interface Product {
  id: string;
  sku: string;
  en: string;
  bn: string;
  description_en: string;
  description_bn: string;
  category: string;
  price: number;
  cost?: number;
  stock: number;
  reserved: number;
  quarantined?: number;
  delivery_rules?: DeliveryRules;
  min_quantity?: number;
  max_quantity?: number;
  quantity_step?: number;
  threshold: number;
  status: string;
  weights: number[];
  package_value?: number | null;
  package_unit?: "kg" | "g" | "l" | "ml" | "piece";
  shipping_weight_grams?: number | null;
  image: string;
  gallery?: GalleryImage[];
  featured: boolean;
  created_at?: string;
}

export type EditingProduct = Omit<Product, "reserved"> & {
  reserved?: number;
};

export interface Catalog {
  categories: Array<{ id: string; en: string; bn: string }>;
  shipping: Record<string, ShippingSettings> & { hubs: string[] };
  content: Record<string, string>;
}

export interface ShippingSettings {
  enabled: boolean;
  base: number;
  outsideBase?: number;
  extra: number;
}

export interface Overview {
  orders: Order[];
  report?: any;
  traffic?: {
    today?: number;
    week?: number;
    month?: number;
    todayViews?: number;
    completed?: number;
    conversion?: number;
    sources?: Array<[string, number]>;
  };
  events: Array<{
    day: string;
    views: number;
    sessions: number;
    carts: number;
    checkouts: number;
  }>;
  top: Array<{ path: string; views: number }>;
  audit: Array<{ action: string; detail: unknown; created_at: string }>;
}

export interface CustomerNote {
  phone: string;
  note: string;
}

export interface Review {
  id: string;
  product_id: string;
  rating: number;
  moderation: string;
  message: string;
}

export const tabIcons: Record<AdminTab, ComponentType<{ size?: number }>> = {
  Overview: LayoutDashboard,
  Orders: ShoppingBag,
  Products: Package,
  Inventory: Package,
  Notifications: Bell,
  Customers: ShoppingBag,
  Analytics: BarChart3,
  Reports: BarChart3,
  Settings,
};

export function tabsForRole(role: StaffRole): AdminTab[] {
  if (role === "owner" || role === "admin")
    return [
      "Overview",
      "Orders",
      "Products",
      "Inventory",
      "Notifications",
      "Customers",
      "Reports",
      "Analytics",
      "Settings",
    ];
  return role === "inventory"
    ? ["Products", "Inventory", "Notifications"]
    : ["Orders", "Products", "Notifications"];
}

export function filterOrders(
  orders: Order[],
  status: string,
  search: string,
): Order[] {
  const query = search.toLowerCase();
  return orders.filter(
    (order) =>
      (status === "all" || order.status === status) &&
      `${order.id} ${order.customer.name} ${order.customer.phone}`
        .toLowerCase()
        .includes(query),
  );
}

export function sumOrders(orders: Order[], key: keyof Order): number {
  return orders.reduce((sum, order) => sum + Number(order[key] || 0), 0);
}

export function createProductDraft(category = "jaggery"): EditingProduct {
  return {
    id: "",
    sku: "",
    en: "",
    bn: "",
    description_en: "",
    description_bn: "",
    category,
    price: 0,
    cost: 0,
    stock: 0,
    reserved: 0,
    threshold: 5000,
    status: "draft",
    weights: [500, 1000],
    image: "/jaggery.svg",
    featured: false,
  };
}

export function csvForOrders(orders: Order[]): string {
  const rows = [
    ["Order", "Customer", "Phone", "Status", "Payment", "Total BDT", "Created"],
    ...orders.map((order) => [
      order.id,
      order.customer.name,
      order.customer.phone,
      order.status,
      order.payment,
      String(order.total / 100),
      order.created_at,
    ]),
  ];
  return rows
    .map((row) =>
      row
        .map(
          (value) =>
            `"${String(value)
              .replace(/^[\s\u0000-\u001f]*[=+@-]/, "'$&")
              .replace(/"/g, '""')}"`,
        )
        .join(","),
    )
    .join("\n");
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong";
}

export function productField(
  product: EditingProduct,
  field: string,
): EditingProduct[keyof EditingProduct] {
  return product[field as keyof EditingProduct];
}
