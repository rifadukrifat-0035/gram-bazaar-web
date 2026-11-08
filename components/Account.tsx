"use client";

import { useEffect, useRef, useState } from "react";
import { cartIssueText, type ShoppingItem } from "@/lib/cart-domain";
import Link from "next/link";
import { stateLabel, orderReviewLabel } from "@/lib/locale";
import { OrderTracking } from "./OrderTracking";
import PrivacyTools from "./account/PrivacyTools";
import { api, money } from "./client";
import type { Href, Language, Translator, User } from "./storefront-types";

interface AccountProps {
  user: User | null;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  t: Translator;
  lang: Language;
  href: Href;
  initialRegister?: boolean;
  onReorder: (items: ShoppingItem[]) => void;
}

export default function Account({
  user,
  setUser,
  t,
  lang,
  href,
  initialRegister = false,
  onReorder,
}: AccountProps) {
  const [register, setRegister] = useState(initialRegister),
    [error, setError] = useState(""),
    [account, setAccount] = useState<any>(null),
    [address, setAddress] = useState(""),
    [editingAddress, setEditingAddress] = useState<number | null>(null),
    [feedback, setFeedback] = useState("");
  const [pages, setPages] = useState<(string | null)[]>([null]);
  const activeUser = useRef<string | undefined>(undefined);
  const ownedAccount = account?.user?.id === user?.id ? account : null;
  useEffect(() => {
    setPages([null]);
  }, [user?.id]);
  useEffect(() => {
    setRegister(initialRegister);
  }, [initialRegister]);
  useEffect(() => {
    let active = true;
    activeUser.current = user?.id;
    setAccount(null);
    setError("");
    setFeedback("");
    setEditingAddress(null);
    setAddress("");
    if (user)
      api(
        "account" +
          (pages.at(-1) ? "?before=" + encodeURIComponent(pages.at(-1)!) : ""),
      )
        .then((data) => {
          if (active) setAccount(data);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
    };
  }, [user?.id, pages]);
  return (
    <section className="section narrow account-page">
      <p className="eyebrow">
        {t("আপনার নিজস্ব জায়গা", "YOUR PLACE AT THE TABLE")}
      </p>
      <h1>
        {user
          ? t("স্বাগতম, ", "Welcome, ") + user.name
          : t("আপনার অ্যাকাউন্ট", "Your account")}
      </h1>
      {!user ? (
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            try {
              const d = await api(
                "auth/" + (register ? "register" : "login"),
                f,
              );
              setUser(d.user);
              setError("");
            } catch (e: any) {
              setError(e.message);
            }
          }}
        >
          {register && (
            <label>
              {t("নাম", "Name")}
              <input name="name" required />
            </label>
          )}
          <label>
            {t("ইমেইল", "Email")}
            <input type="email" name="email" required />
          </label>
          <label>
            {t("পাসওয়ার্ড (অন্তত ১০ অক্ষর)", "Password (10+ characters)")}
            <input type="password" name="password" minLength={10} required />
          </label>
          <button className="button">
            {register
              ? t("অ্যাকাউন্ট খুলুন", "Create account")
              : t("লগইন", "Sign in")}
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => setRegister(!register)}
          >
            {register
              ? t("আগেই অ্যাকাউন্ট আছে", "Already have an account")
              : t("নতুন অ্যাকাউন্ট খুলুন", "Create an account")}
          </button>
          <p className="subtle">
            {t(
              "অ্যাকাউন্ট ছাড়াও অর্ডার করতে পারবেন। পাসওয়ার্ড রিসেট ইমেইল এখনও সংযুক্ত নয়।",
              "Guest checkout is always available. Password reset email is not connected yet.",
            )}
          </p>
        </form>
      ) : (
        <>
          <button
            className="text-button"
            onClick={async () => {
              await api("auth/logout", {});
              setUser(null);
              setAccount(null);
            }}
          >
            {t("লগআউট", "Sign out")}
          </button>
          <h2>{t("আমার অর্ডার", "My orders")}</h2>
          {ownedAccount?.orders.length === 0 && (
            <p>{t("এখনও কোনো অর্ডার নেই।", "No orders yet.")}</p>
          )}
          {ownedAccount?.orders.map((o: any) => (
            <details className="panel" key={o.id}>
              <summary>
                {o.id} · {money(o.total)} · {stateLabel(o.status, lang)}
              </summary>
              <p>{orderReviewLabel(o.review_status, lang)}</p>
              <OrderTracking tracking={o.tracking} lang={lang} />
              <button
                type="button"
                className="button secondary"
                onClick={async () => {
                  const actor = user.id;
                  try {
                    const draft = await api("account/reorder", {
                      orderId: o.id,
                    });
                    if (activeUser.current !== actor) return;
                    onReorder(draft.items);
                    setFeedback(
                      (draft.items.length
                        ? t(
                            "বর্তমান দাম অনুযায়ী পণ্য ব্যাগে যোগ হয়েছে। অর্ডারের আগে যাচাই করুন।",
                            "Eligible items added at current prices. Review the bag before ordering.",
                          )
                        : t(
                            "এই অর্ডারের কোনো পণ্য এখন পুনরায় কেনা যাবে না।",
                            "No items from this order can currently be restored.",
                          )) +
                        " " +
                        draft.issues
                          .map((issue: any) => cartIssueText(issue.code, lang))
                          .join(" "),
                    );
                  } catch (e: any) {
                    if (activeUser.current === actor) setError(e.message);
                  }
                }}
              >
                {t("আবার কিনুন", "Buy again")}
              </button>
              <Link className="underline-link" href={href("cart")}>
                {t("ব্যাগ যাচাই করুন", "Review bag")} →
              </Link>
              {o.status === "delivered" && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = Object.fromEntries(new FormData(e.currentTarget));
                    try {
                      await api("account/review", {
                        order: o.id,
                        product: f.product,
                        rating: Number(f.rating),
                        message: f.message,
                      });
                      setError(
                        t(
                          "মতামত পর্যালোচনার জন্য জমা হয়েছে।",
                          "Review submitted for moderation.",
                        ),
                      );
                    } catch (e: any) {
                      setError(e.message);
                    }
                  }}
                >
                  <label>
                    {t("পণ্য", "Product")}
                    <select name="product">
                      {o.items.map((i: any) => (
                        <option key={i.id} value={i.id}>
                          {i[lang]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("মূল্যায়ন", "Rating")}
                    <select name="rating">
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("মতামত", "Review")}
                    <textarea
                      name="message"
                      minLength={3}
                      maxLength={1000}
                      required
                    />
                  </label>
                  <button className="button">
                    {t("জমা দিন", "Submit review")}
                  </button>
                </form>
              )}
            </details>
          ))}
          {ownedAccount && (
            <nav
              className="pills"
              aria-label={t("অর্ডারের পৃষ্ঠা", "Account order pages")}
            >
              <button
                className="button secondary"
                disabled={pages.length === 1}
                onClick={() => setPages((h) => h.slice(0, -1))}
              >
                {t("আগের অর্ডার", "Previous orders")}
              </button>
              <span>{t("পৃষ্ঠা ", "Page ") + pages.length}</span>
              <button
                className="button secondary"
                disabled={!ownedAccount.nextCursor}
                onClick={() => setPages((h) => [...h, ownedAccount.nextCursor])}
              >
                {t("পরের অর্ডার", "Next orders")}
              </button>
            </nav>
          )}
          <button
            className="text-button"
            onClick={async () => {
              await api("account/preferences", { language: lang });
              setError(
                t("ভাষার পছন্দ সংরক্ষিত হয়েছে।", "Language preference saved."),
              );
            }}
          >
            {t(
              "বাংলা পছন্দের ভাষা হিসেবে রাখুন",
              "Save English as my preferred language",
            )}
          </button>
          <h2>{t("সংরক্ষিত ঠিকানা", "Saved addresses")}</h2>
          {ownedAccount?.user.addresses.map((a: string, i: number) => (
            <div className="panel" key={i}>
              <p>{a}</p>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setAddress(a);
                  setEditingAddress(i);
                }}
              >
                {t("সম্পাদনা", "Edit address")}
              </button>
              <button
                className="text-button"
                onClick={async () => {
                  await api("account", {
                    accountId: user.id,
                    addresses: ownedAccount.user.addresses.filter(
                      (_: any, j: number) => j !== i,
                    ),
                  });
                  setAccount(await api("account"));
                }}
              >
                {t("মুছুন", "Remove")}
              </button>
            </div>
          ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const addresses = [...(ownedAccount?.user.addresses || [])];
                if (editingAddress === null) addresses.push(address);
                else addresses[editingAddress] = address;
                await api("account", { accountId: user.id, addresses });
                setAccount(await api("account"));
                setAddress("");
                setEditingAddress(null);
              } catch (e: any) {
                setError(e.message);
              }
            }}
          >
            <textarea
              required
              placeholder={t("নতুন ঠিকানা", "New address")}
              aria-label={t("ঠিকানা", "Address")}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <button
              className="button"
              disabled={
                editingAddress === null &&
                (ownedAccount?.user.addresses.length ?? 0) >= 5
              }
            >
              {editingAddress === null
                ? t("ঠিকানা সংরক্ষণ", "Save address")
                : t("পরিবর্তন সংরক্ষণ", "Save address changes")}
            </button>
            {editingAddress !== null && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setAddress("");
                  setEditingAddress(null);
                }}
              >
                {t("বাতিল", "Cancel address edit")}
              </button>
            )}
            <p className="subtle">
              {t(
                "সর্বোচ্চ পাঁচটি ঠিকানা। পুরনো ঠিকানাও সম্পাদনা করতে পারবেন।",
                "Up to five addresses. Existing address text can be edited without replacing other delivery fields.",
              )}
            </p>
          </form>
          <PrivacyTools lang={lang} />
          <Link href={href("shop")}>
            {t("পণ্য দেখুন", "Continue shopping")} →
          </Link>
        </>
      )}
      {feedback && (
        <p role="status" className="success">
          {feedback}
        </p>
      )}
      {error && (
        <p className="error" role="status">
          {error}
        </p>
      )}
    </section>
  );
}
