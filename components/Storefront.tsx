"use client";
import RecentlyViewed from "./shopping/RecentlyViewed";
import { purchaseRules, nextQuantity, quantityAllowed } from "@/lib/purchase-rules";
import { useShoppingCart } from "./shopping/useShoppingCart";
import CartReview from "./shopping/CartReview";
import { cartIssues, mergeCarts } from "@/lib/cart-domain";
import { imageProvenance, productImageLabel } from "@/lib/product-image";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ArrowRight,
  ShoppingBag,
  Search,
  X,
  Minus,
  Plus,
  Leaf,
  Truck,
  Package,
  ShieldCheck,
  Check,
  MapPin,
} from "lucide-react";
import AccessibleDrawer from "./presentation/AccessibleDrawer";
import EditorialImage from "./presentation/EditorialImage";
import HarvestOrnament from "./presentation/HarvestOrnament";
import EditorialMotion from "./presentation/EditorialMotion";
import BagMotionLayer, { type BagFlight } from "./presentation/BagMotionLayer";
import dynamic from "next/dynamic";
const Admin=dynamic(()=>import("./Admin"),{loading:()=> <p role="status">Loading workspace… / কর্মক্ষেত্র লোড হচ্ছে…</p>});
import { randomId } from "@/lib/browser-id";
import { analyticsPathGroup, analyticsSourceGroup } from "@/lib/analytics-dimensions";
import { api, money } from "./client";
import Product from "./Product";
import Checkout from "./Checkout";
import Tracking from "./Tracking";
import Account from "./Account";
import { isProductPurchaseEligible } from "./storefront-types";
import ProductCard from "./storefront/ProductCard";
import StorefrontHeader from "./storefront/StorefrontHeader";
export default function Storefront({
  initial = null,
  initialError = "",
}: {
  initial?: any;
  initialError?: string;
}) {
  const pathname = usePathname(),
    router = useRouter();
  const bn = !pathname.startsWith("/en"),
    lang = bn ? "bn" : "en";
  const slug = pathname.replace(/^\/(bn|en)\/?/, "").replace(/^\//, "");
  const t = (b: string, e: string) => (bn ? b : e);
  const href = (s = "") => "/" + lang + (s ? "/" + s : "");
  const [data, setData] = useState<any>(initial),
    [error, setError] = useState(initialError),
    [catalogAttempt, setCatalogAttempt] = useState(0),
    [catalogPending, setCatalogPending] = useState(false),
    [ready, setReady] = useState(false),
    [drawer, setDrawer] = useState(false),
    [nav, setNav] = useState(false),
    [toast, setToast] = useState(""),
    [user, setUser] = useState<any>(undefined),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState("all"),
    [sort, setSort] = useState("featured"),
    [available, setAvailable] = useState(false),
    [consent, setConsent] = useState<string | null>(null),
    [wishlist, setWishlist] = useState<string[]>([]),
    [bagReaction, setBagReaction] = useState(0),
    [bagFlights, setBagFlights] = useState<BagFlight[]>([]);
  const authSequence = useRef(0);
  const bagTargetRef = useRef<HTMLButtonElement>(null);
  const { cart, setCart, status: cartStatus, conflict: cartConflict, reload: reloadCart, legacy: legacyCart, restoreLegacy } = useShoppingCart(user);
  useEffect(() => {
    let active = true;
    setCatalogPending(true);
    api("catalog")
      .then((catalog) => {
        if (active) {
          setData(catalog);
          setError("");
        }
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Request failed");
      })
      .finally(() => {
        if (active) setCatalogPending(false);
      });
    return () => { active = false; };
  }, [catalogAttempt]);
  useEffect(() => {
    let active = true;
    const refreshAuth = (event?: Event) => {
      if (event?.type === "gram-auth-updated" || event?.type === "storage") setUser(undefined);
      const sequence = ++authSequence.current;
      api("auth/me").then(d => {if(active && sequence === authSequence.current)setUser(d.user);}).catch(()=>{if(active && sequence === authSequence.current)setUser(null);});
    };
    const changedAuth = (event: StorageEvent) => {if(event.key === "gram-auth-event")refreshAuth(event);};
    refreshAuth();
    window.addEventListener("gram-auth-updated", refreshAuth);
    window.addEventListener("storage", changedAuth);
    window.addEventListener("focus", refreshAuth);
    try {
      setWishlist(JSON.parse(localStorage.getItem("gram-wish") || "[]"));
    } catch {}
    setConsent(localStorage.getItem("gram-consent"));
    setReady(true);
    return () => {active=false;window.removeEventListener("gram-auth-updated",refreshAuth);window.removeEventListener("storage",changedAuth);window.removeEventListener("focus",refreshAuth);};
  }, []);
  useEffect(() => {
    if (ready) {
      localStorage.setItem("gram-wish", JSON.stringify(wishlist));
    }
  }, [cart, wishlist, ready]);
  useEffect(() => {
    document.documentElement.lang = lang;
    setNav(false);
    setDrawer(false);
    setBagFlights([]);
    if (ready) event("pageview");
  }, [pathname, ready]);
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(""), 3200);
      return () => clearTimeout(id);
    }
  }, [toast]);
  function event(kind: string) {
    if (localStorage.getItem("gram-consent") !== "yes") return;
    let session = sessionStorage.getItem("gram-analytics");
    if (!session) {
      session = randomId();
      sessionStorage.setItem("gram-analytics", session);
    }
    let source = "direct";
    try {
      source = document.referrer
        ? new URL(document.referrer).hostname
        : "direct";
    } catch {}
    api("events", { kind, session, path: analyticsPathGroup(pathname), source: analyticsSourceGroup(source) }).catch(() => {});
  }
  function launchBagMotion(source: HTMLElement, product: any) {
    setBagReaction((reaction) => reaction + 1);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const destination = bagTargetRef.current;
    const sourceRoot = source.closest(".product, .product-detail") ?? source;
    const image = sourceRoot.querySelector<HTMLImageElement>("img");
    if (!destination || !image) return;
    const end = destination.getBoundingClientRect();
    const start = image.getBoundingClientRect();
    const visible =
      end.width > 0 &&
      end.height > 0 &&
      end.bottom > 0 &&
      end.top < innerHeight &&
      end.right > 0 &&
      end.left < innerWidth;
    if (!visible || start.width <= 0 || start.height <= 0) return;
    const startX = start.left + start.width / 2 - 28;
    const startY = start.top + Math.min(start.height / 2, 90) - 28;
    const endX = end.left + end.width / 2 - 28;
    const endY = end.top + end.height / 2 - 28;
    const id = randomId();
    setBagFlights((current) => [
      ...current.slice(-5),
      {
        id,
        image: product.image || "/jaggery.svg",
        label: product[lang] || "",
        startX,
        startY,
        midX: (startX + endX) / 2,
        midY: Math.min(startY, endY) - 54,
        endX,
        endY,
      },
    ]);
  }

  function add(
    p: any,
    weight: number,
    quantity?: number,
    source?: HTMLElement,
  ) {
    const current = cart.find(i=>i.id===p.id&&i.weight===weight);
    const count = quantity ?? (current ? purchaseRules(p).quantity_step : purchaseRules(p).min_quantity);
    if(!quantityAllowed(p,(current?.quantity??0)+count)) {setToast(t("পণ্যের অনুমোদিত পরিমাণ অনুযায়ী ব্যাগ সংশোধন করুন।", "Choose a quantity within the product's minimum, maximum and step."));return false;}
    try { setCart((c) => {
      const same = c.find((i) => i.id === p.id && i.weight === weight);
      return same
        ? c.map((i) =>
            i === same
              ? { ...i, quantity: Math.min(50, i.quantity + count) }
              : i,
          )
        : [...c, { id: p.id, weight, quantity: count, seenPrice: p.price }];
    });
    } catch { setToast(t("ব্যাগে সর্বোচ্চ ৩০টি প্যাকেট রাখা যাবে।", "A bag can contain at most 30 packages.")); return false; }
    setToast(t("ব্যাগে যোগ হয়েছে", "Added to your bag"));
    if (source) launchBagMotion(source, p);
    event("cart");
    return true;
  }
  function wish(id: string) {
    setWishlist((w) =>
      w.includes(id) ? w.filter((x) => x !== id) : [...w, id],
    );
  }
  const products = data?.products || [],
    content = data?.content || {};
  const heroImage = content.hero_image || "/patali-demo.webp";
  const jaggeryImage = content.story_image || "/liquid-demo.webp";
  const mangoImage = content.mango_image || "/mango-demo.webp";
  const isDemoImage = (image: string, configured: unknown) =>
    !configured || imageProvenance(image) === "demo";
  const imageLabel = (image: string) => productImageLabel(image, lang);
  const imageAlt = (
    image: string,
    configured: unknown,
    demoBn: string,
    demoEn: string,
    contentBn: string,
    contentEn: string,
  ) =>
    t(
      isDemoImage(image, configured) ? demoBn : contentBn,
      isDemoImage(image, configured) ? demoEn : contentEn,
    );
  const collectionState = (category: string) => {
    const items = products.filter((p: any) => p.category === category);
    const available = items.filter(
      (p: any) => isProductPurchaseEligible(p),
    ).length;
    return {
      count: items.length,
      available,
      label:
        available > 0
          ? t(`${available}টি পণ্য এখন পাওয়া যাচ্ছে`, `${available} products available now`)
          : t("মৌসুমি সংগ্রহ, এখন অর্ডারযোগ্য নয়", "Seasonal collection, not orderable now"),
    };
  };
  const jaggeryState = collectionState("jaggery");
  const mangoState = collectionState("mango");
  const lines = cart.map((i) => ({
    ...i,
    p: products.find((p: any) => p.id === i.id),
  }));
  const subtotal = lines.reduce(
    (s, i) => s + (i.p ? (i.p.price * i.weight * i.quantity) / 1000 : 0),
    0,
  );
  const count = cart.reduce((s, i) => s + i.quantity, 0);
  function update(index: number, quantity: number) {
    setCart((c) =>
      quantity <= 0
        ? c.filter((_, j) => j !== index)
        : c.map((i, j) =>
            j === index ? { ...i, quantity: Math.min(50, quantity) } : i,
          ),
    );
  }
  const catalogProducts = products.filter((p: any) => {
    const cat = slug.startsWith("category/") ? slug.split("/")[1] : category;
    return (cat === "all" || p.category === cat)
      && (!available || isProductPurchaseEligible(p))
      && (p.en + " " + p.bn).normalize("NFKC").toLowerCase().includes(search.normalize("NFKC").toLowerCase())
      && (slug !== "wishlist" || wishlist.includes(p.id));
  }).sort((a: any, b: any) => sort === "low" ? a.price - b.price
    : sort === "high" ? b.price - a.price : Number(b.featured) - Number(a.featured));
  const reviewIssues = cartIssues(cart, products);
  const cartFeedback = <>
    {(cartConflict || ["loading", "saving", "error", "storage"].includes(cartStatus)) && <div className="cart-feedback" role="status">
      {cartStatus === "loading" ? t("সংরক্ষিত ব্যাগ লোড হচ্ছে…", "Loading saved bag…") : cartStatus === "saving" ? t("ব্যাগ সংরক্ষণ হচ্ছে…", "Saving your bag…") : cartStatus === "storage" ? t("ব্রাউজারে ব্যাগ সংরক্ষণ করা যায়নি।", "Browser storage is unavailable; your bag may not persist.") : t("সংরক্ষিত ব্যাগ বদলেছে বা সংরক্ষণ হয়নি। স্থানীয় খসড়া রাখা আছে।", "The saved bag changed or could not save. Your local draft is retained.")}
      {cartConflict && <button type="button" className="text-button" onClick={reloadCart}>{t("সংরক্ষিত ব্যাগ নিন (স্থানীয় পরিবর্তন বাদ দিন)", "Reload saved bag (discard local edits)")}</button>}
    </div>}
    {legacyCart && <div className="cart-feedback" role="status"><p>{t("আগের সংস্করণের একটি ব্যাগ রাখা আছে। আপনার নিজের হলে পুনরুদ্ধার করুন।", "A bag from an earlier version is preserved. Restore it only if it is yours.")}</p><button type="button" onClick={restoreLegacy}>{t("আগের ব্যাগ পুনরুদ্ধার করুন", "Restore previous bag")}</button></div>}
    <CartReview items={cart} products={products} lang={lang} onAcceptPrices={() => setCart(cart.map(i=>({...i,seenPrice:products.find((p:any)=>p.id===i.id)?.price??i.seenPrice})))} />
  </>;
  const BagTitle = slug === "cart" && !drawer ? "h1" : "h2";
  const bag = (
    <>
      {cartFeedback}
      <div className="section-title">
        <BagTitle>{t("আপনার ব্যাগ", "Your shopping bag")}</BagTitle>
        <span>
          {count} {t("টি পণ্য", "items")}
        </span>
      </div>
      {!cart.length ? (
        <div className="empty">
          <ShoppingBag size={42} />
          <h3>{t("ব্যাগ এখন খালি", "Your bag is waiting")}</h3>
          <p>
            {t(
              "বাংলার স্বাদ দিয়ে শুরু হোক।",
              "Start with a little taste of Bengal.",
            )}
          </p>
          <Link
            className="button"
            href={href("shop")}
            onClick={() => setDrawer(false)}
          >
            {t("পণ্য দেখুন", "Explore the shop")}
          </Link>
        </div>
      ) : (
        <>
          {lines.map((i, j) => (
            <div className="cart-line" key={i.id + "-" + i.weight}>
              <img src={i.p?.image || "/jaggery.svg"} alt="" />
              <div>
                <h3>
                  {i.p?.[lang] || t("পণ্য অনুপলব্ধ", "Unavailable product")}
                </h3>
                <small>
                  {i.weight / 1000} kg · {money(i.p?.price || 0)}/kg
                </small>
                {i.p && <select aria-label={t("ব্যাগে প্যাকেটের ওজন","Bag package weight")} className="bag-weight" value={i.weight} onChange={e=>{const weight=Number(e.target.value);setCart(c=>{const next=c.filter((_,index)=>index!==j);const match=next.find(line=>line.id===i.id&&line.weight===weight);return match?next.map(line=>line===match?{...line,quantity:Math.min(50,line.quantity+i.quantity)}:line):[...next,{id:i.id,weight,quantity:i.quantity}];});}}>{i.p.weights.map((w:number)=><option key={w} value={w}>{w/1000} kg</option>)}</select>}
                <div className="quantity">
                  <button
                    aria-label={t("পরিমাণ কমান", "Decrease")}
                    onClick={() => update(j, i.p ? nextQuantity(i.p,i.quantity,-1) : i.quantity-1)}
                  >
                    <Minus size={13} />
                  </button>
                  <span>{i.quantity}</span>
                  <button
                    aria-label={t("পরিমাণ বাড়ান", "Increase")}
                    onClick={() => update(j, i.p ? nextQuantity(i.p,i.quantity,1) : i.quantity+1)}
                  >
                    <Plus size={13} />
                  </button>
                  <button className="text-button" onClick={() => update(j, 0)}>
                    {t("মুছুন", "Remove")}
                  </button>
                </div>
              </div>
              <strong>
                {money(((i.p?.price || 0) * i.weight * i.quantity) / 1000)}
              </strong>
            </div>
          ))}
          <div className="total">
            <span>{t("পণ্যের মূল্য", "Subtotal")}</span>
            <strong>{money(subtotal)}</strong>
          </div>
          <p className="subtle">
            {t(
              "পরবর্তী ধাপে ডেলিভারি চার্জ যুক্ত হবে।",
              "Delivery calculated at checkout.",
            )}
          </p>
          <Link
            className="button full"
            href={href("checkout")}
            onClick={() => {
              setDrawer(false);
              event("checkout");
            }}
          >
            {t("অর্ডার করুন", "Continue to checkout")}
            <ArrowRight size={18} />
          </Link>
        </>
      )}
    </>
  );
  if (pathname.startsWith("/admin")) return <Admin />;
  return (
    <>
      <EditorialMotion route={pathname} />
      <a className="skip-link" href="#main-content">{t("মূল বিষয়ে যান", "Skip to content")}</a>
      <StorefrontHeader
        categories={data?.categories ?? []}
        bn={bn}
        lang={lang}
        slug={slug}
        count={count}
        nav={nav}
        setNav={setNav}
        setDrawer={setDrawer}
        t={t}
        href={href}
        announcement={content["announcement_" + lang]}
        bagRef={bagTargetRef}
        bagReaction={bagReaction}
      />
      <main id="main-content" tabIndex={-1}>
        {error ? (
          <div className="empty error">
            <h1>{t("পণ্যের তালিকা অনুপলব্ধ", "Catalogue unavailable")}</h1>
            <p role="alert">{error}</p>
            <p>{t("পণ্যের তালিকা এখন পাওয়া যাচ্ছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।", "The catalogue is unavailable. Please try again shortly.")}</p>
            <button type="button" className="button" disabled={catalogPending} onClick={() => {
              setCatalogPending(true);
              setCatalogAttempt((attempt) => attempt + 1);
            }}>{t("পণ্যের তালিকা আবার আনুন", "Retry catalogue")}</button>
            {catalogPending && <p role="status">{t("পণ্যের তালিকা আবার আনা হচ্ছে…", "Retrying catalogue…")}</p>}
          </div>
        ) : !data ? (
          <div className="empty" role="status">
            <h1>{t("পণ্যের তালিকা আনা হচ্ছে…", "Loading catalogue…")}</h1>
            <div className="loading" aria-hidden="true">
              <div />
              <div />
              <div />
            </div>
          </div>
        ) : (
          <>
            {slug === "" && (
              <>
                <section className="hero">
                  <HarvestOrnament />
                  <div className="hero-copy">
                    <p className="eyebrow">
                      <span className="tiny-line" />
                      {t(
                        "শীতের আয়োজন · খেজুরের গুড়",
                        "THE WINTER EDIT · DATE PALM JAGGERY",
                      )}
                    </p>
                    <h1>
                      {(content["hero_" + lang] || "")
                        .split("\n")
                        .map((s: string, i: number) => (
                          <span key={i}>{s}</span>
                        ))}
                    </h1>
                    <p className="lead">{content["subtitle_" + lang]}</p>
                    <div className="hero-buttons">
                      <Link className="button" href={href("shop")}>
                        {t("এখনই পণ্য দেখুন", "Shop the harvest")}
                        <ArrowUpRight size={19} />
                      </Link>
                      <Link className="underline-link" href="#collections">
                        {t("সংগ্রহ ঘুরে দেখুন", "Explore collections")}
                        <ArrowRight size={17} />
                      </Link>
                    </div>
                    <div className="hero-notes">
                      <span>
                        <MapPin size={15} />
                        {t("বাংলাদেশের জন্য", "For Bangladesh")}
                      </span>
                      <span>
                        <Package size={15} />
                        {t("ওজন বেছে অর্ডার", "Choose your own pack")}
                      </span>
                    </div>
                  </div>
                  <div className="hero-art">
                    <div className="hero-edition" aria-hidden="true">01 — {t("বাংলার ঋতু", "THE BENGAL EDIT")}</div>
                    <EditorialImage key={heroImage} eager lang={lang}
                      src={heroImage}
                      alt={imageAlt(
                        heroImage,
                        content.hero_image,
                        "পাটালি গুড়ের নমুনা চিত্র",
                        "Demo image of patali date palm jaggery",
                        "পাটালি গুড়ের সংগ্রহের ছবি",
                        "Date palm jaggery collection image",
                      )}
                    />
                    <div className="round-label">
                      {t("ঋতুর সাথে", "SEASONAL")}
                      <br />
                      <b>{t("মাটির কাছে", "by nature")}</b>
                      <br />
                      BANGLADESH
                    </div>
                    <div className="art-caption">
                      <span>
                        01 / {t("পাটালি খেজুরের গুড়", "PATALI JAGGERY")}
                      </span>
                      <span>
                        {imageLabel(heroImage)}
                      </span>
                    </div>
                  </div>
                </section>
                <div className="trust-strip">
                  {[
                    [Leaf, t("ঋতুভিত্তিক সংগ্রহ", "Seasonal selections")],
                    [MapPin, t("বাংলার মৌসুমি আয়োজন", "A Bengali seasonal pantry")],
                    [Truck, t("হোম ও হাব ডেলিভারি", "Home & hub delivery")],
                    [ShieldCheck, t("ক্যাশ অন ডেলিভারি", "Cash on delivery")],
                  ].map(([Icon, label]: any, i) => (
                    <span key={i}>
                      <Icon size={22} />
                      {label}
                    </span>
                  ))}
                </div>
                <section className="section" id="collections">
                  <div className="section-title">
                    <div>
                      <p className="eyebrow">
                        {t(
                          "মাটির টানে, স্বাদের সন্ধানে",
                          "GOOD THINGS, IN THEIR OWN SEASON",
                        )}
                      </p>
                      <h2>
                        {t("ঋতুর সেরা আয়োজন", "A harvest worth waiting for.")}
                      </h2>
                    </div>
                    <Link className="underline-link" href={href("shop")}>
                      {t("সব পণ্য", "View all products")}
                      <ArrowUpRight size={17} />
                    </Link>
                  </div>
                  <div className="category-grid">
                    <Link
                      className="category-card"
                      href={href("category/jaggery")}
                    >
                      <EditorialImage key={jaggeryImage} lang={lang}
                        src={jaggeryImage}
                        alt={imageAlt(
                          jaggeryImage,
                          content.story_image,
                          "ঝোলা খেজুরের গুড়ের নমুনা চিত্র",
                          "Demo image of liquid date palm jaggery",
                          "ঝোলা খেজুরের গুড়ের সংগ্রহের ছবি",
                          "Liquid date palm jaggery collection image",
                        )}
                      />
                      <small className="category-media-note">
                        {imageLabel(jaggeryImage)}
                      </small>
                      <div>
                        <p>{t("শীতের সংগ্রহ", "THE WINTER COLLECTION")}</p>
                        <h3>{t("খেজুরের গুড়", "Date palm jaggery")}</h3>
                        <span>
                          {jaggeryState.label}
                          <ArrowUpRight />
                        </span>
                      </div>
                    </Link>
                    <Link
                      className="category-card mango"
                      href={href("category/mango")}
                    >
                      <EditorialImage key={mangoImage} lang={lang}
                        src={mangoImage}
                        alt={imageAlt(
                          mangoImage,
                          content.mango_image,
                          "মৌসুমি আমের নমুনা চিত্র",
                          "Demo image of seasonal mangoes",
                          "মৌসুমি আমের সংগ্রহের ছবি",
                          "Seasonal mango collection image",
                        )}
                      />
                      <small className="category-media-note">
                        {imageLabel(mangoImage)}
                      </small>
                      <div>
                        <p>
                          {mangoState.available > 0
                            ? t("এখন পাওয়া যাচ্ছে", "AVAILABLE NOW")
                            : t("গ্রীষ্মের অপেক্ষায়", "COMING IN SUMMER")}
                        </p>
                        <h3>{t("মৌসুমি আম", "Mango season")}</h3>
                        <span>
                          {mangoState.label}
                          <ArrowUpRight />
                        </span>
                      </div>
                    </Link>
                  </div>
                  <div className="collection-links" aria-label={t("সব সংগ্রহ", "All collections")}>
                    {data.categories.map((category: any) => <Link key={category.id} href={href("category/"+category.id)}><span>{category[lang]}</span><ArrowUpRight size={18}/></Link>)}
                  </div>
                </section>
                <section className="section pantry-section">
                  <div className="section-title">
                    <div>
                      <p className="eyebrow">
                        {t(
                          "আপনার ঘরের জন্য",
                          "A LITTLE SOMETHING FOR YOUR HOME",
                        )}
                      </p>
                      <h2>{t("এখন সংগ্রহে আছে", "From our winter pantry")}</h2>
                    </div>
                    <span className="subtle">
                      {t(
                        "নমুনা মূল্য · প্রতি কেজি",
                        "Demonstration prices · per kg",
                      )}
                    </span>
                  </div>
                  {!products.some((p: any) => isProductPurchaseEligible(p)) && (
                    <div className="empty" role="status">
                      <h3>{t("নতুন মৌসুমের অপেক্ষায়", "Waiting for the next harvest")}</h3>
                      <p>{t("এখন কোনো পণ্য অর্ডার করা যাচ্ছে না। মৌসুমি সংগ্রহের বর্তমান তথ্য দেখতে সব পণ্য দেখুন।", "No products are currently available to order. Browse the collection for current seasonal information.")}</p>
                      <Link className="underline-link" href={href("shop")}>{t("সংগ্রহ দেখুন", "Browse the collection")} <ArrowRight size={17} /></Link>
                    </div>
                  )}
                  <div className="product-grid">
                    {products
                      .filter((p: any) => isProductPurchaseEligible(p))
                      .map((p: any) => (
                        <ProductCard
                          p={p}
                          key={p.id}
                          lang={lang}
                          href={href}
                          t={t}
                          categories={data.categories}
                          wished={wishlist.includes(p.id)}
                          onWish={wish}
                          onAdd={add}
                        />
                      ))}
                  </div>
                </section>
                {products.some((p: any) => p.featured) && <section className="section featured-edit">
                  <div><p className="eyebrow">{t("নির্বাচিত সংগ্রহ", "THE FEATURED EDIT")}</p><h2>{t("একটু বেছে, আপনার জন্য।", "A few things to savour.")}</h2><p>{t("সংগ্রহ থেকে বেছে নিন। পণ্যের পাতায় বর্তমান অবস্থা ও প্যাকেটের তথ্য দেখুন।", "Explore the collection. See current availability and package details on each product page.")}</p></div>
                  <div className="featured-list">{products.filter((p: any) => p.featured).slice(0,4).map((p: any,index: number) => <Link className="featured-pick" key={p.id} href={href("products/"+p.id)}><span className="featured-number">0{index+1}</span><span><strong>{p[lang]}</strong><small>{data.categories.find((c:any)=>c.id===p.category)?.[lang]}</small></span><ArrowUpRight size={20}/></Link>)}</div>
                </section>}
                <section className="story">
                  <HarvestOrnament />
                  <div className="story-image">
                    <EditorialImage key={jaggeryImage} lang={lang}
                      src={jaggeryImage}
                      alt={imageAlt(
                        jaggeryImage,
                        content.story_image,
                        "খেজুরের গুড়ের নমুনা চিত্র",
                        "Demo image of date palm jaggery",
                        "খেজুরের গুড়ের সংগ্রহের ছবি",
                        "Date palm jaggery collection image",
                      )}
                    />
                    <span>খাঁটি গল্প। চেনা স্বাদ।</span>
                  </div>
                  <div>
                    <p className="eyebrow">
                      {t(
                        "বাংলার চিরচেনা ঐতিহ্য",
                        "A TRADITION, PASSED AROUND THE TABLE",
                      )}
                    </p>
                    <h2>
                      {t(
                        "শীতের সকাল।\nঘরের মতো মিষ্টি।",
                        "Some flavours\nfeel like home.",
                      )}
                    </h2>
                    <p>
                      {content["about_"+lang] || t(
                        "পিঠা, পায়েস কিংবা সকালের রুটি—খেজুরের গুড়ের সাথে জড়িয়ে আছে বাংলার শীতের কত গল্প। সেই পরিচিত স্বাদের জন্যই গ্রাম বাজারের এই আয়োজন।",
                        "Warm pitha, a bowl of payesh, a slow winter morning. Date palm jaggery has a place in so many Bengali memories. Our collection celebrates those familiar flavours.",
                      )}
                    </p>
                    <Link className="underline-link" href={href("about")}>
                      {t("গ্রাম বাজারের গল্প", "Get to know Gram Bazaar")}
                      <ArrowUpRight size={18} />
                    </Link>
                  </div>
                </section>
                <section className="section">
                  <div className="section-title">
                    <h2>
                      {t(
                        "সহজ অর্ডার, আপন স্বাদ",
                        "From our collection to your table",
                      )}
                    </h2>
                  </div>
                  <div className="steps">
                    {[
                      t("পণ্য বেছে নিন", "Find your favourite"),
                      t("ওজন ও পরিমাণ ঠিক করুন", "Choose weight & quantity"),
                      t("ডেলিভারি তথ্য দিন", "Tell us where"),
                      t("অর্ডার নিশ্চিত করুন", "Confirm your COD order"),
                      t("পণ্য গ্রহণ করুন", "Receive your delivery"),
                    ].map((x, i) => (
                      <div key={x}>
                        <span>0{i + 1}</span>
                        <h3>{x}</h3>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="section reviews"><p className="eyebrow">{t("ক্রেতার অভিজ্ঞতা","FROM THE TABLE")}</p><h2>{t("ক্রেতাদের মতামত","Customer reviews")}</h2>{data.reviews?.length ? data.reviews.map((r:any,i:number)=><blockquote key={i}><strong>{r.rating}/5 · {products.find((p:any)=>p.id===r.product_id)?.[lang]}</strong><p>{r.message}</p></blockquote>):<p>{t("এখনও কোনো অনুমোদিত মতামত নেই। পণ্য পাওয়ার পর অ্যাকাউন্ট থেকে মতামত দিতে পারবেন।","No published reviews yet. Customers can review their purchase after delivery.")}</p>}</section>
                <section className="section faq">
                  <div>
                    <p className="eyebrow">
                      {t("জেনে রাখুন", "A FEW USEFUL THINGS")}
                    </p>
                    <h2>
                      {t("আপনার প্রশ্নের উত্তর", "Before you fill your bag")}
                    </h2>
                  </div>
                  <div>
                    {[
                      [
                        t("কীভাবে অর্ডার করব?", "How do I place an order?"),
                        content["faq_" + lang],
                      ],
                      [
                        t("ডেলিভারি চার্জ কত?", "How much is delivery?"),
                        content["shipping_" + lang],
                      ],
                      [
                        t("পণ্য ফেরত দেওয়া যাবে?", "What about returns?"),
                        content["returns_" + lang],
                      ],
                    ].map(([q, a]) => (
                      <details key={q}>
                        <summary>
                          {q}
                          <Plus size={16} />
                        </summary>
                        <p>{a}</p>
                      </details>
                    ))}
                  </div>
                </section>
              </>
            )}
            {(["shop", "search", "wishlist"].includes(slug) ||
              slug.startsWith("category/")) && (
              <section className="section shop">
                <p className="eyebrow">
                  GRAM BAZAAR / {t("সংগ্রহ", "COLLECTION")}
                </p>
                <h1>
                  {slug === "wishlist"
                    ? t("পছন্দের পণ্য", "Your favourites")
                    : t("বাংলার স্বাদের সংগ্রহ", "The seasonal pantry")}
                </h1>
                <p className="lead">
                  {t(
                    "আপনার পছন্দের পণ্য, আপনার পছন্দের ওজনে।",
                    "Familiar flavours, in just the right size.",
                  )}
                </p>
                <div className="filters">
                  <div className="search-field">
                    <Search size={18} />
                    <input
                      aria-label={t("পণ্য খুঁজুন", "Search products")}
                      placeholder={t(
                        "পণ্য খুঁজুন…",
                        "Find something delicious…",
                      )}
                      list="catalogue-suggestions"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <datalist id="catalogue-suggestions">{catalogProducts.slice(0,8).map((p:any)=><option key={p.id} value={p[lang]}/>)}</datalist>
                  <select
                    aria-label={t("পণ্যের বিভাগ", "Category")}
                    value={
                      slug.startsWith("category/")
                        ? slug.split("/")[1]
                        : category
                    }
                    onChange={(e) => {
                      const nextCategory = e.target.value;
                      setCategory(nextCategory);
                      router.push(
                        href(nextCategory === "all" ? "shop" : "category/" + nextCategory),
                      );
                    }}
                  >
                    <option value="all">
                      {t("সব বিভাগ", "All categories")}
                    </option>
                    {data.categories.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c[lang]}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t("সাজানোর ক্রম", "Sort")}
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="featured">
                      {t("বাছাইকৃত", "Featured")}
                    </option>
                    <option value="low">
                      {t("দাম: কম থেকে বেশি", "Price: low to high")}
                    </option>
                    <option value="high">
                      {t("দাম: বেশি থেকে কম", "Price: high to low")}
                    </option>
                  </select>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={available}
                      onChange={(e) => setAvailable(e.target.checked)}
                    />
                    {t("পাওয়া যাচ্ছে", "Available")}
                  </label>
                </div>
                <div className="catalogue-feedback"><p role="status">{catalogProducts.length} {t("টি পণ্য পাওয়া গেছে", "products found")}</p><button type="button" onClick={() => {setSearch("");setCategory("all");setSort("featured");setAvailable(false);router.push(href("shop"));}}>{t("সব ফিল্টার মুছুন", "Reset filters")}</button></div>
                {!catalogProducts.length && <div className="empty"><Search size={30}/><h2>{t("এই খোঁজে পণ্য পাওয়া যায়নি", "Nothing in this corner of the pantry")}</h2><p>{t("অন্য নামে খুঁজুন অথবা ফিল্টার মুছে সব পণ্য দেখুন।", "Try another search or reset your filters to explore all products.")}</p></div>}
                <div className="product-grid">
                  {catalogProducts
                    .map((p: any) => (
                      <ProductCard
                        key={p.id}
                        p={p}
                        lang={lang}
                        href={href}
                        t={t}
                        categories={data.categories}
                        wished={wishlist.includes(p.id)}
                        onWish={wish}
                        onAdd={add}
                      />
                    ))}
                </div>
              </section>
            )}
            {slug.startsWith("products/") && (
              <Product
                related={products.filter((p:any)=>p.id!==slug.split("/")[1]&&p.category===products.find((item:any)=>item.id===slug.split("/")[1])?.category).slice(0,4)}
                p={products.find((p: any) => p.id === slug.split("/")[1])}
                add={add}
                t={t}
                lang={lang}
                href={href}
                categories={data.categories}
              />
            )}
            {slug === "cart" && (
              <section className="section narrow cart-page"><p className="eyebrow">{t("সংগ্রহ থেকে আপনার টেবিলে", "FROM THE PANTRY TO YOUR TABLE")}</p>{bag}</section>
            )}
            {slug === "checkout" && (
              <Checkout
                bagReview={cartFeedback}
                canSubmit={reviewIssues.length === 0 && !cartConflict && !(user?.id && cartStatus === "loading")}
                data={data}
                lines={lines}
                subtotal={subtotal}
                savedAddresses={user?.addresses || []}
                t={t}
                lang={lang}
                onDone={() => {setCart([]); void reloadCart();}}
              />
            )}
            {slug === "tracking" && <Tracking t={t} lang={lang} />}
            {["account", "login", "register"].includes(slug) && (
              <Account
                user={user}
                setUser={setUser}
                t={t}
                lang={lang}
                href={href}
                onReorder={(items) => setCart(current => mergeCarts(current, items))}
                initialRegister={slug === "register"}
              />
            )}
            {[
              "about",
              "contact",
              "faq",
              "shipping",
              "returns",
              "privacy",
              "terms",
            ].includes(slug) && (
              <section className="section narrow prose">
                <p className="eyebrow">GRAM BAZAAR · RAJSHAHI</p>
                <h1>
                  {
                    (
                      {
                        about: t("আমাদের গল্প", "Our story"),
                        contact: t("যোগাযোগ", "Let’s talk"),
                        faq: t("সাধারণ প্রশ্ন", "Frequently asked questions"),
                        shipping: t("ডেলিভারি নীতি", "Shipping & delivery"),
                        returns: t("ফেরত নীতি", "Returns & refunds"),
                        privacy: t("গোপনীয়তা নীতি", "Privacy policy"),
                        terms: t("শর্তাবলি", "Terms & conditions"),
                      } as any
                    )[slug]
                  }
                </h1>
                {slug === "contact" ? (
                  <>
                    <p>
                      {t(
                        "অর্ডার বা পণ্যের বিষয়ে জানতে যোগাযোগ করুন। প্রকাশের আগে এই যোগাযোগ তথ্য যাচাই করা হবে।",
                        "Get in touch about products and orders. Contact information is pending verification before launch.",
                      )}
                    </p>
                    <p>
                      <a href={"tel:" + content.phone}>{content.phone}</a>
                    </p>
                    <p>
                      <a href={"mailto:" + content.email}>{content.email}</a>
                    </p>
                    <p>{t("বাংলাদেশ", "Bangladesh")}</p>
                  </>
                ) : (
                  <p>{content[slug + "_" + lang]}</p>
                )}
                {slug === "about" && (
                  <img
                    className="wide-image"
                    src={content.hero_image || "/jaggery.svg"}
                    alt={imageAlt(
                      content.hero_image || "/jaggery.svg",
                      content.hero_image,
                      "পাটালি গুড়ের নমুনা চিত্র",
                      "Demo image of patali date palm jaggery",
                      "পাটালি গুড়ের সংগ্রহের ছবি",
                      "Date palm jaggery collection image",
                    )}
                  />
                )}
              </section>
            )}
            {![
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
            ].includes(slug) &&
              !slug.startsWith("products/") &&
              !slug.startsWith("category/") && (
                <section className="empty">
                  <h1>404</h1>
                  <p>
                    {t("পাতাটি পাওয়া যায়নি", "This page could not be found")}
                  </p>
                  <Link href={href()}>{t("হোমে ফিরুন", "Back home")}</Link>
                </section>
              )}
          </>
        )}
        <RecentlyViewed products={products} currentId={products.some((p:any)=>slug === "products/"+p.id) ? slug.split("/")[1] : undefined} show={slug === "shop"} lang={lang} href={href}/>
      </main>
      <footer>
        <div className="footer-signature"><p>{t("ঋতু বদলায়। স্বাদ থেকে যায়।", "Seasons change. Some flavours stay.")}</p><Link href={href("shop")}>{t("সংগ্রহে চলুন", "Explore the pantry")} <ArrowUpRight size={24}/></Link></div>
        <div className="footer-top">
          <div>
            <Link className="brand" href={href()}>
              <Leaf size={30} />
              <span>
                gram bazaar<small>গ্রাম বাজার</small>
              </span>
            </Link>
            <p>
              {t(
                "ঋতুর সাথে, মাটির কাছে।\nবাংলার আপন স্বাদ।",
                "Seasonal by nature. Bengali at heart.\nA taste of home for Bangladesh.",
              )}
            </p>
          </div>
          <div>
            <h4>{t("আমাদের সংগ্রহ", "Explore")}</h4>
            <Link href={href("shop")}>{t("সব পণ্য", "All products")}</Link>
            <Link href={href("category/jaggery")}>
              {t("খেজুরের গুড়", "Date palm jaggery")}
            </Link>
            <Link href={href("category/mango")}>
              {t("মৌসুমি আম", "Seasonal mangoes")}
            </Link>
            <Link href={href("wishlist")}>{t("পছন্দের পণ্য", "Wishlist")}</Link>
          </div>
          <div>
            <h4>{t("আপনার প্রয়োজনে", "Here to help")}</h4>
            {["tracking", "shipping", "returns", "faq"].map((s, i) => (
              <Link key={s} href={href(s)}>
                {
                  [
                    t("অর্ডার ট্র্যাক করুন", "Track your order"),
                    t("ডেলিভারি", "Shipping & delivery"),
                    t("ফেরত নীতি", "Returns & refunds"),
                    t("সাধারণ প্রশ্ন", "FAQs"),
                  ][i]
                }
              </Link>
            ))}
          </div>
          <div>
            <h4>{t("যোগাযোগ", "Stay in touch")}</h4>
            <a href={"tel:" + content.phone}>{content.phone}</a>
            <a href={"mailto:" + content.email}>{content.email}</a>
            <span>{t("বাংলাদেশ", "Bangladesh")}</span>
            <Link href="/admin">{t("ব্যবস্থাপনা", "Owner dashboard")} ↗</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} Gram Bazaar.{" "}
            {t("নমুনা সংস্করণ", "Development edition")}.
          </span>
          <div>
            <Link href={href("privacy")}>{t("গোপনীয়তা", "Privacy")}</Link>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                if (consent === "yes") {
                  localStorage.setItem("gram-consent", "no");
                  sessionStorage.removeItem("gram-analytics");
                  setConsent("no");
                } else {
                  localStorage.removeItem("gram-consent");
                  sessionStorage.removeItem("gram-analytics");
                  setConsent(null);
                }
              }}
            >
              {consent === "yes"
                ? t("পরিসংখ্যানের অনুমতি প্রত্যাহার", "Withdraw analytics consent")
                : t("পরিসংখ্যানের পছন্দ পরিবর্তন", "Change analytics preference")}
            </button>
            <Link href={href("terms")}>{t("শর্তাবলি", "Terms")}</Link>
          </div>
        </div>
      </footer>
      <BagMotionLayer
        flights={bagFlights}
        onComplete={(id) =>
          setBagFlights((current) => current.filter((flight) => flight.id !== id))
        }
      />
            {drawer && (
        <AccessibleDrawer label={t("কেনাকাটার ব্যাগ", "Shopping bag")} onClose={() => setDrawer(false)}>
          <aside className="drawer">
            <p className="eyebrow">{t("আপনার পছন্দের সংগ্রহ", "YOUR LITTLE HARVEST")}</p>
            <button autoFocus aria-label={t("ব্যাগ বন্ধ করুন", "Close bag")} className="close" data-drawer-close><X /></button>
            {bag}
            <Link className="underline-link" href={href("cart")} onClick={() => setDrawer(false)}>{t("ব্যাগের পাতা দেখুন", "View full bag")}</Link>
          </aside>
        </AccessibleDrawer>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
        </div>
      )}
      {ready && consent === null && (
        <div className="consent">
          <span>
            {t(
              "সাইট উন্নয়নে বেনামী ব্যবহার-পরিসংখ্যান দিতে চান?",
              "Allow anonymous usage analytics to help improve the shop?",
            )}
          </span>
          {["yes", "no"].map((v) => (
            <button
              key={v}
              onClick={() => {
                localStorage.setItem("gram-consent", v);
                setConsent(v);
              }}
            >
              {v === "yes" ? t("অনুমতি দিন", "Allow") : t("না", "No thanks")}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
