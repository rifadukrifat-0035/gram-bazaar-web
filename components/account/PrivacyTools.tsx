"use client";
import { useState } from "react";
import { api } from "../client";

type PrivacyRequest = {
  id:string; kind:"delete_account"|"correct_data";
  status:string; created_at:string;
};
export default function PrivacyTools({ lang }: {lang:"bn"|"en"}) {
  const t = (bn:string,en:string) => lang==="bn" ? bn : en;
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [requests,setRequests] = useState<PrivacyRequest[]|null>(null);
  async function exportMyData() {
    if(busy) return;
    setBusy(true); setMessage("");
    try {
      const data = await api("account/privacy/export");
      const blob = new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
      const url = URL.createObjectURL(blob);
      try {
        const link = document.createElement("a");
        link.href = url; link.download = "gram-bazaar-my-data.json";
        document.body.appendChild(link);
        link.click(); link.remove();
      } finally { window.setTimeout(() => URL.revokeObjectURL(url), 0); }
      setMessage(t("আপনার তথ্যের ফাইল তৈরি হয়েছে।","Your private data export has been prepared."));
    } catch(e) { setMessage(e instanceof Error ? e.message : "Request failed"); }
    finally {setBusy(false);}
  }
  async function requestReview(kind:"delete_account"|"correct_data") {
    if(busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await api("account/privacy/request",{kind});
      setMessage(t(
        "অনুরোধটি পর্যালোচনার জন্য নথিভুক্ত হয়েছে। কোনো তথ্য এখনো মুছে ফেলা হয়নি।",
        "Your request was recorded for human review. No information was deleted.",
      )+" #"+response.id.slice(0,8));
      const list = await api("account/privacy/requests");
      setRequests(list.requests);
    } catch(e) {setMessage(e instanceof Error ? e.message : "Request failed");}
    finally {setBusy(false);}
  }
  async function showRequests() {
    if(busy) return;
    setBusy(true); setMessage("");
    try {setRequests((await api("account/privacy/requests")).requests);}
    catch(e) {setMessage(e instanceof Error ? e.message : "Request failed");}
    finally {setBusy(false);}
  }
  return (
    <section className="panel" aria-label={t("গোপনীয়তা ও তথ্য","Privacy and data")}>
      <h2>{t("গোপনীয়তা ও আমার তথ্য","Privacy and my data")}</h2>
      <p className="subtle">{t(
        "নিজের সংরক্ষিত অ্যাকাউন্ট ও অর্ডারের তথ্য ডাউনলোড করুন অথবা তথ্য সংশোধন বা অ্যাকাউন্ট মুছে দেওয়ার অনুরোধ জানান। মুছে দেওয়ার অনুরোধটি মানুষের পর্যালোচনার পর বিবেচিত হবে।",
        "Download a private copy of your account and order information, or request a correction or account-deletion review. Requests do not erase data automatically.",
      )}</p>
      <div className="actions">
        <button type="button" className="button secondary" disabled={busy}
          onClick={() => void exportMyData()}>
          {t("আমার তথ্য ডাউনলোড","Export my data")}
        </button>
        <button type="button" className="button secondary" disabled={busy}
          onClick={() => void requestReview("correct_data")}>
          {t("তথ্য সংশোধনের অনুরোধ","Request data correction")}
        </button>
        <button type="button" className="button secondary" disabled={busy}
          onClick={() => void requestReview("delete_account")}>
          {t("অ্যাকাউন্ট মুছার পর্যালোচনার অনুরোধ","Request account deletion review")}
        </button>
        <button type="button" className="text-button" disabled={busy}
          onClick={() => void showRequests()}>
          {t("আমার অনুরোধ দেখুন","View my requests")}
        </button>
      </div>
      {requests && (
        <ul aria-label={t("আমার গোপনীয়তার অনুরোধ","My privacy requests")}>
          {requests.map((item) => (
            <li key={item.id}>
              {item.kind==="delete_account"
                ? t("অ্যাকাউন্ট মুছার অনুরোধ","Account deletion review")
                : t("সংশোধনের অনুরোধ","Data correction review")}
              {" · "}{item.status} {" · "}{new Date(item.created_at).toLocaleDateString(lang==="bn"?"bn-BD":"en-BD")}
            </li>
          ))}
        </ul>
      )}
      {message && <p role="status" aria-live="polite">{message}</p>}
      {busy && <p role="status">{t("প্রসেস হচ্ছে…","Working…")}</p>}
    </section>
  );
}
