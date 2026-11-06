"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Leaf } from "lucide-react";
import HarvestOrnament from "../presentation/HarvestOrnament";
import { api } from "../client";
import { errorMessage } from "../admin-data";
import type { AdminUser } from "../admin-data";

interface AdminLoginProps {
  onLogin: (user: AdminUser) => void;
}
type Step = "password" | "setup" | "verify" | "save-recovery";

export default function AdminLogin({ onLogin }: AdminLoginProps) {
  const [error, setError] = useState("");
  const [step, setStep] = useState<Step>("password");
  const [secret, setSecret] = useState("");
  const [uri, setUri] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [pendingUser, setPendingUser] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const input = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (step === "password") {
        const d = await api("auth/login", input);
        if (d.mfaRequired) {
          setStep(d.setupRequired ? "setup" : "verify");
        } else {
          if (d.user?.role === "customer") throw new Error("Staff access required");
          onLogin(d.user);
        }
      } else if (step === "setup" && !secret) {
        const d = await api("auth/mfa/setup", {
          enrollmentCode: input.enrollmentCode,
        });
        setSecret(d.secret);
        setUri(d.provisioningUri);
      } else {
        const d = await api(
          step === "setup" ? "auth/mfa/activate" : "auth/mfa/verify",
          { code: input.code },
        );
        if (d.recoveryCodes?.length) {
          setRecoveryCodes(d.recoveryCodes);
          setPendingUser(d.user);
          setStep("save-recovery");
          setSecret("");
          setUri("");
        } else {
          onLogin(d.user);
        }
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="admin-login" lang="en">
      <Link className="brand" href="/bn">
        <Leaf />
        <span>gram bazaar<small>OWNER WORKSPACE</small></span>
      </Link>
      <section className="admin-welcome" aria-label="Gram Bazaar workspace">
        <HarvestOrnament />
        <p className="eyebrow">THE BUSINESS BEHIND THE HARVEST</p>
        <h2>Good seasons start with careful work.</h2>
        <p>Products, orders and the stories you share. A considered space to keep your business growing.</p>
      </section>
      <section className="panel" aria-label="Secure staff sign-in">
        {step === "save-recovery" ? (
          <div>
            <h1>Save your recovery codes</h1>
            <p className="subtle">প্রতিটি কোড একবার ব্যবহারযোগ্য। Save these in a secure offline location; they will not be displayed again.</p>
            <ul aria-label="One-time recovery codes">
              {recoveryCodes.map((code) => <li key={code}><code>{code}</code></li>)}
            </ul>
            <button type="button" className="button full" disabled={!pendingUser}
              onClick={() => pendingUser && onLogin(pendingUser)}>
              I have securely saved the codes
            </button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <p className="eyebrow">PRIVATE BUSINESS WORKSPACE</p>
            <h1>{step === "password" ? "Welcome back." :
              step === "setup" ? "Protect your staff account" : "Second-factor verification"}</h1>
            {step === "password" ? (
              <>
                <p className="subtle">Sign in to manage your seasonal business.</p>
                <label>Email<input name="email" type="email" required autoComplete="username" /></label>
                <label>Password<input name="password" type="password" required minLength={10} autoComplete="current-password" /></label>
                <button className="button full" disabled={busy} type="submit">
                  Sign in securely <ArrowUpRight size={18} />
                </button>
              </>
            ) : step === "setup" && !secret ? (
              <>
                <p className="subtle">Privileged accounts require an authenticator. A separate owner-issued enrollment code is required. / অনুমোদিত এনরোলমেন্ট কোড দিন।</p>
                <label>Enrollment invitation<input name="enrollmentCode" type="password" autoComplete="off" required minLength={32} maxLength={256} /></label>
                <button className="button full" disabled={busy} type="submit">Start secure enrollment</button>
              </>
            ) : (
              <>
                {step === "setup" && (
                  <div>
                    <p className="subtle">Add this account in your authenticator app, then enter its six-digit code.</p>
                    <p><strong>Manual setup key:</strong> <code>{secret}</code></p>
                    <p><a href={uri}>Open authenticator setup link</a></p>
                  </div>
                )}
                {step === "verify" && <p className="subtle">Use an authenticator code or a previously saved one-time recovery code. / যাচাইকরণ কোড দিন।</p>}
                <label>Verification code / যাচাইকরণ কোড
                  <input name="code" type="text" inputMode="text" autoComplete="one-time-code"
                    required minLength={6} maxLength={80} spellCheck={false} />
                </label>
                <button className="button full" type="submit" disabled={busy}>
                  {step === "setup" ? "Activate verification" : "Verify and sign in"}
                </button>
              </>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <small>Access is limited to authorized business staff.</small>
          </form>
        )}
      </section>
      <Link href="/bn">← Back to storefront</Link>
    </main>
  );
}
