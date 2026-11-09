"use client";

import { availability, availabilityLabel, purchaseRules } from "@/lib/purchase-rules";
import { productImageLabel } from "@/lib/product-image";

import EditorialImage from "../presentation/EditorialImage";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import { isProductPurchaseEligible } from "../storefront-types";
import { money } from "@/lib/format";
import type { Href, Language, Product, Translator } from "../types/storefront";

interface ProductCardProps {
  p: Product;
  lang: Language;
  href: Href;
  t: Translator;
  categories: Array<{ id: string; en: string; bn: string }>;
  wished: boolean;
  onWish: (id: string) => void;
  onAdd: (product: Product, weight: number, quantity?: number, source?: HTMLElement) => void | boolean;
}

export default function ProductCard({
  p,
  lang,
  href,
  t,
  categories,
  wished,
  onWish,
  onAdd,
}: ProductCardProps) {
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 1600);
    return () => clearTimeout(timer);
  }, [added]);
  const [weight, setWeight] = useState(p.weights[0]);
  const live = isProductPurchaseEligible(p, weight * purchaseRules(p).min_quantity);
  return (
    <article className="product premium-product-card">
      <div className="product-visual">
        <Link href={href("products/" + p.id)}>
          <EditorialImage
            key={p.image}
            src={p.image}
            alt={p[lang]}
            lang={lang}
          />
        </Link>
        <span className={"badge " + (!live ? "muted" : "")}>
          {availabilityLabel(availability(p),lang)}
        </span>
        <button
          className={"heart " + (wished ? "selected" : "")}
          aria-label={t("পছন্দের তালিকা", "Wishlist")}
          aria-pressed={wished}
          onClick={() => onWish(p.id)}
        >
          <Heart size={17} fill={wished ? "currentColor" : "none"} />
        </button>
        <small>{productImageLabel(p.image, lang)}</small>
      </div>
      <div className="product-body">
        <p className="eyebrow">
          {categories.find((c) => c.id === p.category)?.[lang]}
        </p>
        <Link href={href("products/" + p.id)}>
          <h3>{p[lang]}</h3>
        </Link>
        <Link className="product-explore" href={href("products/" + p.id)}>
          {t("পণ্যটি দেখুন", "Explore product")}
        </Link>
        <p className="product-description">
          {p[lang === "bn" ? "description_bn" : "description_en"]}
        </p>
        <div className="price-row">
          <strong>
            {money(p.price)} <small>/ {t("কেজি", "kg")}</small>
          </strong>
          <select
            aria-label={t("প্যাকেটের ওজন", "Package weight")}
            value={weight}
            onChange={(e) => setWeight(+e.target.value)}
          >
            {p.weights.map((w) => (
              <option key={w} value={w}>
                {w / 1000} kg
              </option>
            ))}
          </select>
        </div>
        <button
          className="add"
          disabled={!live}
          onClick={(event) => {
            if (onAdd(p, weight, undefined, event.currentTarget) !== false)
              setAdded(true);
          }}
        >
          {live
            ? added
              ? t("ব্যাগে যোগ হয়েছে", "Added to bag")
              : t("ব্যাগে যোগ করুন", "Add to bag")
            : t("এখন পাওয়া যাচ্ছে না", "Currently unavailable")}
          <Plus size={17} />
        </button>
      </div>
    </article>
  );
}
