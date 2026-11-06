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
          <button type="button" disabled={busy} onClick={() => void revokeAll()}>
            Sign out of all devices
          </button>
          {feedback && <p role="status" aria-live="polite">{feedback}</p>}
        </div>
      )}
    </section>
  );
}
