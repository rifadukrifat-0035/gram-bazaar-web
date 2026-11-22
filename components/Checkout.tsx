"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import { randomId } from "@/lib/browser-id";
import { assertProductDelivery, shipmentGrams } from "@/lib/shipping-rules";
import { errorLabel } from "@/lib/locale";
import { shippingFee } from "@/lib/domain";
import { api, money } from "./client";
import type { CartLine, CheckoutData, SavedAddress, Translator } from "./storefront-types";

interface CheckoutForm {
  name: string;
  phone: string;
  email: string;
  division: string;
  district: string;
  upazila: string;
  area?: string;
  address: string;
  hub: string;
  notes: string;
  alternative?: string;
  [key: string]: string | undefined;
}

const divisions = [
  ["Barishal", "বরিশাল"],
  ["Chattogram", "চট্টগ্রাম"],
  ["Dhaka", "ঢাকা"],
  ["Khulna", "খুলনা"],
  ["Mymensingh", "ময়মনসিংহ"],
  ["Rajshahi", "রাজশাহী"],
  ["Rangpur", "রংপুর"],
  ["Sylhet", "সিলেট"],
] as const;

interface CheckoutProps {
  data: CheckoutData;
  lines: CartLine[];
  subtotal: number;
  savedAddresses: SavedAddress[];
  t: Translator;
  lang: "bn" | "en";
  onDone: () => void;
  bagReview?: React.ReactNode;
  canSubmit?: boolean;
}

export default function Checkout({
  data,
  lines,
  subtotal,
  savedAddresses,
  t,
  lang,
  onDone,
  bagReview,
  canSubmit = true,
}: CheckoutProps) {
  const confirmationHeading = useRef<HTMLHeadingElement>(null);
  const [copyMessage, setCopyMessage] = useState("");
  const [form, setForm] = useState<CheckoutForm>({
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
    [result, setResult] = useState<{ id: string; total: number; token: string } | null>(null),
    [identity, setIdentity] = useState<{ key: string; token: string } | null>(null);
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem("gram-checkout") || "null") as
        | { form: CheckoutForm; method: string }
        | null;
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
  useEffect(() => {
    if (!result) return;
    confirmationHeading.current?.focus({ preventScroll: true });
    confirmationHeading.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [result]);
  let fee = 0, deliveryError = "";
  try {
    const requireEvidence = data.requireMerchantFulfillmentEvidence === true;
    const needed = new Map<string, { id: string; grams: number; delivery_rules?: NonNullable<CartLine["p"]>["delivery_rules"] }>();
    let grams = 0;
    for (const line of lines) {
      const current = needed.get(line.id);
      const gross = shipmentGrams(line.p ?? { weights: [] }, line.weight, line.quantity, requireEvidence);
      grams += gross;
      needed.set(line.id, { id: line.id, grams: (current?.grams ?? 0) + gross, delivery_rules: line.p?.delivery_rules });
    }
    if (lines.length) {
      fee = shippingFee(data.shipping, method, grams, form.district, requireEvidence);
      assertProductDelivery([...needed.values()], method, form.district);
    }
  } catch(error:any) { deliveryError = errorLabel(error.message,lang); }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!identity || !canSubmit || deliveryError) return;
    const attempt = identity;
    setBusy(true);
    setError("");
    try {
      sessionStorage.setItem("gram-attempt", JSON.stringify(attempt));
      const r = (await api("orders", {
        ...attempt,
        locale: lang,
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
      })) as { id: string; total: number };
      setResult({ ...r, token: attempt.token });
      sessionStorage.setItem("gram-last-order",JSON.stringify({id:r.id,token:attempt.token}));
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
        <h1 ref={confirmationHeading} tabIndex={-1}>{t("ধন্যবাদ!", "Thank you!")}</h1>
        <h2>{result.id}</h2><Link className="underline-link" href={"/"+lang+"/tracking"}>{t("অর্ডারের অগ্রগতি দেখুন","Track this order")} →</Link>
        <p>
          {t(
            "অর্ডার দেখতে এই গোপন ট্র্যাকিং কোড সংরক্ষণ করুন।",
            "Save this private tracking code to view your order.",
          )}
        </p>
        <code className="token" tabIndex={0}>{result.token}</code>
        <p>{money(result.total)} · COD</p>
        <button
          className="button"
          onClick={async () => {
            try { await navigator.clipboard.writeText(result.id + "\n" + result.token); setCopyMessage(t("অর্ডার নম্বর ও কোড কপি হয়েছে।", "Reference and private code copied.")); }
            catch { setCopyMessage(t("কপি করা যায়নি। কোড নির্বাচন করে কপি করুন।", "Copy unavailable. Select and copy the private code.")); }
          }}
        >
          {t("কোড কপি করুন", "Copy reference & code")}
        </button>
        <p role="status">{copyMessage}</p>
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
    <section className="section checkout-page">
      <ol className="checkout-progress" aria-label={t("অর্ডারের ধাপ", "Checkout progress")}><li>{t("১. ব্যাগ", "1. Bag")}</li><li aria-current="step">{t("২. ডেলিভারি", "2. Delivery")}</li><li>{t("৩. নিশ্চিতকরণ", "3. Confirmation")}</li></ol>
      <p className="eyebrow">
        {t("ব্যাগ → ডেলিভারি → নিশ্চিতকরণ", "BAG → DELIVERY → CONFIRMATION")}
      </p>
      <h1>{t("অর্ডার সম্পন্ন করুন", "A few details, then you’re done.")}</h1>
      {bagReview}
      {deliveryError && <p className="error" role="status">{deliveryError}</p>}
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
          <p className="subtle">{t("জেলা ও উপজেলা নিজে লিখুন। তালিকা অনুমান করা হয় না; নির্বাচিত ঠিকানা পরে সম্পাদনা করতে পারবেন।", "Enter your district and upazila manually. Locations are not inferred; saved address text remains editable.")}</p>
          {savedAddresses?.length>0 && <label>{t("সংরক্ষিত ঠিকানা ব্যবহার করুন","Use a saved address")}<select value={savedAddresses.includes(form.address) ? form.address : ""} onChange={e=>{if(e.target.value)setForm({...form,address:e.target.value})}}><option value="">{t("বেছে নিন","Choose an address")}</option>{savedAddresses.map((a:string,i:number)=><option key={i}>{a}</option>)}</select></label>}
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
                {divisions.map(([value, bnLabel]) => (
                  <option key={value} value={value}>
                    {t(bnLabel, value)}
                  </option>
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
            <b>{deliveryError ? t("পাওয়া যায়নি", "Unavailable") : money(fee)}</b>
          </div>
          <div className="total final">
            <span>{t("সর্বমোট", "Total")}</span>
            <b>{deliveryError ? "—" : money(subtotal + fee)}</b>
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
          <button className="button full" disabled={!!deliveryError || !canSubmit || busy || !identity || !data.shipping[method]?.enabled}>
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
