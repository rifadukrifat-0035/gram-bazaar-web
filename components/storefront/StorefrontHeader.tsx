"use client";

import Link from "next/link";
import { Leaf, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import type { Language, Translator } from "../types/storefront";

interface StorefrontHeaderProps {
  bn: boolean;
  lang: Language;
  slug: string;
  count: number;
  nav: boolean;
  setNav: (open: boolean) => void;
  setDrawer: (open: boolean) => void;
  t: Translator;
  href: (slug?: string) => string;
  announcement?: string;
}

export default function StorefrontHeader({
  bn,
  lang,
  slug,
  count,
  nav,
  setNav,
  setDrawer,
  t,
  href,
  announcement,
}: StorefrontHeaderProps) {
  return (
    <>
      <div className="announcement">
        <span>{announcement || "GRAM BAZAAR — RAJSHAHI"}</span>
        <span className="desktop">
          {t("ঋতুর সাথে, মাটির কাছে", "Seasonal by nature. Bengali at heart.")}
        </span>
      </div>
      <header>
        <Link className="brand" href={href()}>
          <span className="brand-icon">
            <Leaf size={27} />
          </span>
          <span>
            gram bazaar<small>গ্রাম বাজার · RAJSHAHI</small>
          </span>
        </Link>
        <nav className={nav ? "open" : ""}>
          <Link href={href()}>{t("হোম", "Home")}</Link>
          <Link href={href("shop")}>{t("সব পণ্য", "Shop all")}</Link>
          <Link href={href("category/jaggery")}>
            {t("খেজুরের গুড়", "Date palm jaggery")}
          </Link>
          <Link href={href("category/mango")}>
            {t("মৌসুমি আম", "Seasonal mangoes")}
          </Link>
          <Link href={href("about")}>{t("আমাদের গল্প", "Our story")}</Link>
        </nav>
        <div className="nav-actions">
          <Link
            className="language"
            href={"/" + (bn ? "en" : "bn") + (slug ? "/" + slug : "")}
          >
            {bn ? "EN" : "বাংলা"}
          </Link>
          <Link aria-label="Search" href={href("search")}>
            <Search size={19} />
          </Link>
          <Link className="desktop" aria-label="Account" href={href("account")}>
            <User size={19} />
          </Link>
          <button
            aria-label="Open shopping bag"
            className="bag-button"
            onClick={() => setDrawer(true)}
          >
            <ShoppingBag size={19} />
            <span>{count}</span>
          </button>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => setNav(!nav)}
          >
            {nav ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <div className="demo-strip">
        {t(
          "উন্নয়ন সংস্করণ · নমুনা দাম, স্টক ও চিত্র · শুধুমাত্র পরীক্ষামূলক অর্ডার",
          "DEVELOPMENT PREVIEW · Demo prices, stock & illustrations · Test orders only",
        )}
      </div>
    </>
  );
}
