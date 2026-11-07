"use client";
import { useState } from "react";
import { api } from "../client";
import { errorMessage } from "../admin-data";

type Session = { id: string; expiresAt: string; mfaVerified: boolean };
export default function SessionManager({ onSignedOut }: { onSignedOut: () => void }) {
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [feedback, setFeedback] = useState("");
  const [newRecoveryCodes, setNewRecoveryCodes] = useState<string[]>([]);
  const [showRecoveryRotation, setShowRecoveryRotation] = useState(false);

  async function toggle() {
    if (opened) { setOpened(false); return; }
    setOpened(true);
    setBusy(true);
    setFeedback("");
    try {
      const result = await api("auth/sessions");
      setSessions(result.sessions);
    } catch (error) { setFeedback(errorMessage(error)); }
    finally { setBusy(false); }
  }
  async function revoke(id: string) {
    if (busy) return;
    setBusy(true); setFeedback("");
    try {
      await api("auth/sessions/revoke", { id });
      setSessions((items) => items.filter((session) => session.id !== id));
      setFeedback("Session revoked / সেশন বাতিল হয়েছে");
    } catch (error) { setFeedback(errorMessage(error)); }
    finally { setBusy(false); }
  }
  async function revokeAll() {
    if (busy) return;
    setBusy(true); setFeedback("");
    try {
      await api("auth/logout-all", {});
      onSignedOut();
    } catch (error) { setFeedback(errorMessage(error)); setBusy(false); }
  }
  return (
    <section aria-label="Session management">
      <button type="button" aria-expanded={opened} onClick={toggle}>
        Sign-in sessions / সক্রিয় সেশন
      </button>
      {opened && (
        <div>
          <p className="subtle">Manage your signed-in devices. Revoke any session you do not recognize.</p>
          {busy && <p role="status">Working…</p>}
          <ul aria-label="Your active sessions">
            {sessions.map((session) => (
              <li key={session.id}>
                <small>Session …{session.id.slice(-6)} · {session.mfaVerified ? "MFA" : "Standard"}
                  {" · "}{new Date(session.expiresAt).toLocaleDateString("en-BD")}</small>
                <button type="button" disabled={busy}
                  aria-label={"Revoke session ending " + session.id.slice(-6)}
                  onClick={() => void revoke(session.id)}>
                  Revoke
                </button>
              </li>
            ))}
          </ul>
          {!busy && sessions.length === 0 && <p className="subtle">No sessions listed.</p>}
          <div>
            <button type="button" disabled={busy}
              aria-expanded={showRecoveryRotation}
              onClick={() => { setShowRecoveryRotation((current) => !current); setNewRecoveryCodes([]); }}>
              Replace recovery codes / রিকভারি কোড পরিবর্তন
            </button>
            {showRecoveryRotation && (newRecoveryCodes.length ? (
              <div>
                <p role="status">Store these new one-time codes securely. All earlier recovery codes and other sessions are invalidated. / নতুন কোডগুলো নিরাপদে সংরক্ষণ করুন।</p>
                <ul aria-label="New one-time recovery codes">
                  {newRecoveryCodes.map((code) => <li key={code}><code>{code}</code></li>)}
                </ul>
                <button type="button" onClick={() => { setNewRecoveryCodes([]); setShowRecoveryRotation(false); }}>
                  I securely saved these codes / কোডগুলো সংরক্ষণ করেছি
                </button>
              </div>
            ) : (
              <form onSubmit={async (event) => {
                event.preventDefault();
                if (busy) return;
                const form = event.currentTarget;
                const data = new FormData(form);
                setBusy(true); setFeedback("");
                try {
                  const result = await api("auth/mfa/recovery/regenerate", {
                    password:data.get("password"), code:data.get("code"),
                  });
                  setNewRecoveryCodes(result.recoveryCodes);
                  setSessions([]);
                  form.reset();
                } catch (error) { setFeedback(errorMessage(error)); }
                finally { setBusy(false); }
              }}>
                <p className="subtle">Confirm your password and an unused 6-digit authenticator code. Other devices will be signed out. / পাসওয়ার্ড ও নতুন অথেনটিকেটর কোড দিন।</p>
                <label>Current password / পাসওয়ার্ড
                  <input name="password" type="password" autoComplete="current-password" required minLength={10} maxLength={128} />
                </label>
                <label>Authenticator code / যাচাইকরণ কোড
                  <input name="code" type="text" inputMode="numeric" pattern="[0-9]{6}"
                    autoComplete="one-time-code" required minLength={6} maxLength={6} />
                </label>
                <button type="submit" disabled={busy}>
                  Reissue recovery codes and revoke other sessions
                </button>
              </form>
            ))}
          </div>
          <button type="button" disabled={busy} onClick={() => void revokeAll()}>
            Sign out of all devices
          </button>
          {feedback && <p role="status" aria-live="polite">{feedback}</p>}
        </div>
      )}
    </section>
  );
}
