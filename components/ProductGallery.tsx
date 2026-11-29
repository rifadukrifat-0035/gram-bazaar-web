"use client";
import { useCallback, useState } from "react";
import { productImageLabel } from "@/lib/product-image";
import type { GalleryImage } from "@/lib/gallery";

export default function ProductGallery({
  primary,
  gallery = [],
  name,
  lang,
}: {
  primary: string;
  gallery?: GalleryImage[];
  name: string;
  lang: "bn" | "en";
}) {
  const [selected, setSelected] = useState(0);
  const images = [{ url: primary, alt_bn: name, alt_en: name }, ...gallery];
  const active = selected < images.length ? selected : 0;
  const current = images[active];
  return (
    <div
      className="product-gallery"
      role="group"
      aria-label={
        lang === "bn" ? "পণ্যের ছবির গ্যালারি" : "Product image gallery"
      }
    >
      <p className="gallery-caption">
        {lang === "bn" ? "পণ্যের ছবি" : "A CLOSER LOOK"}{" "}
        <span>
          {active + 1} / {images.length}
        </span>
      </p>
      <SelectedImage key={current.url} image={current} lang={lang} />
      <small>{productImageLabel(current.url, lang)}</small>
      <a className="gallery-purchase-link" href="#product-purchase">
        {lang === "bn" ? "প্যাকেট বেছে নিন ↓" : "Choose your package ↓"}
      </a>
      {images.length > 1 && (
        <div
          className="gallery-thumbnails"
          role="group"
          aria-label={lang === "bn" ? "ছবি নির্বাচন" : "Image selection"}
        >
          {images.map((image, index) => (
            <button
              key={image.url}
              type="button"
              aria-pressed={index === active}
              aria-label={
                lang === "bn"
                  ? `ছবি দেখুন ${index + 1}`
                  : `Show image ${index + 1}`
              }
              onClick={() => setSelected(index)}
            >
              <img src={image.url} alt="" referrerPolicy="no-referrer" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function SelectedImage({
  image,
  lang,
}: {
  image: GalleryImage;
  lang: "bn" | "en";
}) {
  const [state, setState] = useState("loading");
  const [zoom, setZoom] = useState(false);
  const inspectImage = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete) setState(node.naturalWidth > 0 ? "loaded" : "error");
  }, []);
  return (
    <>
      <button
        type="button"
        className="zoom-image"
        aria-label={lang === "bn" ? "পণ্যের ছবি বড় করুন" : "Zoom product image"}
        aria-pressed={zoom}
        onClick={() => setZoom(!zoom)}
      >
        <img
          ref={inspectImage}
          src={image.url}
          alt={lang === "bn" ? image.alt_bn : image.alt_en}
          referrerPolicy="no-referrer"
          style={{ transform: zoom ? "scale(1.35)" : "" }}
          onLoad={() => setState("loaded")}
          onError={() => setState("error")}
        />
      </button>
      <p role="status" aria-live="polite">
        {state === "loading"
          ? lang === "bn"
            ? "ছবি লোড হচ্ছে…"
            : "Loading product image…"
          : state === "error"
            ? lang === "bn"
              ? "ছবি লোড করা যায়নি। অন্য ছবি নির্বাচন করুন।"
              : "Image could not load. Choose another image."
            : lang === "bn"
              ? "ছবি লোড হয়েছে।"
              : "Product image loaded."}
      </p>
    </>
  );
}
