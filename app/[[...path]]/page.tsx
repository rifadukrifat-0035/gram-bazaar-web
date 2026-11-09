import { cache } from "react";
import { localizedMetadata } from "@/lib/seo";
import Storefront from "@/components/Storefront";
import { getCatalog } from "@/lib/catalog";
import { ensureRuntimeConfig } from "@/lib/config";
import { notFound, redirect } from "next/navigation";
export const dynamic = "force-dynamic";
const requestCatalog = cache(getCatalog);
export async function generateMetadata({ params }: any) {
  const {path=[]}=await params;
  const detail=path.length===3 && ["products","category"].includes(path[1]);
  const catalog=detail?await requestCatalog().catch(()=>null):null;
  return localizedMetadata(path,catalog,process.env.SITE_URL);
}
export default async function Page({ params }: any) {
  ensureRuntimeConfig();
  const { path = [] } = await params;
  if (!path.length) redirect("/en");
  if (path[0] === "admin") {
    if (path.length !== 1) notFound();
    return <Storefront />;
  }
  if (!["bn", "en"].includes(path[0])) notFound();
  const route = path.slice(1).join("/");
  const fixed = [
    "",
    "shop",
    "search",
    "wishlist",
    "cart",
    "checkout",
    "tracking",
    "account",
    "login",
    "register",
    "about",
    "contact",
    "faq",
    "shipping",
    "returns",
    "privacy",
    "terms",
  ];
  // Detail routes have exactly one resource ID. Reject trailing segments
  // rather than rendering unintended duplicate product/category URLs.
  const productDetail = path.length === 3 && path[1] === "products" && !!path[2];
  const categoryDetail = path.length === 3 && path[1] === "category" && !!path[2];
  if (!fixed.includes(route) && !productDetail && !categoryDetail)
    notFound();
  let initial: any = null;
  try {
    initial = await requestCatalog();
  } catch {
    /* Show a safe setup message, not database internals. */
  }
  if (!initial)
    return (
      <Storefront initialError="Catalogue temporarily unavailable. Please try again later." />
    );
  if (
    productDetail &&
    !initial.products.find((p: any) => p.id === path[2])
  )
    notFound();
  if (
    categoryDetail &&
    !initial.categories.find((category: any) => category.id === path[2])
  )
    notFound();
  return <Storefront initial={initial} />;
}
