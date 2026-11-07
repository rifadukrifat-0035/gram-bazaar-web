"use client";
import { useState } from "react";
import { api } from "../client";
import type { RetirementSnapshot } from "@/lib/mfa-retirement";
export default function OwnerRecoveryReview() {
  const [busy, setBusy] = useState(false),
    [report, setReport] = useState<RetirementSnapshot | null>(null),
    [error, setError] = useState("");
  return (
    <section aria-label="Owner recovery review">
      <details>
        <summary>Owner recovery safeguards / রিকভারি সুরক্ষা</summary>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            setReport(null);
            try {
              setReport(await api("admin/security/mfa-retirement"));
            } catch (e) {
              setError(e instanceof Error ? e.message : "Review unavailable");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy
            ? "Checking… / যাচাই চলছে…"
            : "Review recovery safeguards / রিকভারি সুরক্ষা যাচাই"}
        </button>
        <p className="subtle">
          Keep your authenticator and recovery codes secure. Lost all factors?
          Owner identity, custody and maintenance approval are required. / সব
          যাচাইকরণ উপায় হারালে মালিকের অনুমোদিত পরিচয় যাচাই ও রিকভারি প্রক্রিয়া
          প্রয়োজন।
        </p>
        {busy && (
          <p role="status">Checking credential snapshot / তথ্য যাচাই হচ্ছে…</p>
        )}
        {error && <p role="alert">{error}</p>}
        {report && (
          <div role="status">
            <p>
              {report.coverage === "complete"
                ? "Credential snapshot checked / তথ্য যাচাই হয়েছে"
                : "Complete visibility unavailable / সম্পূর্ণ যাচাই সম্ভব হয়নি"}
            </p>
            {report.counts && (
              <p>
                Factors requiring review: {report.counts.factorsNeedingRekey}.
                Recovery hashes requiring review:{" "}
                {report.counts.codesNeedingReissue}.
              </p>
            )}
            {report.blockers.length > 0 && (
              <p>
                Further credential or owner-enrollment review is required. / আরও
                সুরক্ষা যাচাই প্রয়োজন।
              </p>
            )}
            <p>
              This check does not authorize key retirement or account recovery.
              Backup, owner approval and a controlled maintenance window are
              still required. / এই যাচাই কী বাতিল বা অ্যাকাউন্ট রিকভারির অনুমতি
              নয়।
            </p>
          </div>
        )}
      </details>
    </section>
  );
}
