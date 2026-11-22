"use client";
import { useState } from "react";
import { api } from "../client";
import { randomId } from "@/lib/browser-id";
import type { ShippingSettings } from "@/lib/shipping-rules";
export default function ShippingSettingsForm({
  initial,
  onSaved,
}: {
  initial: ShippingSettings;
  onSaved: () => Promise<void>;
}) {
  const [draft, setDraft] = useState(initial),
    [expected, setExpected] = useState(initial),
    [approved, setApproved] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const rateFields = (method: "home" | "hub", zoneIndex?: number) => {
    const rate =
      zoneIndex === undefined
        ? draft[method]
        : draft.zones![zoneIndex][method]!;
    const change = (field: string, value: number | boolean) =>
      setDraft((current) =>
        zoneIndex === undefined
          ? { ...current, [method]: { ...current[method], [field]: value } }
          : {
              ...current,
              zones: current.zones!.map((zone, i) =>
                i === zoneIndex
                  ? { ...zone, [method]: { ...zone[method], [field]: value } }
                  : zone,
              ),
            },
      );
    return (
      <fieldset className="delivery-rate">
        <legend>{method === "home" ? "Home delivery" : "Hub pickup"}</legend>
        <label className="check">
          <input
            type="checkbox"
            checked={rate.enabled}
            onChange={(e) => change("enabled", e.target.checked)}
          />
          Enabled
        </label>
        {(
          [
            [
              "base",
              zoneIndex === undefined
                ? "Rajshahi district, first kg (BDT)"
                : "Zone first kg (BDT)",
            ],
            ["outsideBase", "Other districts, first kg (BDT)"],
            ["extra", "Each additional kg (BDT)"],
          ] as const
        )
          .filter(([key]) => zoneIndex === undefined || key !== "outsideBase")
          .map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                required
                value={(rate[key] ?? rate.base) / 100}
                onChange={(e) =>
                  change(key, Math.round(Number(e.target.value) * 100))
                }
              />
            </label>
          ))}
      </fieldset>
    );
  };
  return (
    <form
      className="panel shipping-settings"
      aria-label="Delivery configuration"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        setMessage("");
        const payload = structuredClone(draft);
        delete payload.merchantApproved;
        if (approved) payload.merchantApproved = true;
        payload.allowUnlisted = draft.allowUnlisted === true;
        payload.hubs = payload.hubs.map((s) => s.trim()).filter(Boolean);
        if (payload.zones)
          payload.zones = payload.zones.map((zone) => ({
            ...zone,
            districts: zone.districts.map((s) => s.trim()).filter(Boolean),
          }));
        try {
          await api("admin/settings", {
            key: "shipping",
            value: payload,
            expectedShipping: expected,
          });
          setExpected(payload);
          setApproved(false);
          setMessage(
            "Delivery settings saved. These are merchant charges, not courier quotations.",
          );
          await onSaved();
        } catch (e: any) {
          setError(e.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Delivery configuration</h2>
      <p className="subtle">
        Default rates preserve Rajshahi/outside-local charges. Optional zones
        match exact district aliases in Bengali or English. No coverage or
        delivery timing is promised by a provider.
      </p>
      <fieldset disabled={busy} className="shipping-controls">
        <label className="check">
          <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} />
          I confirm these rates, destinations and pickup hubs are approved for customer checkout
        </label>
        <div className="form-grid">
          {rateFields("home")}
          {rateFields("hub")}
          <label className="span2">
            Supported pickup hubs, one per line
            <textarea
              value={draft.hubs.join("\n")}
              onChange={(e) =>
                setDraft({ ...draft, hubs: e.target.value.split("\n") })
              }
            />
          </label>
          <label className="check span2">
            <input
              type="checkbox"
              checked={draft.allowUnlisted === true}
              onChange={(e) =>
                setDraft({ ...draft, allowUnlisted: e.target.checked })
              }
            />
            Allow destinations outside configured zones using default rates
          </label>
        </div>
        {(draft.zones ?? []).map((zone, index) => (
          <fieldset className="delivery-zone" key={zone.id}>
            <legend>Delivery zone {index + 1}</legend>
            <div className="form-grid">
              <label>
                Zone name (English)
                <input
                  required
                  value={zone.name_en}
                  maxLength={100}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      zones: draft.zones!.map((z, i) =>
                        i === index ? { ...z, name_en: e.target.value } : z,
                      ),
                    })
                  }
                />
              </label>
              <label>
                Zone name (Bengali)
                <input
                  required
                  lang="bn"
                  value={zone.name_bn}
                  maxLength={100}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      zones: draft.zones!.map((z, i) =>
                        i === index ? { ...z, name_bn: e.target.value } : z,
                      ),
                    })
                  }
                />
              </label>
              <label className="span2">
                District aliases, one per line
                <textarea
                  required
                  value={zone.districts.join("\n")}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      zones: draft.zones!.map((z, i) =>
                        i === index
                          ? { ...z, districts: e.target.value.split("\n") }
                          : z,
                      ),
                    })
                  }
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={zone.enabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      zones: draft.zones!.map((z, i) =>
                        i === index ? { ...z, enabled: e.target.checked } : z,
                      ),
                    })
                  }
                />
                Destination supported
              </label>
              <label>
                Zone maximum package kg (optional)
                <input
                  type="number"
                  min="0.001"
                  max="100000"
                  step="0.001"
                  value={
                    zone.maxGrams === undefined ? "" : zone.maxGrams / 1000
                  }
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      zones: draft.zones!.map((z, i) =>
                        i === index
                          ? {
                              ...z,
                              maxGrams: e.target.value
                                ? Math.round(Number(e.target.value) * 1000)
                                : undefined,
                            }
                          : z,
                      ),
                    })
                  }
                />
              </label>
              {(["home", "hub"] as const).map((method) => (
                <div key={method}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={!!zone[method]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          zones: draft.zones!.map((z, i) =>
                            i === index
                              ? {
                                  ...z,
                                  [method]: e.target.checked
                                    ? { ...draft[method] }
                                    : undefined,
                                }
                              : z,
                          ),
                        })
                      }
                    />
                    Override {method} rates
                  </label>
                  {zone[method] && rateFields(method, index)}
                </div>
              ))}
            </div>
            <button
              type="button"
              className="text-button"
              onClick={() =>
                setDraft({
                  ...draft,
                  zones: draft.zones!.filter((_, i) => i !== index),
                })
              }
            >
              Remove zone
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          className="button secondary"
          disabled={(draft.zones?.length ?? 0) >= 30}
          onClick={() =>
            setDraft({
              ...draft,
              zones: [
                ...(draft.zones ?? []),
                {
                  id: randomId(),
                  name_en: "",
                  name_bn: "",
                  districts: [],
                  enabled: true,
                },
              ],
            })
          }
        >
          Add delivery zone
        </button>
        <button className="button">
          {busy ? "Saving…" : "Save delivery settings"}
        </button>
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const current = (await api("catalog")).shipping;
            setDraft(current);
            setExpected(current);
            setError("");
            setMessage(
              "Current delivery settings loaded; previous draft discarded.",
            );
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Reload delivery settings (discard draft)
      </button>
    </form>
  );
}
