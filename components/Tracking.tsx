"use client";

import { useEffect, useState } from "react";
import { stateLabel, orderReviewLabel } from "@/lib/locale";
import { Timeline } from "./Timeline";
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
  useEffect(() => {
    try {
      const last = JSON.parse(
        sessionStorage.getItem("gram-last-order") || "null",
      );
      if (last) {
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
          <Timeline history={order.history} lang={lang} />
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
