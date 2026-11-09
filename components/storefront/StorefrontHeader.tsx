"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { RefObject } from "react";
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
  categories?: { id: string; en: string; bn: string }[];
  bagRef?: RefObject<HTMLButtonElement | null>;
  bagReaction?: number;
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
  categories = [],
  bagRef,
  bagReaction = 0,
}: StorefrontHeaderProps) {
  const menuId = useId();
  const menu = useRef<HTMLElement>(null);
  const [bagReacting, setBagReacting] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!bagReaction) return;
    setBagReacting(false);
    const frame = requestAnimationFrame(() => setBagReacting(true));
    const timer = window.setTimeout(() => setBagReacting(false), 680);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [bagReaction]);

  useEffect(() => {
    if (!nav) return;
    menu.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNav(false);
        toggle.current?.focus();
      }
    };
    const outside = (event: PointerEvent) => {
      if (
        !menu.current?.contains(event.target as Node) &&
        !toggle.current?.contains(event.target as Node)
      )
        setNav(false);
    };
    const resize = () => {
      if (innerWidth > 1100) setNav(false);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", resize);
    };
  }, [nav, setNav]);
  return (
    <>
      <div
        className="announcement"
        role="region"
        aria-label={t("দোকানের ঘোষণা", "Store announcement")}
      >
        <span>{announcement || "GRAM BAZAAR"}</span>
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
            gram bazaar<small>গ্রাম বাজার</small>
          </span>
        </Link>
        <nav
          ref={menu}
          id={menuId}
          aria-label={t("প্রধান নেভিগেশন", "Primary navigation")}
          className={nav ? "open" : ""}
        >
          <Link href={href()}>{t("হোম", "Home")}</Link>
          <Link href={href("shop")}>{t("সব পণ্য", "Shop all")}</Link>
          {categories.map((category) => (
            <Link key={category.id} href={href("category/" + category.id)}>
              {category[lang]}
            </Link>
          ))}
          <Link href={href("about")}>{t("আমাদের গল্প", "Our story")}</Link>
          <Link className="menu-utility" href={href("search")}>
            {t("পণ্য খুঁজুন", "Search products")}
          </Link>
          <Link className="menu-utility" href={href("account")}>
            {t("আপনার অ্যাকাউন্ট", "Your account")}
          </Link>
        </nav>
        <div className="nav-actions">
          <Link
            className="language"
            href={"/" + (bn ? "en" : "bn") + (slug ? "/" + slug : "")}
          >
            {bn ? "EN" : "বাংলা"}
          </Link>
          <Link
            className="search-access"
            aria-label={t("খুঁজুন", "Search")}
            href={href("search")}
          >
            <Search size={19} />
          </Link>
          <Link
            className="desktop"
            aria-label={t("অ্যাকাউন্ট", "Account")}
            href={href("account")}
          >
            <User size={19} />
          </Link>
          <button
            aria-label={`${t("ব্যাগ খুলুন", "Open shopping bag")} ${count}`}
            ref={bagRef}
            className={"bag-button " + (bagReacting ? "bag-reacting" : "")}
            data-bag-destination
            onClick={() => setDrawer(true)}
          >
            <ShoppingBag size={19} />
            <span>{count}</span>
          </button>
          <button
            className="mobile"
            ref={toggle}
            aria-controls={menuId}
            aria-expanded={nav}
            aria-label={t("মেনু", "Menu")}
            onClick={() => setNav(!nav)}
          >
            {nav ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <div
        className="demo-strip"
        role="region"
        aria-label={t(
          "উন্নয়ন সংস্করণের বিজ্ঞপ্তি",
          "Development preview notice",
        )}
      >
        {t(
          "উন্নয়ন সংস্করণ · নমুনা দাম, স্টক ও চিত্র · শুধুমাত্র পরীক্ষামূলক অর্ডার",
          "DEVELOPMENT PREVIEW · Demo prices, stock & illustrations · Test orders only",
        )}
      </div>
    </>
  );
}
