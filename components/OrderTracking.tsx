"use client";
import { trackingLabel, type Tracking } from "@/lib/tracking";
import type { Language } from "./storefront-types";
export function OrderTracking({
  tracking,
  lang,
}: {
  tracking?: Tracking;
  lang: Language;
}) {
  const t = (bn: string, en: string) => (lang === "bn" ? bn : en);
  const date = (at: string) =>
    new Date(at).toLocaleString(lang === "bn" ? "bn-BD" : "en-BD", {
      timeZone: "Asia/Dhaka",
    });
  return (
    <section
      aria-label={t("অর্ডারের নথিভুক্ত অগ্রগতি", "Recorded order progress")}
      className="order-progress"
    >
      <h3>{t("অর্ডারের অগ্রগতি", "Order progress")}</h3>
      <p className="subtle">
        {t(
          "সংরক্ষিত আপডেট দেখানো হচ্ছে। এটি সরাসরি কুরিয়ার ট্র্যাকিং নয়।",
          "Recorded updates only. Live courier tracking is not connected.",
        )}
      </p>
      {tracking?.updatedAt && (
        <p>
          {t("সর্বশেষ নথিভুক্ত আপডেট", "Last recorded update")}:{" "}
          <time dateTime={tracking.updatedAt}>{date(tracking.updatedAt)}</time>
        </p>
      )}
      {tracking?.events.length ? (
        <ol
          className="timeline"
          aria-label={t("নথিভুক্ত ঘটনাবলি", "Recorded events")}
        >
          {tracking.events.map((event, index) => (
            <li
              key={`${index}:${event.at}`}
              aria-current={
                index === tracking.events.length - 1 ? "step" : undefined
              }
            >
              <b>{trackingLabel(event.stage, lang)}</b>
              <small>
                {event.source === "manual"
                  ? t(
                      "কর্মী হাতে নথিভুক্ত করেছেন",
                      "Manually recorded by staff",
                    )
                  : t("দোকানের অভ্যন্তরীণ আপডেট", "Internal store update")}
              </small>
              <time dateTime={event.at}>{date(event.at)}</time>
            </li>
          ))}
        </ol>
      ) : (
        <p>
          {t(
            "এই অর্ডারের সময়সহ কোনো আপডেট এখনও পাওয়া যায়নি।",
            "No dated updates are available for this order yet.",
          )}
        </p>
      )}
    </section>
  );
}
