"use client";
import { useState } from "react";
export default function EditorialImage({
  src,
  alt,
  lang,
  eager = false,
}: {
  src: string;
  alt: string;
  lang: "bn" | "en";
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      <img
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        onLoad={() => setFailed(false)}
      />
      {failed && (
        <span className="image-failure" role="status">
          {lang === "bn"
            ? "ছবি লোড করা যায়নি। পণ্যের তথ্য দেখতে পারবেন।"
            : "Image unavailable. Product information is still available."}
        </span>
      )}
    </>
  );
}
