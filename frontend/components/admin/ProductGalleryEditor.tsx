"use client";
import { useState } from "react";
import MediaLibrary from "./MediaLibrary";
import { galleryError, validGalleryReference, type GalleryImage } from "@/lib/gallery";

export default function ProductGalleryEditor({
  value,
  primary,
  onChange,
}: {
  value: GalleryImage[];
  primary: string;
  onChange: (images: GalleryImage[]) => void;
}) {
  const [picker, setPicker] = useState(false);
  const [feedback, setFeedback] = useState("");
  const add = (url = "") => {
    if (value.length < 8) onChange([...value, { url, alt_bn: "", alt_en: "" }]);
    setPicker(false);
  };
  const update = (index: number, field: keyof GalleryImage, text: string) =>
    onChange(
      value.map((item, i) => (i === index ? { ...item, [field]: text } : item)),
    );
  const move = (index: number, delta: number) => {
    const images = [...value];
    [images[index], images[index + delta]] = [
      images[index + delta],
      images[index],
    ];
    onChange(images);
    setFeedback(
      `Image moved to position ${index + delta + 1}. Save the product to persist gallery order.`,
    );
  };
  return (
    <section className="gallery-editor" aria-label="Additional product images">
      <h3>Additional product images</h3>
      <p>
        Primary image stays above. Add up to eight other images with Bengali and
        English alt text. Selection, removal and reordering are saved only with
        Save product. Removing a reference never deletes media.
      </p>
      {!value.length && <p>No additional images.</p>}
      {value.map((item, index) => (
        <fieldset key={index} className="gallery-editor-item">
          <legend>Gallery image {index + 1}</legend>
          <label>
            Image URL
            <input
              value={item.url}
              maxLength={1000}
              onChange={(e) => update(index, "url", e.target.value)}
            />
          </label>
          {validGalleryReference(item.url) && (
            <GalleryPreview key={item.url} url={item.url} />
          )}
          <label>
            Bengali alt text
            <input
              value={item.alt_bn}
              maxLength={250}
              lang="bn"
              onChange={(e) => update(index, "alt_bn", e.target.value)}
            />
          </label>
          <label>
            English alt text
            <input
              value={item.alt_en}
              maxLength={250}
              lang="en"
              onChange={(e) => update(index, "alt_en", e.target.value)}
            />
          </label>
          <div className="gallery-actions">
            <button
              type="button"
              disabled={!index}
              onClick={() => move(index, -1)}
            >
              Move up
            </button>
            <button
              type="button"
              disabled={index === value.length - 1}
              onClick={() => move(index, 1)}
            >
              Move down
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(value.filter((_, i) => i !== index));
                setFeedback(
                  "Reference removed from draft. Media file retained.",
                );
              }}
            >
              Remove gallery image
            </button>
          </div>
        </fieldset>
      ))}
      <p role="status">{galleryError(value, primary)}</p>
      <button type="button" disabled={value.length >= 8} onClick={() => add()}>
        Add image reference
      </button>
      <button
        type="button"
        disabled={value.length >= 8}
        aria-expanded={picker}
        onClick={() => setPicker(!picker)}
      >
        Choose gallery image from media library
      </button>
      {picker && <MediaLibrary onSelect={(url) => add(url)} />}
      <p role="status" aria-live="polite">
        {feedback}
      </p>
    </section>
  );
}
function GalleryPreview({ url }: { url: string }) {
  const [state, setState] = useState("Loading gallery preview…");
  return (
    <div className="product-image-preview">
      <img
        src={url}
        alt="Additional image preview"
        referrerPolicy="no-referrer"
        onLoad={() => setState("Gallery preview loaded.")}
        onError={() => setState("Gallery preview could not load.")}
      />
      <p role="status">{state}</p>
    </div>
  );
}
