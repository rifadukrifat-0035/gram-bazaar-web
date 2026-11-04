"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Minus, Plus, Package, ShoppingBag, ShieldCheck, Truck } from "lucide-react";
import { money } from "./client";
import type { Product as ProductData, Href, Translator } from "./storefront-types";

interface ProductProps {
  p?: ProductData;
  add: (product: ProductData, weight: number, quantity?: number) => void;
  t: Translator;
  lang: "bn" | "en";
  href: Href;
}

export default function Product({ p, add, t, lang, href }: ProductProps) {
  const router=useRouter();
  const [weight, setWeight] = useState(0),
    [q, setQ] = useState(1),
    [zoom, setZoom] = useState(false);
  if (!p)
    return (
      <div className="empty">{t("পণ্য পাওয়া যায়নি", "Product not found")}</div>
    );
  const w = weight || p.weights[0];
  return (
    <section className="section product-detail">
      <div>
        <button
          className="zoom-image"
          onClick={() => setZoom(!zoom)}
          aria-label="Zoom product image"
        >
          <img
            style={{ transform: zoom ? "scale(1.35)" : "" }}
            src={p.image}
            alt={p[lang]}
          />
        </button>
        <small>
          {t(
            "এটি নমুনা চিত্র, প্রকৃত পণ্যের ছবি নয়।",
            "Demo image. Actual merchandise may differ.",
          )}
        </small>
      </div>
      <div>
        <p className="eyebrow">GRAM BAZAAR / {p.category}</p>
        <h1>{p[lang]}</h1>
        <p className="lead">
          {p[lang === "bn" ? "description_bn" : "description_en"]}
        </p>
        <strong className="big-price">
          {money(p.price)} <small>/kg</small>
        </strong>
        <p>{t("প্যাকেটের ওজন", "Package weight")}</p>
        <div className="pills">
          {p.weights.map((n: number) => (
            <button
              key={n}
              className={w === n ? "active" : ""}
              onClick={() => setWeight(n)}
            >
              {n / 1000} kg
            </button>
          ))}
        </div>
        <div className="purchase">
          <div className="quantity">
            <button
              aria-label="Decrease quantity"
              onClick={() => setQ(Math.max(1, q - 1))}
            >
              <Minus size={16} />
            </button>
            {q}
            <button
              aria-label="Increase quantity"
              onClick={() => setQ(Math.min(50, q + 1))}
            >
              <Plus size={16} />
            </button>
          </div>
          <strong>{money((p.price * w * q) / 1000)}</strong>
        </div>
        <button
          className="button full"
          disabled={p.status !== "active" || p.stock < w * q}
          onClick={() => add(p, w, q)}
        >
          {t("ব্যাগে যোগ করুন", "Add to bag")}
          <ShoppingBag size={18} />
        </button>
        <button className="button secondary full buy-now" disabled={p.status!=="active"||p.stock<w*q} onClick={()=>{add(p,w,q);router.push(href("checkout"));}}>{t("এখনই কিনুন","Buy now")}<ArrowRight size={17}/></button>
        <div className="product-facts">
          <span>
            <Truck size={18} />
            {t("হোম বা হাব ডেলিভারি", "Home delivery or hub pickup")}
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
        <Link className="underline-link" href={href("shipping")}>
          {t("ডেলিভারির বিস্তারিত", "Delivery details")}
          <ArrowRight size={16} />
        </Link>
      </div>
    </section>
  );
}
