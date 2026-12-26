"use client";

import type { ChatCreditsConfig, RevenueCatOffering } from "@fitness/types";
import { useState, useTransition } from "react";

import { ConfigurationWorkspace, EmptyPanel, SummaryMetric } from "@/components/configuration-workspace";
import { CustomDropdown } from "@/components/custom-dropdown";

import { saveChatCreditsConfigAction } from "./actions";

const NONE = "";

function ChatCreditsConfigEditor({
  config,
  offerings,
  offeringsError,
  onCancel,
  onSaved,
}: {
  config: ChatCreditsConfig;
  offerings: RevenueCatOffering[];
  offeringsError: string | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [offeringId, setOfferingId] = useState(config.offeringId ?? NONE);
  // Credits typed per package id; seeded from the saved config.
  const [tokens, setTokens] = useState<Record<string, string>>(() =>
    Object.fromEntries(config.packs.map((pack) => [pack.packageId, String(pack.tokens)])),
  );
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  const offering = offerings.find((o) => o.id === offeringId) ?? null;
  const savedOfferingMissing = Boolean(config.offeringId) && !offering && offerings.length > 0;

  const options = [
    { value: NONE, label: "None — top-ups off" },
    ...offerings.map((o) => ({
      value: o.id,
      label: o.displayName || o.lookupKey,
      sublabel: `${o.lookupKey} · ${o.packages.length} packages`,
      ...(o.isCurrent ? { badge: "current" } : {}),
    })),
  ];

  const save = () => {
    setMessage(null);
    const packs = (offering?.packages ?? [])
      .filter((pkg) => Number(tokens[pkg.id]) > 0)
      .map((pkg) => ({
        packageId: pkg.id,
        packageLookupKey: pkg.lookupKey,
        displayName: pkg.displayName || undefined,
        tokens: Math.trunc(Number(tokens[pkg.id])),
        products: pkg.products,
      }));

    startSaving(async () => {
      const result = await saveChatCreditsConfigAction({
        offeringId: offering?.id ?? null,
        offeringLookupKey: offering?.lookupKey ?? null,
        packs,
      });
      if (result.error) setMessage({ ok: false, text: result.error });
      else onSaved();
    });
  };

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm space-y-5 sm:p-6">
      <div>
        <h2 className="text-base font-semibold text-neutral-900">Top-up offering</h2>
        <p className="text-sm text-neutral-500">
          Pick the RevenueCat offering that holds your consumable token packs, then set how many
          tokens each package grants. Packages left blank aren’t sold.
        </p>
      </div>

      {offeringsError ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{offeringsError}</p>
      ) : null}
      {savedOfferingMissing ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          The saved offering ({config.offeringLookupKey}) no longer exists in RevenueCat.
        </p>
      ) : null}

      <div className="max-w-md">
        <CustomDropdown ariaLabel="Top-up offering" options={options} value={offeringId} onChange={setOfferingId} />
      </div>

      {offering ? (
        <div className="admin-table">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3">Package</th>
                <th className="px-4 py-3">Store products</th>
                <th className="px-4 py-3 w-40">Credits</th>
              </tr>
            </thead>
            <tbody>
              {offering.packages.map((pkg) => (
                <tr key={pkg.id} className="border-b border-neutral-100 last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-medium text-neutral-900">{pkg.displayName || pkg.lookupKey}</div>
                    <div className="text-xs text-neutral-500">{pkg.lookupKey}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-600">
                    {pkg.products.length
                      ? pkg.products.map((p) => p.storeIdentifier).join(", ")
                      : "No products attached"}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      aria-label={`${pkg.displayName || pkg.lookupKey} credits`}
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      placeholder="—"
                      disabled={pkg.products.length === 0}
                      value={tokens[pkg.id] ?? ""}
                      onChange={(e) => setTokens((prev) => ({ ...prev, [pkg.id]: e.target.value }))}
                      className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-900 outline-none focus:border-neutral-900 disabled:bg-neutral-50"
                    />
                  </td>
                </tr>
              ))}
              {offering.packages.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-neutral-500">
                    This offering has no packages.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 border-t border-neutral-200 pt-4">
        <button type="button" className="admin-secondary-button" onClick={onCancel} disabled={saving}>Cancel</button>
        <button
          type="button"
          onClick={save}
          disabled={saving || Boolean(offeringsError)}
          className="cursor-pointer rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save token packs"}
        </button>
        {message ? (
          <span role="alert" className={`text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>
            {message.text}
          </span>
        ) : null}
      </div>
    </section>
  );
}

export function ChatCreditsConfigForm({ config, offerings, offeringsError }: { config: ChatCreditsConfig; offerings: RevenueCatOffering[]; offeringsError: string | null }) {
  const offering = offerings.find((item) => item.id === config.offeringId);
  return <ConfigurationWorkspace title="Token packs" description="View saved token packs and their credit amounts. Purchase history remains separate below." editLabel="Edit token packs" unavailable={Boolean(offeringsError)}
    renderEditor={(actions) => <ChatCreditsConfigEditor config={config} offerings={offerings} offeringsError={offeringsError} {...actions} />}
    summary={<div className="space-y-4">
      {offeringsError && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Could not load RevenueCat offerings. Saved token packs are shown; editing is unavailable. {offeringsError}</p>}
      {config.offeringId && !offering && !offeringsError && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">The saved offering is not in the current RevenueCat catalogue.</p>}
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2"><SummaryMetric label="RevenueCat offering" value={offering?.displayName || config.offeringLookupKey || config.offeringId || "Not configured"} /><SummaryMetric label="Configured token packs" value={config.packs.length} /></dl>
      {config.packs.length ? <div className="admin-table"><table className="w-full text-left text-sm"><thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600"><tr>{["Package", "Store products", "Token credits"].map((label) => <th scope="col" key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody>
        {config.packs.map((pack) => <tr key={pack.packageId} className="border-b border-neutral-100 last:border-0"><td className="px-4 py-4"><p className="font-semibold text-neutral-900">{pack.displayName || pack.packageLookupKey}</p><p className="text-xs text-neutral-500">{pack.packageLookupKey}</p></td><td className="px-4 py-4 text-neutral-600">{pack.products.map((product) => product.storeIdentifier).join(", ") || "No store products"}</td><td className="px-4 py-4 font-semibold tabular-nums">{pack.tokens.toLocaleString("en-US")}</td></tr>)}
      </tbody></table></div> : <EmptyPanel>No token packs are configured. Select Edit token packs to get started.</EmptyPanel>}
    </div>}
  />;
}
