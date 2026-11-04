"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ArrowRight,
  ShoppingBag,
  Search,
  User,
  Menu,
  X,
  Minus,
  Plus,
  Leaf,
  Truck,
  Package,
  ShieldCheck,
  Heart,
  Check,
  MapPin,
} from "lucide-react";
import Admin from "./Admin";
import { randomId } from "@/lib/browser-id";
import { api, money } from "./client";
import Product from "./Product";
import Checkout from "./Checkout";
import Tracking from "./Tracking";
import Account from "./Account";
import { isProductPurchaseEligible } from "./storefront-types";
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
    [cart, setCart] = useState<any[]>([]),
    [ready, setReady] = useState(false),
    [drawer, setDrawer] = useState(false),
    [nav, setNav] = useState(false),
    [toast, setToast] = useState(""),
    [user, setUser] = useState<any>(null),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState("all"),
    [sort, setSort] = useState("featured"),
    [available, setAvailable] = useState(false),
    [consent, setConsent] = useState<string | null>(null),
    [wishlist, setWishlist] = useState<string[]>([]);
  useEffect(() => {
    api("catalog")
      .then(setData)
      .catch((e) => setError(e.message));
    api("auth/me").then((d) => setUser(d.user));
    try {
      setCart(JSON.parse(localStorage.getItem("gram-cart") || "[]"));
      setWishlist(JSON.parse(localStorage.getItem("gram-wish") || "[]"));
    } catch {}
    setConsent(localStorage.getItem("gram-consent"));
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) {
      localStorage.setItem("gram-cart", JSON.stringify(cart));
      localStorage.setItem("gram-wish", JSON.stringify(wishlist));
    }
  }, [cart, wishlist, ready]);
  useEffect(() => {
    document.documentElement.lang = lang;
    setNav(false);
    setDrawer(false);
    if (ready) event("pageview");
  }, [pathname, ready]);
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(""), 3200);
      return () => clearTimeout(id);
    }
  }, [toast]);
  const [syncedAccount,setSyncedAccount]=useState("");
  useEffect(()=>{setSyncedAccount("");if(!user?.id||!ready)return;let active=true;api("account/cart").then(remote=>{if(!active)return;setCart(local=>{const merged=new Map(remote.map((i:any)=>[i.id+":"+i.weight,i]));for(const i of local){const key=i.id+":"+i.weight;const previous=merged.get(key) as any;merged.set(key,{...i,quantity:Math.max(i.quantity,previous?.quantity||0)});}return Array.from(merged.values()) as any[];});setSyncedAccount(user.id);}).catch(()=>{});return()=>{active=false}},[user?.id,ready]);
  useEffect(()=>{if(!user?.id||syncedAccount!==user.id)return;const timer=setTimeout(()=>{api("account/cart",{items:cart}).catch(()=>{});},180);return()=>clearTimeout(timer)},[cart,syncedAccount,user?.id]);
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
    api("events", { kind, session, path: pathname, source }).catch(() => {});
  }
  function add(p: any, weight: number, quantity = 1) {
    setCart((c) => {
      const same = c.find((i) => i.id === p.id && i.weight === weight);
      return same
        ? c.map((i) =>
            i === same
              ? { ...i, quantity: Math.min(50, i.quantity + quantity) }
              : i,
          )
        : [...c, { id: p.id, weight, quantity }];
    });
    setToast(t("ব্যাগে যোগ হয়েছে", "Added to your bag"));
    event("cart");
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
  const knownDemoImages = new Set([
    "/patali-demo.webp",
    "/liquid-demo.webp",
    "/granulated-demo.webp",
    "/chocolate-demo.webp",
    "/mango-demo.webp",
  ]);
  const isKnownDemoImage = (image: string) =>
    knownDemoImages.has(image.split("?")[0]);
  const isDemoImage = (image: string, configured: unknown) =>
    !configured || isKnownDemoImage(image);
  const imageLabel = (image: string, configured: unknown) =>
    isDemoImage(image, configured)
      ? t("নমুনা চিত্র", "DEMO IMAGE")
      : t("কনটেন্ট চিত্র", "CONTENT IMAGE");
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
  function Card({ p }: { p: any }) {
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
            className={"heart " + (wishlist.includes(p.id) ? "selected" : "")}
            aria-label="Wishlist"
            onClick={() => wish(p.id)}
          >
            <Heart size={17} />
          </button>
          <small>{p.image.startsWith("/api/media/") ? t("পণ্যের ছবি","Product image") : t("নমুনা চিত্র","Demo image")}</small>
        </div>
        <div className="product-body">
          <p className="eyebrow">
            {data.categories.find((c: any) => c.id === p.category)?.[lang]}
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
              {p.weights.map((w: number) => (
                <option key={w} value={w}>
                  {w / 1000} kg
                </option>
              ))}
            </select>
          </div>
          <button
            className="add"
            disabled={!live}
            onClick={() => add(p, weight)}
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
  const bag = (
    <>
      <div className="section-title">
        <h2>{t("আপনার ব্যাগ", "Your shopping bag")}</h2>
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
                    aria-label="Decrease"
                    onClick={() => update(j, i.quantity - 1)}
                  >
                    <Minus size={13} />
                  </button>
                  <span>{i.quantity}</span>
                  <button
                    aria-label="Increase"
                    onClick={() => update(j, i.quantity + 1)}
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
      <div className="announcement">
        <span>
          {content["announcement_" + lang] || "GRAM BAZAAR — RAJSHAHI"}
        </span>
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
      <main>
        {error ? (
          <div className="empty error">
            {error}
            <p>Run npm run setup to initialize the database.</p>
          </div>
        ) : !data ? (
          <div className="loading">
            <div />
            <div />
            <div />
          </div>
        ) : (
          <>
            {slug === "" && (
              <>
                <section className="hero">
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
                      <Link className="button" href={href("category/jaggery")}>
                        {t(
                          "গুড়ের সংগ্রহ দেখুন",
                          "Explore the winter collection",
                        )}
                        <ArrowUpRight size={19} />
                      </Link>
                      <Link className="underline-link" href={href("about")}>
                        {t("আমাদের গল্প", "Our story")}
                        <ArrowRight size={17} />
                      </Link>
                    </div>
                    <div className="hero-notes">
                      <span>
                        <MapPin size={15} />
                        {t("রাজশাহী, বাংলাদেশ", "Rooted in Rajshahi")}
                      </span>
                      <span>
                        <Package size={15} />
                        {t("ওজন বেছে অর্ডার", "Choose your own pack")}
                      </span>
                    </div>
                  </div>
                  <div className="hero-art">
                    <img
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
                      THE TASTE
                      <br />
                      <b>of tradition</b>
                      <br />
                      বাংলার স্বাদ
                    </div>
                    <div className="art-caption">
                      <span>
                        01 / {t("পাটালি খেজুরের গুড়", "PATALI JAGGERY")}
                      </span>
                      <span>
                        {imageLabel(heroImage, content.hero_image)}
                      </span>
                    </div>
                  </div>
                </section>
                <div className="trust-strip">
                  {[
                    [Leaf, t("ঋতুভিত্তিক সংগ্রহ", "Seasonal selections")],
                    [MapPin, t("রাজশাহীভিত্তিক উদ্যোগ", "From Rajshahi")],
                    [Truck, t("হোম ও হাব ডেলিভারি", "Home & hub delivery")],
                    [ShieldCheck, t("ক্যাশ অন ডেলিভারি", "Cash on delivery")],
                  ].map(([Icon, label]: any, i) => (
                    <span key={i}>
                      <Icon size={22} />
                      {label}
                    </span>
                  ))}
                </div>
                <section className="section">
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
                      <img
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
                        {imageLabel(jaggeryImage, content.story_image)}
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
                      <img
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
                        {imageLabel(mangoImage, content.mango_image)}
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
                </section>
                <section className="section">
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
                  <div className="product-grid">
                    {products
                      .filter((p: any) => p.status === "active")
                      .map((p: any) => (
                        <Card p={p} key={p.id} />
                      ))}
                  </div>
                </section>
                <section className="story">
                  <div className="story-image">
                    <img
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
                      {t(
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
                      placeholder={t(
                        "পণ্য খুঁজুন…",
                        "Find something delicious…",
                      )}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <select
                    aria-label="Category"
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
                    aria-label="Sort"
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
                <div className="product-grid">
                  {products
                    .filter((p: any) => {
                      const cat = slug.startsWith("category/")
                        ? slug.split("/")[1]
                        : category;
                      return (
                        (cat === "all" || p.category === cat) &&
                        (!available || isProductPurchaseEligible(p)) &&
                        (p.en + " " + p.bn)
                          .toLowerCase()
                          .includes(search.toLowerCase()) &&
                        (slug !== "wishlist" || wishlist.includes(p.id))
                      );
                    })
                    .sort((a: any, b: any) =>
                      sort === "low"
                        ? a.price - b.price
                        : sort === "high"
                          ? b.price - a.price
                          : Number(b.featured) - Number(a.featured),
                    )
                    .map((p: any) => (
                      <Card key={p.id} p={p} />
                    ))}
                </div>
              </section>
            )}
            {slug.startsWith("products/") && (
              <Product
                p={products.find((p: any) => p.id === slug.split("/")[1])}
                add={add}
                t={t}
                lang={lang}
                href={href}
              />
            )}
            {slug === "cart" && (
              <section className="section narrow">{bag}</section>
            )}
            {slug === "checkout" && (
              <Checkout
                data={data}
                lines={lines}
                subtotal={subtotal}
                savedAddresses={user?.addresses || []}
                t={t}
                lang={lang}
                onDone={() => setCart([])}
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
                    <p>Rajshahi, Bangladesh</p>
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
      </main>
      <footer>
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
                "ঋতুর সাথে, মাটির কাছে।\nরাজশাহী থেকে বাংলার আপন স্বাদ।",
                "Seasonal by nature. Bengali at heart.\nA taste of home, from Rajshahi.",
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
            <span>Rajshahi, Bangladesh</span>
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
            <Link href={href("terms")}>{t("শর্তাবলি", "Terms")}</Link>
          </div>
        </div>
      </footer>
      {drawer && (
        <div className="overlay" onClick={() => setDrawer(false)}>
          <aside
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              autoFocus
              aria-label="Close bag"
              className="close"
              onClick={() => setDrawer(false)}
            >
              <X />
            </button>
            {bag}
            <Link className="underline-link" href={href("cart")}>
              {t("ব্যাগের পাতা দেখুন", "View full bag")}
            </Link>
          </aside>
        </div>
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
