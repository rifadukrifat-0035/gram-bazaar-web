"use client";

import { Sparkles } from "lucide-react";

export default function ProductIllustrationPreview({
  category,
  lang,
}: {
  category: string;
  lang: "bn" | "en";
}) {
  if (!["mango", "jaggery"].includes(category)) return null;
  const bn = lang === "bn";
  const mango = category === "mango";
  return (
    <details className="illustrative-preview">
      <summary>
        <span>
          <Sparkles size={16} aria-hidden="true" />
          {bn ? "ইলাস্ট্রেটিভ প্রিভিউ দেখুন" : "Explore illustrative preview"}
        </span>
        <small>{bn ? "ডেমো মিডিয়া" : "Demo media"}</small>
      </summary>
      <div className={"illustrative-stage " + (mango ? "mango-stage" : "jaggery-stage")}>
        <div className="illustrative-object" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div>
          <p className="eyebrow">
            {bn ? "ইলাস্ট্রেশন · বাস্তব পণ্যের ছবি নয়" : "ILLUSTRATION · NOT ACTUAL PRODUCT PHOTOGRAPHY"}
          </p>
          <h2>
            {mango
              ? bn
                ? "আমের একটি ধারণামূলক ভিজ্যুয়াল"
                : "A conceptual mango study"
              : bn
                ? "গুড়ের টেক্সচারের ধারণামূলক ভিজ্যুয়াল"
                : "A conceptual jaggery texture study"}
          </h2>
          <p>
            {bn
              ? "এই অ্যানিমেটেড ভিজ্যুয়ালটি শুধু ইন্টারফেস প্রদর্শনের জন্য। এটি বিক্রেতার আসল স্টক, আকার, রং, সতেজতা বা গুণমানের প্রমাণ নয়।"
              : "This animated visual demonstrates the interface only. It does not represent the merchant's actual stock, size, colour, freshness or quality."}
          </p>
        </div>
      </div>
    </details>
  );
}
