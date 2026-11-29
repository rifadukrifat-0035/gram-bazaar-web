"use client";

import { useEffect, useRef, useState } from "react";
import { stateLabel, orderReviewLabel } from "@/lib/locale";
import { OrderTracking } from "./OrderTracking";
import { api, money } from "./client";
import type { Language, Translator } from "./storefront-types";

interface TrackingProps {
  t: Translator;
  lang: Language;
}

export default function Tracking({ t, lang }: TrackingProps) {
  const [id, setId] = useState(""),
    [token, setToken] = useState(""),
    [order, setOrder] = useState<any>(null),
    [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const active = useRef(true),
    admission = useRef(false),
    requestVersion = useRef(0);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      requestVersion.current++;
    };
  }, []);
  const changed = () => {
    requestVersion.current++;
    setOrder(null);
    setError("");
  };
  useEffect(() => {
    try {
      const last = JSON.parse(
        sessionStorage.getItem("gram-last-order") || "null",
      );
      if (typeof last?.id === "string" && typeof last.token === "string") {
        setId(last.id);
        setToken(last.token);
      }
    } catch {}
  }, []);
  return (
    <section className="section narrow tracking-page">
      <p className="eyebrow">GRAM BAZAAR</p>
      <h1>{t("আপনার অর্ডার কোথায়?", "Follow your order")}</h1>
      <p className="lead">
        {t(
          "অর্ডার নম্বর ও গোপন কোড দিয়ে সর্বশেষ সংরক্ষিত অবস্থা দেখুন।",
          "Use your order reference and private code to see the latest recorded status.",
        )}
      </p>
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          if (admission.current) return;
          admission.current = true;
          setPending(true);
          setOrder(null);
          setError("");
          const version = ++requestVersion.current;
          try {
            const result = await api("track", { id, token });
            if (active.current && version === requestVersion.current)
              setOrder(result);
          } catch (e: any) {
            if (active.current && version === requestVersion.current)
              setError(e.message);
          } finally {
            admission.current = false;
            if (active.current) setPending(false);
          }
        }}
      >
        <label>
          {t("অর্ডার নম্বর", "Order reference")}
          <input
            required
            value={id}
            onChange={(e) => {
              changed();
              setId(e.target.value.toUpperCase());
            }}
            placeholder="GB-…"
          />
        </label>
        <label>
          {t("গোপন ট্র্যাকিং কোড", "Private tracking code")}
          <input
            required
            value={token}
            type="password"
            autoComplete="off"
            onChange={(e) => {
              changed();
              setToken(e.target.value);
            }}
          />
        </label>
        <button
          className="button"
          disabled={pending || !id.trim() || !token.trim()}
        >
          {t("অর্ডার দেখুন", "Find my order")}
        </button>
        {pending && (
          <p role="status">
            {t("অর্ডারের তথ্য দেখা হচ্ছে…", "Looking up your order…")}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      {order && (
        <div className="panel">
          <h2>{order.id}</h2>
          <p>
            {money(order.total)} · {stateLabel(order.payment, lang)}
          </p>
          <p role="status">{orderReviewLabel(order.review_status, lang)}</p>
          <OrderTracking tracking={order.tracking} lang={lang} />
          {order.shipment.reference && (
            <p>
              {t("হাতে নথিভুক্ত চালান", "Manually recorded shipment")} ·{" "}
              {order.shipment.courier}: {order.shipment.reference}
              {order.shipment.status && (
                <small>{stateLabel(order.shipment.status, lang)}</small>
              )}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
