"use client";

import { useEffect, useId, useRef, useState } from "react";
import MediaLibrary from "./MediaLibrary";
import { api } from "../client";
import { validImageReference } from "@/lib/product-image";

function Preview({ src, alt }: { src: string; alt: string }) {
  const [state, setState] = useState("loading");
  return (
    <div className="product-image-preview">
      <img
        src={src}
        aria-busy={state === "loading"}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={(e) =>
          setState(e.currentTarget.naturalWidth > 0 ? "loaded" : "error")
        }
        onError={() => setState("error")}
      />
      <p role="status" aria-live="polite">
        {state === "loading"
          ? "Loading image preview…"
          : state === "loaded"
            ? "Image preview loaded."
            : "Image preview could not load. Check the image reference."}
      </p>
    </div>
  );
}

export default function ProductImageEditor({
  value,
  onChange,
  onBusyChange,
  canBrowse = false,
  name = "image",
  label = "Image path or HTTPS URL",
  previewAlt = "Product image preview",
  saveTarget = "the product",
  required = true,
  uploadLabel = "Upload product photograph (PNG/JPEG/WebP, max 2 MB)",
}: {
  uploadLabel?: string;
  name?: string;
  label?: string;
  previewAlt?: string;
  saveTarget?: "the product" | "website content";
  required?: boolean;
  canBrowse?: boolean;
  value: string;
  onChange: (value: string) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const helpId = useId();
  const [libraryOpen, setLibraryOpen] = useState(false);
  const libraryButton = useRef<HTMLButtonElement>(null);
  const [local, setLocal] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
      onBusyChange(false);
    },
    [onBusyChange],
  );
  useEffect(
    () => () => {
      if (local) URL.revokeObjectURL(local);
    },
    [local],
  );
  const src = local || (validImageReference(value) ? value : "");
  return (
    <div className="product-image-editor">
      <label>
        {label}
        <input
          name={name}
          value={value}
          required={required}
          disabled={busy}
          aria-describedby={helpId}
          onChange={(e) => {
            onChange(e.target.value);
            setMessage("");
          }}
        />
      </label>
      <p id={helpId} className="subtle">
        Use a public path or HTTPS image URL. Save {saveTarget} to persist the
        image reference. Previewing or uploading alone does not persist this
        reference.
      </p>
      {src ? (
        <Preview key={src} src={src} alt={previewAlt} />
      ) : (
        <p role="status">
          {value
            ? "Enter a valid public path or HTTPS image URL to preview."
            : "No image selected."}
        </p>
      )}
      <label>
        {uploadLabel}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-describedby={`${helpId}-upload`}
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (
              file.size > 2000000 ||
              !["image/png", "image/jpeg", "image/webp"].includes(file.type)
            ) {
              setMessage(
                "Upload failed: choose PNG, JPEG or WebP up to 2 MB. Existing image reference preserved.",
              );
              return;
            }
            const id = ++request.current;
            setLocal(URL.createObjectURL(file));
            setBusy(true);
            onBusyChange(true);
            setMessage("Uploading image…");
            try {
              const data = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () =>
                  resolve(String(reader.result).split(",")[1]);
                reader.onerror = () =>
                  reject(new Error("File could not be read"));
                reader.readAsDataURL(file);
              });
              const result = await api("admin/media", { data });
              if (id !== request.current) return;
              if (!/^\/api\/media\/[^/?#]+$/.test(result.url))
                throw new Error("Invalid media response");
              onChange(result.url);
              setMessage(`Photo uploaded. Save ${saveTarget} to apply it.`);
            } catch {
              if (id === request.current)
                setMessage(
                  "Upload failed. Existing image reference preserved. Try again.",
                );
            } finally {
              if (id === request.current) {
                setLocal("");
                setBusy(false);
                onBusyChange(false);
              }
            }
          }}
        />
      </label>
      <p id={`${helpId}-upload`} className="subtle">
        Still PNG/JPEG/WebP, up to 2 MB and 16 megapixels. Private image
        metadata is removed. / স্থির ছবি দিন, সর্বোচ্চ ২ MB ও ১৬ মেগাপিক্সেল।
        ব্যক্তিগত মেটাডেটা সরানো হয়।
      </p>
      {canBrowse && (
        <>
          <button
            type="button"
            ref={libraryButton}
            disabled={busy}
            aria-expanded={libraryOpen}
            onClick={() => setLibraryOpen((open) => !open)}
          >
            {libraryOpen ? "Close media library" : "Choose from media library"}
          </button>
          {libraryOpen && (
            <MediaLibrary
              onSelect={(url) => {
                onChange(url);
                setMessage(`Image selected. Save ${saveTarget} to apply it.`);
                setLibraryOpen(false);
                libraryButton.current?.focus();
              }}
            />
          )}
        </>
      )}
      <p role="status" aria-live="polite">
        {message}
      </p>
    </div>
  );
}
