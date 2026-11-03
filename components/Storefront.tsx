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
  Phone,
  ChevronDown,
} from "lucide-react";
import Admin from "./Admin";
import {stateLabel} from "@/lib/locale";
import { randomId } from "@/lib/browser-id";
import { shippingFee } from "@/lib/domain";
import { Timeline } from "./Timeline";
import { api, money } from "./client";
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
    const live = p.status === "active" && p.stock >= weight;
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
                      src={content.hero_image || "/jaggery.svg"}
                      alt={t(
                        "পাটালি গুড়ের নমুনা চিত্র",
                        "Original illustration of patali jaggery",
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
                      <span>{t("নমুনা চিত্র", "ILLUSTRATION")}</span>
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
                      <img src={content.story_image || "/liquid.svg"} alt="" />
                      <div>
                        <p>{t("শীতের সংগ্রহ", "THE WINTER COLLECTION")}</p>
                        <h3>{t("খেজুরের গুড়", "Date palm jaggery")}</h3>
                        <span>
                          {t(
                            "ঐতিহ্যের মিষ্টি ছোঁয়া",
                            "The warmth of a Bengali winter",
                          )}
                          <ArrowUpRight />
                        </span>
                      </div>
                    </Link>
                    <Link
                      className="category-card mango"
                      href={href("category/mango")}
                    >
                      <img src={content.mango_image || "/mango.svg"} alt="" />
                      <div>
                        <p>{t("গ্রীষ্মের অপেক্ষায়", "COMING IN SUMMER")}</p>
                        <h3>{t("মৌসুমি আম", "Mango season")}</h3>
                        <span>
                          {t(
                            "মৌসুম ফিরুক, স্বাদ ফিরুক",
                            "Good things take their season",
                          )}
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
                      src={content.story_image || "/liquid.svg"}
                      alt={t(
                        "খেজুরের গুড়ের নমুনা চিত্র",
                        "Illustrated date palm jaggery",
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
                      setCategory(e.target.value);
                      router.push(href("shop"));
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
                        (!available ||
                          (p.status === "active" && p.stock > 0)) &&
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
                    alt="Original product illustration"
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
function Product({ p, add, t, lang, href }: any) {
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
        <p className="lead">{p["description_" + lang]}</p>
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
function Checkout({ data, lines, subtotal, savedAddresses, t, lang, onDone }: any) {
  const [form, setForm] = useState<any>({
      name: "",
      phone: "",
      email: "",
      division: "Rajshahi",
      district: "",
      upazila: "",
      address: "",
      hub: "",
      notes: "",
    }),
    [method, setMethod] = useState("home"),
    [accepted, setAccepted] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [result, setResult] = useState<any>(null),
    [identity, setIdentity] = useState<any>(null);
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem("gram-checkout") || "null");
      if (d) {
        setForm(d.form);
        setMethod(d.method);
      }
      const saved = JSON.parse(
        sessionStorage.getItem("gram-attempt") || "null",
      );
      setIdentity(
        saved || {
          key: randomId(),
          token: randomId() + randomId(),
        },
      );
    } catch {
      setIdentity({
        key: randomId(),
        token: randomId() + randomId(),
      });
    }
  }, []);
  useEffect(() => {
    sessionStorage.setItem("gram-checkout", JSON.stringify({ form, method }));
  }, [form, method]);
  const grams = lines.reduce(
    (s: number, i: any) => s + i.weight * i.quantity,
    0,
  );
  const fee = data.shipping[method]?.enabled ? shippingFee(data.shipping, method, grams, form.district) : 0;
  async function submit(e: any) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      sessionStorage.setItem("gram-attempt", JSON.stringify(identity));
      const r = await api("orders", {
        ...identity,
        items: lines.map(({ id, weight, quantity }: any) => ({
          id,
          weight,
          quantity,
        })),
        customer: form,
        method,
        accepted,
        expectedTotal:subtotal+fee,
        analyticsSession:localStorage.getItem("gram-consent")==="yes"?(sessionStorage.getItem("gram-analytics")||undefined):undefined,
      });
      setResult({ ...r, token: identity.token });
      sessionStorage.setItem("gram-last-order",JSON.stringify({id:r.id,token:identity.token}));
      sessionStorage.removeItem("gram-checkout");
      sessionStorage.removeItem("gram-attempt");
      onDone();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (result)
    return (
      <section className="section narrow confirmation">
        <Check size={46} />
        <p className="eyebrow">
          {t("পরীক্ষামূলক অর্ডার গ্রহণ করা হয়েছে", "TEST ORDER RECEIVED")}
        </p>
        <h1>{t("ধন্যবাদ!", "Thank you!")}</h1>
        <h2>{result.id}</h2><Link className="underline-link" href={"/"+lang+"/tracking"}>{t("অর্ডারের অগ্রগতি দেখুন","Track this order")} →</Link>
        <p>
          {t(
            "অর্ডার দেখতে এই গোপন ট্র্যাকিং কোড সংরক্ষণ করুন।",
            "Save this private tracking code to view your order.",
          )}
        </p>
        <code className="token">{result.token}</code>
        <p>{money(result.total)} · COD</p>
        <button
          className="button"
          onClick={() =>
            navigator.clipboard.writeText(result.id + "\n" + result.token)
          }
        >
          {t("কোড কপি করুন", "Copy reference & code")}
        </button>
      </section>
    );
  if (!lines.length)
    return (
      <section className="empty">
        <h2>{t("ব্যাগে পণ্য যোগ করুন", "Add a product to get started")}</h2>
      </section>
    );
  const labels: any = {
    name: t("পূর্ণ নাম", "Full name"),
    phone: t("মোবাইল নম্বর", "Mobile number"),
    alternative: t("বিকল্প নম্বর (ঐচ্ছিক)","Alternative phone (optional)"),
    area: t("এলাকা (ঐচ্ছিক)","Local area (optional)"),
    email: t("ইমেইল (ঐচ্ছিক)", "Email (optional)"),
    district: t("জেলা", "District"),
    upazila: t("উপজেলা / থানা", "Upazila / thana"),
    address: t("বাড়ি, রাস্তা ও এলাকার ঠিকানা", "House, street & neighbourhood"),
    notes: t("ডেলিভারি নির্দেশনা (ঐচ্ছিক)", "Delivery instructions (optional)"),
  };
  return (
    <section className="section">
      <p className="eyebrow">
        {t("ব্যাগ → ডেলিভারি → নিশ্চিতকরণ", "BAG → DELIVERY → CONFIRMATION")}
      </p>
      <h1>{t("অর্ডার সম্পন্ন করুন", "A few details, then you’re done.")}</h1>
      <form className="checkout-grid" onSubmit={submit}>
        <div className="panel">
          <h2>01 · {t("আপনার তথ্য", "Your details")}</h2>
          <div className="form-grid">
            {["name", "phone", "alternative", "email"].map((k) => (
              <label key={k}>
                {labels[k]}
                <input
                  required={["name","phone"].includes(k)}
                  type={
                    k === "email" ? "email" : k === "phone" ? "tel" : "text"
                  }
                  value={form[k] || ""}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <h2>02 · {t("ডেলিভারি", "Delivery")}</h2>
          {savedAddresses?.length>0 && <label>{t("সংরক্ষিত ঠিকানা ব্যবহার করুন","Use a saved address")}<select defaultValue="" onChange={e=>setForm({...form,address:e.target.value})}><option value="">{t("বেছে নিন","Choose an address")}</option>{savedAddresses.map((a:string,i:number)=><option key={i}>{a}</option>)}</select></label>}
          <div className="pills">
            {["home", "hub"]
              .filter((m) => data.shipping[m].enabled)
              .map((m) => (
                <button
                  type="button"
                  className={method === m ? "active" : ""}
                  key={m}
                  onClick={() => setMethod(m)}
                >
                  {m === "home"
                    ? t("হোম ডেলিভারি", "Home delivery")
                    : t("হাব থেকে সংগ্রহ", "Hub pickup")}
                </button>
              ))}
          </div>
          <div className="form-grid">
            <label>
              {t("বিভাগ", "Division")}
              <select
                value={form.division}
                onChange={(e) =>
                  setForm({ ...form, division: e.target.value, district: "" })
                }
              >
                {[
                  "Barishal",
                  "Chattogram",
                  "Dhaka",
                  "Khulna",
                  "Mymensingh",
                  "Rajshahi",
                  "Rangpur",
                  "Sylhet",
                ].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            {["district", "upazila", "area"].map((k) => (
              <label key={k}>
                {labels[k]}
                <input
                  required={k !== "area"}
                  value={form[k] || ""}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </label>
            ))}
            {method === "home" ? (
              <label className="span2">
                {labels.address}
                <textarea
                  required
                  minLength={8}
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                />
              </label>
            ) : (
              <label className="span2">
                {t("সংগ্রহের হাব (নমুনা)", "Pickup hub (demo)")}
                <select
                  required
                  value={form.hub}
                  onChange={(e) => setForm({ ...form, hub: e.target.value })}
                >
                  <option value="">{t("হাব বেছে নিন", "Choose a hub")}</option>
                  {data.shipping.hubs.map((h: string) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="span2">
              {labels.notes}
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </label>
          </div>
          <h2>03 · {t("পেমেন্ট", "Payment")}</h2>
          <p className="payment">
            <ShieldCheck size={22} />
            {t(
              "ক্যাশ অন ডেলিভারি · পণ্য হাতে পেয়ে মূল্য দিন",
              "Cash on delivery · Pay when you receive",
            )}
          </p>
        </div>
        <aside className="panel order-summary">
          <h2>{t("অর্ডারের সারসংক্ষেপ", "Your order")}</h2>
          {lines.map((i: any) => (
            <div className="summary-line" key={i.id + i.weight}>
              <img src={i.p?.image} alt="" />
              <span>
                {i.p?.[lang]}
                <small>
                  {i.weight / 1000} kg × {i.quantity}
                </small>
              </span>
              <b>{money(((i.p?.price || 0) * i.weight * i.quantity) / 1000)}</b>
            </div>
          ))}
          <div className="total">
            <span>{t("পণ্যের মূল্য", "Subtotal")}</span>
            <b>{money(subtotal)}</b>
          </div>
          <div className="total">
            <span>{t("ডেলিভারি", "Delivery")}</span>
            <b>{money(fee)}</b>
          </div>
          <div className="total final">
            <span>{t("সর্বমোট", "Total")}</span>
            <b>{money(subtotal + fee)}</b>
          </div>
          <label className="check policy-check">
            <input
              type="checkbox"
              required
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            <span>
              {t(
                "আমি নমুনা অর্ডার এবং",
                "I understand this is a test order and accept the",
              )}{" "}
              <Link href={"/" + lang + "/terms"}>{t("শর্তাবলি", "terms")}</Link>{" "}
              {t("ও", "and")}{" "}
              <Link href={"/" + lang + "/privacy"}>
                {t("গোপনীয়তা নীতি", "privacy policy")}
              </Link>{" "}
              {t("মেনে নিচ্ছি।", ".")}
            </span>
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button full" disabled={busy || !identity || !data.shipping[method]?.enabled}>
            {busy
              ? t("জমা হচ্ছে…", "Submitting…")
              : t("অর্ডার নিশ্চিত করুন", "Place test order")}
            <ArrowRight size={18} />
          </button>
          <small>
            {t(
              "চূড়ান্ত দাম ও স্টক সার্ভারে যাচাই হবে।",
              "Final pricing and availability are verified by the server.",
            )}
          </small>
        </aside>
      </form>
    </section>
  );
}
function Tracking({ t,lang }: any) {
  const [id, setId] = useState(""),
    [token, setToken] = useState(""),
    [order, setOrder] = useState<any>(null),
    [error, setError] = useState("");
  useEffect(()=>{try{const last=JSON.parse(sessionStorage.getItem("gram-last-order")||"null");if(last){setId(last.id);setToken(last.token);}}catch{}},[]);
  return (
    <section className="section narrow">
      <p className="eyebrow">GRAM BAZAAR</p>
      <h1>{t("আপনার অর্ডার কোথায়?", "Follow your order")}</h1>
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            setOrder(await api("track", { id, token }));
            setError("");
          } catch (e: any) {
            setError(e.message);
            setOrder(null);
          }
        }}
      >
        <label>
          {t("অর্ডার নম্বর", "Order reference")}
          <input
            required
            value={id}
            onChange={(e) => setId(e.target.value.toUpperCase())}
            placeholder="GB-…"
          />
        </label>
        <label>
          {t("গোপন ট্র্যাকিং কোড", "Private tracking code")}
          <input
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </label>
        <button className="button">{t("অর্ডার দেখুন", "Find my order")}</button>
        {error && <p className="error">{error}</p>}
      </form>
      {order && (
        <div className="panel">
          <h2>{order.id}</h2>
          <p>
            {money(order.total)} · {stateLabel(order.payment,lang)}
          </p>
          <Timeline history={order.history} lang={lang} />
          {order.shipment.reference && (
            <p>
              {order.shipment.courier}: {order.shipment.reference}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
function Account({ user, setUser, t, lang, href }: any) {
  const [register, setRegister] = useState(false),
    [error, setError] = useState(""),
    [account, setAccount] = useState<any>(null),
    [address, setAddress] = useState("");
  useEffect(() => {
    if (user)
      api("account")
        .then(setAccount)
        .catch((e) => setError(e.message));
  }, [user]);
  return (
    <section className="section narrow">
      <h1>
        {user
          ? t("স্বাগতম, ", "Welcome, ") + user.name
          : t("আপনার অ্যাকাউন্ট", "Your account")}
      </h1>
      {!user ? (
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            try {
              const d = await api(
                "auth/" + (register ? "register" : "login"),
                f,
              );
              setUser(d.user);
              setError("");
            } catch (e: any) {
              setError(e.message);
            }
          }}
        >
          {register && (
            <label>
              {t("নাম", "Name")}
              <input name="name" required />
            </label>
          )}
          <label>
            {t("ইমেইল", "Email")}
            <input type="email" name="email" required />
          </label>
          <label>
            {t("পাসওয়ার্ড (অন্তত ১০ অক্ষর)", "Password (10+ characters)")}
            <input type="password" name="password" minLength={10} required />
          </label>
          <button className="button">
            {register
              ? t("অ্যাকাউন্ট খুলুন", "Create account")
              : t("লগইন", "Sign in")}
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => setRegister(!register)}
          >
            {register
              ? t("আগেই অ্যাকাউন্ট আছে", "Already have an account")
              : t("নতুন অ্যাকাউন্ট খুলুন", "Create an account")}
          </button>
          <p className="subtle">
            {t(
              "অ্যাকাউন্ট ছাড়াও অর্ডার করতে পারবেন। পাসওয়ার্ড রিসেট ইমেইল এখনও সংযুক্ত নয়।",
              "Guest checkout is always available. Password reset email is not connected yet.",
            )}
          </p>
        </form>
      ) : (
        <>
          <button
            className="text-button"
            onClick={async () => {
              await api("auth/logout", {});
              setUser(null);
              setAccount(null);
            }}
          >
            {t("লগআউট", "Sign out")}
          </button>
          <h2>{t("আমার অর্ডার", "My orders")}</h2>
          {account?.orders.length === 0 && (
            <p>{t("এখনও কোনো অর্ডার নেই।", "No orders yet.")}</p>
          )}
          {account?.orders.map((o: any) => (
            <details className="panel" key={o.id}>
              <summary>
                {o.id} · {money(o.total)} · {stateLabel(o.status,lang)}
              </summary>
              <Timeline history={o.history} lang={lang} />
              {o.status==="delivered" && <form onSubmit={async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));try{await api("account/review",{order:o.id,product:f.product,rating:Number(f.rating),message:f.message});setError(t("মতামত পর্যালোচনার জন্য জমা হয়েছে।","Review submitted for moderation."));}catch(e:any){setError(e.message)}}}><label>{t("পণ্য","Product")}<select name="product">{o.items.map((i:any)=><option key={i.id} value={i.id}>{i[lang]}</option>)}</select></label><label>{t("মূল্যায়ন","Rating")}<select name="rating">{[5,4,3,2,1].map(n=><option key={n}>{n}</option>)}</select></label><label>{t("মতামত","Review")}<textarea name="message" minLength={3} maxLength={1000} required/></label><button className="button">{t("জমা দিন","Submit review")}</button></form>}

            </details>
          ))}
          <button className="text-button" onClick={async()=>{await api("account/preferences",{language:lang});setError(t("ভাষার পছন্দ সংরক্ষিত হয়েছে।","Language preference saved."))}}>{t("বাংলা পছন্দের ভাষা হিসেবে রাখুন","Save English as my preferred language")}</button>
          <h2>{t("সংরক্ষিত ঠিকানা", "Saved addresses")}</h2>
          {account?.user.addresses.map((a: string, i: number) => (
            <div className="panel" key={i}>
              {a}
              <button
                className="text-button"
                onClick={async () => {
                  await api("account", {
                    addresses: account.user.addresses.filter(
                      (_: any, j: number) => j !== i,
                    ),
                  });
                  setAccount(await api("account"));
                }}
              >
                {t("মুছুন", "Remove")}
              </button>
            </div>
          ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api("account", {
                  addresses: [...(account?.user.addresses || []), address],
                });
                setAccount(await api("account"));
                setAddress("");
              } catch (e: any) {
                setError(e.message);
              }
            }}
          >
            <textarea
              required
              placeholder={t("নতুন ঠিকানা", "New address")}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <button className="button">
              {t("ঠিকানা সংরক্ষণ", "Save address")}
            </button>
          </form>
          <Link href={href("shop")}>
            {t("পণ্য দেখুন", "Continue shopping")} →
          </Link>
        </>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
