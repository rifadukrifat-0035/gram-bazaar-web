"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Product, Href, Language } from "../storefront-types";
export default function RecentlyViewed({
  products,
  currentId,
  show,
  lang,
  href,
}: {
  products: Product[];
  currentId?: string;
  show: boolean;
  lang: Language;
  href: Href;
}) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    try {
      const value = JSON.parse(
        localStorage.getItem("gram-recent-products") ?? "[]",
      );
      const stored = Array.isArray(value)
        ? value
            .filter(
              (id): id is string =>
                typeof id === "string" && /^[a-z0-9-]{1,80}$/.test(id),
            )
            .slice(0, 8)
        : [];
      const next = currentId
        ? [currentId, ...stored.filter((id) => id !== currentId)].slice(0, 8)
        : stored;
      setIds(next);
      if (currentId)
        localStorage.setItem("gram-recent-products", JSON.stringify(next));
    } catch {
      setIds([]);
    }
  }, [currentId]);
  const viewed = ids
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => !!p);
  if (!show || !viewed.length) return null;
  return (
    <section
      className="section recently-viewed"
      aria-label={
        lang === "bn" ? "সম্প্রতি দেখা পণ্য" : "Recently viewed products"
      }
    >
      <div className="section-title">
        <div>
          <p className="eyebrow">
            {lang === "bn" ? "এই ব্রাউজারে রাখা" : "SAVED ONLY IN THIS BROWSER"}
          </p>
          <h2>{lang === "bn" ? "আবার একটু দেখুন" : "A second look"}</h2>
        </div>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            try {
              localStorage.removeItem("gram-recent-products");
            } catch {}
            setIds([]);
          }}
        >
          {lang === "bn" ? "দেখার ইতিহাস মুছুন" : "Clear recently viewed"}
        </button>
      </div>
      <div className="collection-links">
        {viewed.map((p) => (
          <Link key={p.id} href={href("products/" + p.id)}>
            {p[lang]} →
          </Link>
        ))}
      </div>
    </section>
  );
}
