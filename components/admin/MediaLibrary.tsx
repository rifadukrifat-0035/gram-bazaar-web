"use client";

import { useEffect, useId, useState } from "react";
import { api } from "../client";

type MediaItem = {
  id: string;
  mime: string;
  created_at: string | null;
  size_bytes: number;
  url: string;
};
type MediaPage = { items: MediaItem[]; nextCursor: string | null };

function Thumbnail({ item }: { item: MediaItem }) {
  const [state, setState] = useState("loading");
  return (
    <>
      <img
        src={item.url}
        alt={`Uploaded image ${item.id}`}
        loading="lazy"
        onLoad={() => setState("loaded")}
        onError={() => setState("error")}
      />
      {state !== "loaded" && (
        <p role="status">
          {state === "error"
            ? "Thumbnail could not load."
            : "Loading thumbnail…"}
        </p>
      )}
    </>
  );
}

/** Inline picker: no nested forms or modal focus trap, selection never persists data. */
export default function MediaLibrary({
  onSelect,
}: {
  onSelect: (url: string) => void;
}) {
  const id = useId();
  const [history, setHistory] = useState<(string | null)[]>([null]);
  const [data, setData] = useState<MediaPage | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [retry, setRetry] = useState(0);
  const cursor = history.at(-1);
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    setFeedback("");
    api(
      "admin/media?limit=12" +
        (cursor ? "&before=" + encodeURIComponent(cursor) : ""),
    )
      .then((result: MediaPage) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active)
          setError(
            "Media library could not load. Check your access and try again.",
          );
      });
    return () => {
      active = false;
    };
  }, [cursor, retry]);
  return (
    <section className="media-library" aria-labelledby={id}>
      <h3 id={id}>Media library</h3>
      <p className="subtle">
        Newest uploads first. Choose an existing upload. Selection does not save your changes.
      </p>
      {!data && !error && <p role="status">Loading media library…</p>}
      {error && (
        <>
          <p role="alert">{error}</p>
          <button type="button" onClick={() => setRetry((n) => n + 1)}>
            Retry media library
          </button>
        </>
      )}
      {data && (
        <>
          {!data.items.length && <p role="status">No uploaded images yet.</p>}
          <div className="media-library-grid">
            {data.items.map((item) => (
              <article className="media-library-item" key={item.id}>
                <Thumbnail item={item} />
                <p>
                  {item.mime} · {item.size_bytes.toLocaleString()} bytes
                </p>
                <p>
                  {item.created_at ? (
                    <time dateTime={item.created_at}>
                      {new Date(item.created_at).toLocaleString("en-BD", {
                        timeZone: "Asia/Dhaka",
                      })}
                    </time>
                  ) : (
                    "Upload date unavailable"
                  )}
                </p>
                <label>
                  Image URL
                  <input
                    readOnly
                    value={item.url}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(item.url);
                      setFeedback("Image URL copied.");
                    } catch {
                      setFeedback(
                        "Copy unavailable. Select and copy the Image URL field.",
                      );
                    }
                  }}
                >
                  Copy image URL
                </button>
                <button type="button" onClick={() => onSelect(item.url)}>
                  Select image
                </button>
              </article>
            ))}
          </div>
          <nav aria-label="Media pagination">
            <button
              type="button"
              disabled={history.length === 1}
              onClick={() => setHistory((h) => h.slice(0, -1))}
            >
              Previous images
            </button>
            <span>Page {history.length}</span>
            <button
              type="button"
              disabled={!data.nextCursor}
              onClick={() => setHistory((h) => [...h, data.nextCursor])}
            >
              Next images
            </button>
          </nav>
        </>
      )}
      <p role="status" aria-live="polite">
        {feedback}
      </p>
    </section>
  );
}
