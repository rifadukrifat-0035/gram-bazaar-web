// Metadata uses configured origins and public catalogue fields only. No request
// Host, query strings, account/order identifiers or business claims are inferred.
import { normalizeOrigin } from "./config";
type Row = {
  id: string;
  bn?: string;
  en?: string;
  description_bn?: string;
  description_en?: string;
};
type Catalog = { products?: Row[]; categories?: Row[] } | null;
const names: Record<string, [string, string]> = {
  "": ["মৌসুমি সংগ্রহ", "Seasonal collection"],
  shop: ["সব পণ্য", "Shop all"],
  about: ["আমাদের গল্প", "Our story"],
  contact: ["যোগাযোগ", "Contact"],
  faq: ["সাধারণ প্রশ্ন", "Frequently asked questions"],
  shipping: ["ডেলিভারি তথ্য", "Delivery information"],
  returns: ["ফেরত নীতি", "Returns"],
  privacy: ["গোপনীয়তা", "Privacy"],
  terms: ["শর্তাবলি", "Terms"],
  search: ["পণ্য খুঁজুন", "Search"],
  cart: ["কেনাকাটার ব্যাগ", "Shopping bag"],
  checkout: ["অর্ডার যাচাই", "Checkout"],
  account: ["আপনার অ্যাকাউন্ট", "Your account"],
  login: ["লগইন", "Sign in"],
  register: ["অ্যাকাউন্ট খুলুন", "Create account"],
  tracking: ["অর্ডারের তথ্য", "Order tracking"],
  wishlist: ["পছন্দের পণ্য", "Wishlist"],
};
const publicSections = new Set([
  "",
  "shop",
  "about",
  "contact",
  "faq",
  "shipping",
  "returns",
  "privacy",
  "terms",
]);
function approvedOrigin(site?: string) {
  const origin = site ? normalizeOrigin(site) : null;
  if (!origin || !origin.startsWith("https://")) return null;
  const host = new URL(origin).hostname;
  if (/(^localhost$|^127\.|(^|\.)example($|\.)|\.(invalid|test)$)/i.test(host))
    return null;
  return origin;
}
function description(value: string, lang: string) {
  const text = value.replace(/\s+/g, " ").trim();
  return Array.from(
    new Intl.Segmenter(lang, { granularity: "grapheme" }).segment(text),
  )
    .slice(0, 160)
    .map((s) => s.segment)
    .join("");
}
export function localizedMetadata(
  path: string[],
  catalog: Catalog = null,
  site?: string,
) {
  const lang = path[0] === "en" ? "en" : "bn",
    bn = lang === "bn",
    section = path.slice(1).join("/");
  let title =
    names[section]?.[bn ? 0 : 1] ?? (bn ? "গ্রাম বাজার" : "Gram Bazaar");
  let text = bn
    ? "গ্রাম বাজারের দ্বিভাষিক মৌসুমি সংগ্রহ। উন্নয়ন সংস্করণ।"
    : "Browse Gram Bazaar’s bilingual seasonal collection from trusted sources.";
  let isPublic = ["en", "bn"].includes(path[0]) && publicSections.has(section);
  if (path.length === 3 && ["products", "category"].includes(path[1])) {
    const row = (
      path[1] === "products" ? catalog?.products : catalog?.categories
    )?.find((r) => r.id === path[2]);
    if (row) {
      title = row[lang] || title;
      isPublic = true;
      if (path[1] === "products")
        text = (bn ? row.description_bn : row.description_en) || text;
    }
  }
  const origin = approvedOrigin(site),
    segments = path.slice(1).map(encodeURIComponent).join("/");
  const localized = (locale: string) =>
    origin + "/" + locale + (segments ? "/" + segments : "");
  return {
    title: title + " | Gram Bazaar — গ্রাম বাজার",
    description: description(text, lang),
    robots: { index: false, follow: false },
    ...(isPublic && origin
      ? {
          alternates: {
            canonical: localized(lang),
            languages: {
              bn: localized("bn"),
              en: localized("en"),
              "x-default": localized("en"),
            },
          },
          openGraph: {
            title,
            description: description(text, lang),
            locale: bn ? "bn_BD" : "en_BD",
            type: "website" as const,
            url: localized(lang),
          },
        }
      : {}),
  };
}
