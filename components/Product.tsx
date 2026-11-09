"use client";

import { purchaseRules, nextQuantity } from "@/lib/purchase-rules";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Minus,
  Plus,
  Package,
  ShoppingBag,
  ShieldCheck,
  Truck,
} from "lucide-react";
import ProductGallery from "./ProductGallery";
import ProductIllustrationPreview from "./presentation/ProductIllustrationPreview";
import { isProductPurchaseEligible } from "./storefront-types";
import { money } from "./client";
import type {
  Product as ProductData,
  Href,
  Translator,
} from "./storefront-types";

interface ProductProps {
  related?: ProductData[];
  p?: ProductData;
  add: (
    product: ProductData,
    weight: number,
    quantity?: number,
    source?: HTMLElement,
  ) => void | boolean;
  t: Translator;
  lang: "bn" | "en";
  href: Href;
  categories?: Array<{ id: string; en: string; bn: string }>;
}

export default function Product({
  p,
  add,
  t,
  lang,
  href,
  related = [],
  categories = [],
}: ProductProps) {
  const router = useRouter();
  const [weight, setWeight] = useState(0),
    [quantity, setQ] = useState(0);
  useEffect(() => {
    setWeight(0);
    setQ(0);
  }, [p?.id]);
  if (!p)
    return (
      <div className="empty">{t("পণ্য পাওয়া যায়নি", "Product not found")}</div>
    );
  const w = weight || p.weights[0];
  const rules = purchaseRules(p),
    q = quantity || rules.min_quantity;
  return (
    <section className="section product-detail">
      <ProductGallery
        key={p.id}
        primary={p.image}
        gallery={p.gallery}
        name={p[lang]}
        lang={lang}
      />
      <div className="product-editorial-copy">
        <nav
          className="product-breadcrumb"
          aria-label={t("পথ নির্দেশনা", "Breadcrumb")}
        >
          <Link href={href("shop")}>{t("সংগ্রহ", "The pantry")}</Link>
          <span>/</span>
          <span>{p[lang]}</span>
        </nav>
        <p className="eyebrow">
          GRAM BAZAAR / {categories.find((category) => category.id === p.category)?.[lang] ?? p.category}
        </p>
        <h1>{p[lang]}</h1>
        <p className="lead">
          {p[lang === "bn" ? "description_bn" : "description_en"]}
        </p>
        <p className="product-availability">
          {isProductPurchaseEligible(p, w * q)
            ? t("এখন অর্ডার করতে পারবেন", "Available to order")
            : t(
                "এই প্যাকেটটি এখন পাওয়া যাচ্ছে না",
                "This package is currently unavailable",
              )}
        </p>
        <strong className="big-price">
          {money(p.price)} <small>/{t("কেজি", "kg")}</small>
        </strong>
        <p id="product-purchase">{t("প্যাকেটের ওজন", "Package weight")}</p>
        <div className="pills">
          {p.weights.map((n: number) => (
            <button
              key={n}
              className={w === n ? "active" : ""}
              aria-pressed={w === n}
              onClick={() => setWeight(n)}
            >
              {n / 1000} kg
            </button>
          ))}
        </div>
        <p className="subtle">
          {t(
            `প্রতি ওজনে ${rules.min_quantity}–${rules.max_quantity}টি প্যাকেট, ধাপ ${rules.quantity_step}।`,
            `${rules.min_quantity}–${rules.max_quantity} packages per weight, step ${rules.quantity_step}.`,
          )}
        </p>
        <div className="purchase">
          <div className="quantity">
            <button
              aria-label={t("পরিমাণ কমান", "Decrease quantity")}
              onClick={() => setQ(nextQuantity(p, q, -1))}
            >
              <Minus size={16} />
            </button>
            {q}
            <button
              aria-label={t("পরিমাণ বাড়ান", "Increase quantity")}
              onClick={() => setQ(nextQuantity(p, q, 1))}
            >
              <Plus size={16} />
            </button>
          </div>
          <strong>{money((p.price * w * q) / 1000)}</strong>
        </div>
        <button
          className="button full"
          disabled={p.status !== "active" || p.stock < w * q}
          onClick={(event) => add(p, w, q, event.currentTarget)}
        >
          {t("ব্যাগে যোগ করুন", "Add to bag")}
          <ShoppingBag size={18} />
        </button>
        <button
          className="button secondary full buy-now"
          disabled={p.status !== "active" || p.stock < w * q}
          onClick={(event) => {
            if (add(p, w, q, event.currentTarget) !== false)
              router.push(href("checkout"));
          }}
        >
          {t("এখনই কিনুন", "Buy now")}
          <ArrowRight size={17} />
        </button>
        <ProductIllustrationPreview category={p.category} lang={lang} />
                <div className="product-facts">
          <span>
            <Truck size={18} />
            {p.delivery_rules?.methods
              ?.map((method) =>
                method === "home"
                  ? t("হোম ডেলিভারি", "Home delivery")
                  : t("হাব থেকে সংগ্রহ", "Hub pickup"),
              )
              .join(" / ") ||
              t("হোম বা হাব ডেলিভারি", "Home delivery or hub pickup")}
          </span>
          <span>
            <ShieldCheck size={18} />
            {t("ক্যাশ অন ডেলিভারি", "Cash on delivery")}
          </span>
          <span>
            <Package size={18} />
            {t("স্টক যাচাই করে অর্ডার নিশ্চিত", "Stock validated at checkout")}
          </span>
        </div>
        {p.delivery_rules?.[
          lang === "bn" ? "packaging_bn" : "packaging_en"
        ] && (
          <p className="subtle">
            {p.delivery_rules[lang === "bn" ? "packaging_bn" : "packaging_en"]}
          </p>
        )}
        {p.delivery_rules?.maxGrams && (
          <p className="subtle">
            {t(
              "এই পণ্যের ডেলিভারি ওজনসীমা",
              "Delivery weight limit for this product",
            )}
            : {p.delivery_rules.maxGrams / 1000} {t("কেজি", "kg")}
          </p>
        )}
        <details className="product-notes">
          <summary>{t("অর্ডারের আগে জেনে নিন", "Before you order")}</summary>
          <p>
            {t(
              "দাম ও স্টক অর্ডার করার সময় আবার যাচাই করা হয়। ডেলিভারি ও ফেরতের শর্ত আলাদা পাতায় দেখুন।",
              "Price and stock are checked again at checkout. Review delivery and returns information before ordering.",
            )}
          </p>
          <Link href={href("returns")}>{t("ফেরত নীতি", "Returns policy")}</Link>
        </details>
        <Link className="underline-link" href={href("shipping")}>
          {t("ডেলিভারির বিস্তারিত", "Delivery details")}
          <ArrowRight size={16} />
        </Link>
        {related.length > 0 && (
          <aside className="related-products">
            <h2>{t("একই সংগ্রহ থেকে", "From the same collection")}</h2>
            {related.map((item) => (
              <Link key={item.id} href={href("products/" + item.id)}>
                <span>{item[lang]}</span>
                <small>
                  {money(item.price)} / {t("কেজি", "kg")}
                </small>
                <ArrowRight size={16} />
              </Link>
            ))}
          </aside>
        )}
      </div>
    </section>
  );
}
