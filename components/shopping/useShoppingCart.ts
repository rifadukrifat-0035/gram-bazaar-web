"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SetStateAction,
} from "react";
import { api, ApiError } from "../client";
import { cartSchema, mergeCarts, type ShoppingItem } from "@/lib/cart-domain";

type Snapshot = { items: ShoppingItem[]; revision: number; accountId: string };
export function useShoppingCart(user: { id?: string } | null | undefined) {
  const desired = user === undefined ? undefined : (user?.id ?? "guest");
  const [scope, setScope] = useState<string | undefined>(undefined);
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [revision, setRevision] = useState<number | null>(null);
  const [status, setStatus] = useState("loading");
  const [conflict, setConflict] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [tick, setTick] = useState(0);
  const latest = useRef<ShoppingItem[]>([]),
    owner = useRef<string | undefined>(undefined),
    epoch = useRef(0),
    saved = useRef(""),
    writing = useRef(false),
    revisionRef = useRef<number | null>(null);
  const assign = useCallback((value: ShoppingItem[]) => {
    latest.current = value;
    setItems(value);
  }, []);
  const guest = useCallback(() => {
    try {
      const stored = cartSchema.parse(
        JSON.parse(localStorage.getItem("gram-cart") ?? "[]"),
      );
      if (
        stored.length &&
        localStorage.getItem("gram-cart-format") !== "r5-guest"
      ) {
        if (!localStorage.getItem("gram-legacy-cart"))
          localStorage.setItem("gram-legacy-cart", JSON.stringify(stored));
        localStorage.removeItem("gram-cart");
        setLegacy(true);
        return [];
      }
      setLegacy(!!localStorage.getItem("gram-legacy-cart"));
      return mergeCarts(stored);
    } catch {
      setStatus("storage");
      return [];
    }
  }, []);
  const setCart = useCallback(
    (value: SetStateAction<ShoppingItem[]>) => {
      const next = mergeCarts(
        cartSchema.parse(
          typeof value === "function" ? value(latest.current) : value,
        ),
      );
      assign(next);
      if (!owner.current || owner.current === "guest")
        try {
          localStorage.setItem("gram-cart-format", "r5-guest");
          localStorage.setItem("gram-cart", JSON.stringify(next));
        } catch {
          setStatus("storage");
        }
      else
        try {
          localStorage.setItem(
            "gram-cart-account:" + owner.current,
            JSON.stringify({ items: next, baseRevision: revisionRef.current }),
          );
        } catch {
          setStatus("storage");
        }
    },
    [assign],
  );
  useEffect(() => {
    const run = ++epoch.current;
    owner.current = desired;
    setScope(desired);
    setRevision(null);
    revisionRef.current = null;
    setConflict(false);
    saved.current = "";
    const draft = guest();
    assign(draft);
    if (desired === undefined) {
      setStatus("loading");
      return;
    }
    if (desired === "guest") {
      setStatus("guest");
      return;
    }
    let cached: { items: ShoppingItem[]; baseRevision: number | null } | null =
      null;
    try {
      const raw = JSON.parse(
        localStorage.getItem("gram-cart-account:" + desired) ?? "null",
      );
      if (
        raw &&
        (raw.baseRevision === null || Number.isSafeInteger(raw.baseRevision))
      )
        cached = {
          items: cartSchema.parse(raw.items),
          baseRevision: raw.baseRevision,
        };
    } catch {
      setStatus("storage");
    }
    if (cached) {
      assign(mergeCarts(cached.items, draft));
      revisionRef.current = cached.baseRevision;
    }
    setStatus("loading");
    api("account/cart?versioned=1")
      .then((snapshot: Snapshot) => {
        if (run !== epoch.current) return;
        if (snapshot.accountId !== desired) throw new Error("Account changed");
        saved.current = JSON.stringify(snapshot.items);
        revisionRef.current = snapshot.revision;
        setRevision(snapshot.revision);
        if (
          cached &&
          cached.baseRevision !== null &&
          cached.baseRevision !== snapshot.revision
        ) {
          setConflict(true);
          setStatus("conflict");
          return;
        }
        assign(
          cached && cached.baseRevision === snapshot.revision
            ? latest.current
            : mergeCarts(snapshot.items, latest.current),
        );
        setStatus("saved");
      })
      .catch(() => {
        if (run === epoch.current) {
          setConflict(true);
          setStatus("error");
        }
      });
  }, [desired, guest, assign]);
  useEffect(() => {
    if (
      !desired ||
      desired === "guest" ||
      scope !== desired ||
      revision === null ||
      conflict ||
      writing.current ||
      JSON.stringify(items) === saved.current
    )
      return;
    const run = epoch.current,
      snapshot = items;
    const timer = setTimeout(async () => {
      if (run !== epoch.current) return;
      writing.current = true;
      setStatus("saving");
      try {
        const next = await api("account/cart", {
          items: snapshot,
          expectedRevision: revision,
          accountId: desired,
        });
        if (run !== epoch.current) return;
        saved.current = JSON.stringify(snapshot);
        revisionRef.current = next.revision;
        setRevision(next.revision);
        setStatus("saved");
        try {
          localStorage.removeItem("gram-cart");
          if (JSON.stringify(latest.current) === JSON.stringify(snapshot))
            localStorage.removeItem("gram-cart-account:" + desired);
          else
            localStorage.setItem(
              "gram-cart-account:" + desired,
              JSON.stringify({
                items: latest.current,
                baseRevision: next.revision,
              }),
            );
          localStorage.setItem(
            "gram-cart-event",
            JSON.stringify({ owner: desired, revision: next.revision }),
          );
        } catch {
          setStatus("storage");
        }
      } catch (error) {
        if (run === epoch.current) {
          setConflict(true);
          setStatus(
            error instanceof ApiError && error.status === 409
              ? "conflict"
              : "error",
          );
        }
      } finally {
        writing.current = false;
        setTick((n) => n + 1);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [items, revision, scope, desired, conflict, tick]);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (desired === "guest" && event.key === "gram-cart") assign(guest());
      if (desired && desired !== "guest" && event.key === "gram-cart-event") {
        try {
          if (JSON.parse(event.newValue ?? "{}").owner === desired) {
            setConflict(true);
            setStatus("conflict");
          }
        } catch {}
      }
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [desired, guest, assign]);
  const reload = async () => {
    if (!desired || desired === "guest") return;
    const run = ++epoch.current;
    setRevision(null);
    setStatus("loading");
    try {
      const snapshot: Snapshot = await api("account/cart?versioned=1");
      if (run !== epoch.current) return;
      if (snapshot.accountId !== desired) throw new Error("Account changed");
      localStorage.removeItem("gram-cart-account:" + desired);
      localStorage.removeItem("gram-cart");
      revisionRef.current = snapshot.revision;
      assign(snapshot.items);
      saved.current = JSON.stringify(snapshot.items);
      setRevision(snapshot.revision);
      setConflict(false);
      setStatus("saved");
    } catch {
      if (run === epoch.current) setStatus("error");
    }
  };
  const restoreLegacy = () => {
    try {
      const previous = cartSchema.parse(
        JSON.parse(localStorage.getItem("gram-legacy-cart") ?? "[]"),
      );
      setCart(mergeCarts(latest.current, previous));
      localStorage.removeItem("gram-legacy-cart");
      setLegacy(false);
    } catch {
      setStatus("storage");
    }
  };
  return {
    cart: scope === desired ? items : [],
    setCart,
    status,
    conflict,
    reload,
    legacy,
    restoreLegacy,
  };
}
