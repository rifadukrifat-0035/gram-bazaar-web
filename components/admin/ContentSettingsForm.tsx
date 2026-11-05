"use client";

import { useCallback, useState } from "react";
import ProductImageEditor from "./ProductImageEditor";
import {
  contentImageFields,
  invalidChangedContentImage,
} from "@/lib/content-images";

type Content = Record<string, string>;
type ImageKey = keyof typeof contentImageFields;

function ImageField({
  field,
  value,
  onChange,
  onBusy,
}: {
  field: ImageKey;
  value: string;
  onChange: (value: string) => void;
  onBusy: (field: string, busy: boolean) => void;
}) {
  // Stable callback: parent draft changes must not invalidate pending uploads.
  const busyChanged = useCallback(
    (busy: boolean) => onBusy(field, busy),
    [field, onBusy],
  );
  const label = contentImageFields[field];
  return (
    <section className="cms-image-field" aria-label={label}>
      <h3>{label}</h3>
      <ProductImageEditor
        uploadLabel={`Upload ${label.toLowerCase()} (PNG/JPEG/WebP, max 2 MB)`}
        name={field}
        label={`${label} path or HTTPS URL`}
        previewAlt={`${label} preview`}
        required={false}
        saveTarget="website content"
        value={value}
        onChange={onChange}
        onBusyChange={busyChanged}
        canBrowse
      />
    </section>
  );
}

export default function ContentSettingsForm({
  initialContent,
  onSave,
}: {
  initialContent: Content;
  onSave: (content: Content) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<Content>(() => ({ ...initialContent }));
  const [saved, setSaved] = useState<Content>(() => ({ ...initialContent }));
  const [busyFields, setBusyFields] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const busyChanged = useCallback((key: string, busy: boolean) => {
    setBusyFields((fields) => ({ ...fields, [key]: busy }));
  }, []);
  const busy = Object.values(busyFields).some(Boolean);
  const changed = Object.keys(draft).some((key) => draft[key] !== saved[key]);
  return (
    <form
      className="panel"
      aria-label="Storefront content & translations"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || saving) return;
        if (invalidChangedContentImage(draft, saved)) {
          setMessage(
            "Changed image fields require a valid public path or HTTPS URL.",
          );
          return;
        }
        const snapshot = { ...draft };
        setSaving(true);
        setMessage("");
        try {
          if (await onSave(snapshot)) {
            setSaved(snapshot);
            setMessage("Website content saved.");
          } else
            setMessage(
              "Website content could not save. Your draft is preserved.",
            );
        } catch {
          setMessage(
            "Website content could not save. Your draft is preserved.",
          );
        } finally {
          setSaving(false);
        }
      }}
    >
      <h2>Storefront content & translations</h2>
      <p role="status">
        {changed
          ? "Unsaved website content changes."
          : "No unsaved website content changes."}
      </p>
      <p className="subtle">
        Image selection, previews and uploads do not change the live storefront
        until you save website content. Other content fields are preserved.
      </p>
      <div className="cms-images">
        {(Object.keys(contentImageFields) as ImageKey[]).map((key) => (
          <ImageField
            key={key}
            field={key}
            value={draft[key] ?? ""}
            onChange={(value) =>
              setDraft((content) => ({ ...content, [key]: value }))
            }
            onBusy={busyChanged}
          />
        ))}
      </div>
      <div className="form-grid">
        {Object.entries(draft)
          .filter(([key]) => !Object.hasOwn(contentImageFields, key))
          .map(([key, value]) => (
            <label key={key}>
              {key.replaceAll("_", " ")}
              <textarea
                name={key}
                value={value}
                onChange={(e) =>
                  setDraft((content) => ({ ...content, [key]: e.target.value }))
                }
              />
            </label>
          ))}
      </div>
      <button className="button" disabled={busy || saving}>
        Save website content
      </button>
      <p role="status" aria-live="polite">
        {saving ? "Saving website content…" : message}
      </p>
    </form>
  );
}
