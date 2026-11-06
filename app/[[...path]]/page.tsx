import Storefront from "@/components/Storefront";
import { getCatalog } from "@/lib/catalog";
import { ensureRuntimeConfig } from "@/lib/config";
import { notFound, redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: any) {
  const { path = [] } = await params;
  const bn = path[0] !== "en";
  const section = path.slice(1).join("/");
  const base = process.env.SITE_URL;
  return {
    title:
      (section ? section.replaceAll("/", " · ") + " | " : "") +
      "Gram Bazaar — গ্রাম বাজার",
    description: bn
      ? "রাজশাহী থেকে খেজুরের গুড় ও মৌসুমি ফসলের সংগ্রহ।"
      : "Date palm jaggery and seasonal harvests from Rajshahi.",
    robots: { index: false, follow: false },
    ...(base
      ? {
          alternates: {
            canonical: base + "/" + path.join("/"),
            languages: {
              bn: base + "/bn/" + section,
              en: base + "/en/" + section,
            },
          },
          openGraph: {
            title: "Gram Bazaar — গ্রাম বাজার",
            locale: bn ? "bn_BD" : "en_BD",
            type: "website",
          },
        }
      : {}),
  };
}
export default async function Page({ params }: any) {
  ensureRuntimeConfig();
  const { path = [] } = await params;
  if (!path.length) redirect("/bn");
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
  if (
    !fixed.includes(route) &&
    !route.startsWith("products/") &&
    !route.startsWith("category/")
  )
    notFound();
  let initial: any = null;
  try {
    initial = await getCatalog();
  } catch {
    /* Show a safe setup message, not database internals. */
  }
  if (!initial)
    return (
      <Storefront initialError="Catalogue unavailable. Initialize the database with npm run setup." />
    );
  if (
    route.startsWith("products/") &&
    !initial.products.find((p: any) => p.id === path[2])
  )
    notFound();
  if (
    route.startsWith("category/") &&
    !initial.categories.find((category: any) => category.id === path[2])
  )
    notFound();
  return <Storefront initial={initial} />;
}
