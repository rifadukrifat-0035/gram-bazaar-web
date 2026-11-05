"use client";

import { useCallback, useState } from "react";
import { api, ApiError } from "../client";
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
  onSave: (content: Content, expectedContent: Content) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Content>(() => ({ ...initialContent }));
  const [saved, setSaved] = useState<Content>(() => ({ ...initialContent }));
  const [busyFields, setBusyFields] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [confirmReload, setConfirmReload] = useState(false);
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
        if (busy || saving || conflict) return;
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
          await onSave(snapshot, saved);
          setSaved(snapshot);
          setMessage("Website content saved.");
        } catch (error) {
          if (error instanceof ApiError && error.status === 409) {
            setConflict(true);
            setMessage(
              "Conflict: website content changed on the server. Your draft is preserved. Reload current content and reconcile before saving.",
            );
          } else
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
      <fieldset className="cms-content-fields" disabled={reloading}>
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
                    setDraft((content) => ({
                      ...content,
                      [key]: e.target.value,
                    }))
                  }
                />
              </label>
            ))}
        </div>
      </fieldset>
      <button className="button" disabled={busy || saving || conflict}>
        Save website content
      </button>
      {conflict && (
        <>
          <button
            type="button"
            disabled={busy || saving}
            onClick={() => setConfirmReload(true)}
          >
            Reload current server content
          </button>
          {confirmReload && (
            <section aria-label="Confirm content reload">
              <p>
                This will discard your local draft. Copy any changes you want to
                reapply before continuing.
              </p>
              <button type="button" onClick={() => setConfirmReload(false)}>
                Keep editing draft
              </button>
              <button
                type="button"
                disabled={busy || saving}
                onClick={async () => {
                  setSaving(true);
                  setReloading(true);
                  try {
                    const latest = (await api("catalog")).content as Content;
                    setDraft({ ...latest });
                    setSaved({ ...latest });
                    setConflict(false);
                    setConfirmReload(false);
                    setMessage(
                      "Current server content loaded. Reapply your changes before saving.",
                    );
                  } catch {
                    setMessage(
                      "Current content could not load. Your draft is preserved.",
                    );
                  } finally {
                    setSaving(false);
                    setReloading(false);
                  }
                }}
              >
                Discard local draft and reload
              </button>
            </section>
          )}
        </>
      )}
      <p role="status" aria-live="polite">
        {saving ? "Saving website content…" : message}
      </p>
    </form>
  );
}
