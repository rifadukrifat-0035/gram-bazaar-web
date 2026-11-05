"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { stateLabel } from "@/lib/locale";
import { Timeline } from "./Timeline";
import { api, money } from "./client";
import type { Href, Language, Translator, User } from "./storefront-types";

interface AccountProps {
  user: User | null;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  t: Translator;
  lang: Language;
  href: Href;
  initialRegister?: boolean;
}

export default function Account({
  user,
  setUser,
  t,
  lang,
  href,
  initialRegister = false,
}: AccountProps) {
  const [register, setRegister] = useState(initialRegister),
    [error, setError] = useState(""),
    [account, setAccount] = useState<any>(null),
    [address, setAddress] = useState("");
  useEffect(() => {
    setRegister(initialRegister);
  }, [initialRegister]);
  useEffect(() => {
    if (user)
      api("account")
        .then(setAccount)
        .catch((e) => setError(e.message));
  }, [user]);
  return (
    <section className="section narrow account-page">
      <p className="eyebrow">{t("আপনার নিজস্ব জায়গা", "YOUR PLACE AT THE TABLE")}</p>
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
          {account?.orders.length === 0 && (
            <p>{t("এখনও কোনো অর্ডার নেই।", "No orders yet.")}</p>
          )}
          {account?.orders.map((o: any) => (
            <details className="panel" key={o.id}>
              <summary>
                {o.id} · {money(o.total)} · {stateLabel(o.status,lang)}
              </summary>
              <Timeline history={o.history} lang={lang} />
              {o.status==="delivered" && <form onSubmit={async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));try{await api("account/review",{order:o.id,product:f.product,rating:Number(f.rating),message:f.message});setError(t("মতামত পর্যালোচনার জন্য জমা হয়েছে।","Review submitted for moderation."));}catch(e:any){setError(e.message)}}}><label>{t("পণ্য","Product")}<select name="product">{o.items.map((i:any)=><option key={i.id} value={i.id}>{i[lang]}</option>)}</select></label><label>{t("মূল্যায়ন","Rating")}<select name="rating">{[5,4,3,2,1].map(n=><option key={n}>{n}</option>)}</select></label><label>{t("মতামত","Review")}<textarea name="message" minLength={3} maxLength={1000} required/></label><button className="button">{t("জমা দিন","Submit review")}</button></form>}

            </details>
          ))}
          <button className="text-button" onClick={async()=>{await api("account/preferences",{language:lang});setError(t("ভাষার পছন্দ সংরক্ষিত হয়েছে।","Language preference saved."))}}>{t("বাংলা পছন্দের ভাষা হিসেবে রাখুন","Save English as my preferred language")}</button>
          <h2>{t("সংরক্ষিত ঠিকানা", "Saved addresses")}</h2>
          {account?.user.addresses.map((a: string, i: number) => (
            <div className="panel" key={i}>
              {a}
              <button
                className="text-button"
                onClick={async () => {
                  await api("account", {
                    addresses: account.user.addresses.filter(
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
                await api("account", {
                  addresses: [...(account?.user.addresses || []), address],
                });
                setAccount(await api("account"));
                setAddress("");
              } catch (e: any) {
                setError(e.message);
              }
            }}
          >
            <textarea
              required
              placeholder={t("নতুন ঠিকানা", "New address")}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <button className="button">
              {t("ঠিকানা সংরক্ষণ", "Save address")}
            </button>
          </form>
          <Link href={href("shop")}>
            {t("পণ্য দেখুন", "Continue shopping")} →
          </Link>
        </>
      )}
      {error && <p className="error" role="status">{error}</p>}
    </section>
  );
}
