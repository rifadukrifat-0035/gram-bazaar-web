"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import { isProductPurchaseEligible } from "../storefront-types";
import { money } from "@/lib/format";
import type {
  Href,
  Language,
  Product,
  Translator,
} from "../types/storefront";

interface ProductCardProps {
  p: Product;
  lang: Language;
  href: Href;
  t: Translator;
  categories: Array<{ id: string; en: string; bn: string }>;
  wished: boolean;
  onWish: (id: string) => void;
  onAdd: (product: Product, weight: number) => void;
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
  const [weight, setWeight] = useState(p.weights[0]);
  const live = isProductPurchaseEligible(p, weight);
  return (
    <article className="product">
      <div className="product-visual">
        <Link href={href("products/" + p.id)}>
          <img src={p.image} alt={p[lang]} loading="lazy" />
        </Link>
        <span className={"badge " + (!live ? "muted" : "")}>
          {live
            ? t("এখন পাওয়া যাচ্ছে", "Available now")
            : t("মৌসুমের অপেক্ষায়", "Awaiting the season")}
        </span>
        <button
          className={"heart " + (wished ? "selected" : "")}
          aria-label="Wishlist"
          onClick={() => onWish(p.id)}
        >
          <Heart size={17} />
        </button>
        <small>
          {p.image.startsWith("/api/media/")
            ? t("পণ্যের ছবি", "Product image")
            : t("নমুনা চিত্র", "Demo image")}
        </small>
      </div>
      <div className="product-body">
        <p className="eyebrow">
          {categories.find((c) => c.id === p.category)?.[lang]}
        </p>
        <Link href={href("products/" + p.id)}>
          <h3>{p[lang]}</h3>
        </Link>
        <div className="price-row">
          <strong>
            {money(p.price)} <small>/ {t("কেজি", "kg")}</small>
          </strong>
          <select
            aria-label="Package weight"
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
          onClick={() => onAdd(p, weight)}
        >
          {live
            ? t("ব্যাগে যোগ করুন", "Add to bag")
            : t("এখন পাওয়া যাচ্ছে না", "Currently unavailable")}
          <Plus size={17} />
        </button>
      </div>
    </article>
  );
}
