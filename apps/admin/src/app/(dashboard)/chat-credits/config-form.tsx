"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";


import type { ChatCreditsConfig, RevenueCatOffering } from "@fitness/types";
import { useState, useTransition } from "react";

import { ConfigurationWorkspace, EmptyPanel, SummaryMetric } from "@/components/configuration-workspace";
import { AdminDialog } from "@/components/admin-dialog";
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
    <AdminDialog title="Edit token packs" onClose={onCancel} busy={saving} wide>
      <div className="space-y-5 px-5 py-5 sm:px-6">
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
          <Table className="w-full text-left text-sm">
            <TableHeader className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500">
              <TableRow>
                <TableHead className="px-4 py-3">Package</TableHead>
                <TableHead className="px-4 py-3">Store products</TableHead>
                <TableHead className="px-4 py-3 w-40">Credits</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offering.packages.map((pkg) => (
                <TableRow key={pkg.id} className="border-b border-neutral-100 last:border-0">
                  <TableCell className="px-4 py-3">
                    <div className="font-medium text-neutral-900">{pkg.displayName || pkg.lookupKey}</div>
                    <div className="text-xs text-neutral-500">{pkg.lookupKey}</div>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-neutral-600">
                    {pkg.products.length
                      ? pkg.products.map((p) => p.storeIdentifier).join(", ")
                      : "No products attached"}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <Input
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
                  </TableCell>
                </TableRow>
              ))}
              {offering.packages.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="px-4 py-6 text-center text-neutral-500">
                    This offering has no packages.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      ) : null}

      </div>
      <div className="admin-dialog-actions">
        <Button variant="outline" type="button" size="lg" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button variant="default"
          type="button"
          onClick={save}
          disabled={saving || Boolean(offeringsError)}
          size="lg"
        >
          {saving ? "Saving…" : "Save token packs"}
        </Button>
        {message ? (
          <span role="alert" className={`text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>
            {message.text}
          </span>
        ) : null}
      </div>
    </AdminDialog>
  );
}

export function ChatCreditsConfigForm({ config, offerings, offeringsError }: { config: ChatCreditsConfig; offerings: RevenueCatOffering[]; offeringsError: string | null }) {
  const offering = offerings.find((item) => item.id === config.offeringId);
  return <ConfigurationWorkspace title="Token packs" editLabel="Edit token packs" unavailable={Boolean(offeringsError)}
    renderEditor={(actions) => <ChatCreditsConfigEditor config={config} offerings={offerings} offeringsError={offeringsError} {...actions} />}
    summary={<div className="space-y-4">
      {offeringsError && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Could not load RevenueCat offerings. Saved token packs are shown; editing is unavailable. {offeringsError}</p>}
      {config.offeringId && !offering && !offeringsError && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">The saved offering is not in the current RevenueCat catalogue.</p>}
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2"><SummaryMetric label="RevenueCat offering" value={offering?.displayName || config.offeringLookupKey || config.offeringId || "Not configured"} /><SummaryMetric label="Configured token packs" value={config.packs.length} /></dl>
      {config.packs.length ? <div className="admin-table"><Table className="w-full text-left text-sm"><TableHeader className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600"><TableRow>{["Package", "Store products", "Token credits"].map((label) => <TableHead scope="col" key={label} className="px-4 py-3">{label}</TableHead>)}</TableRow></TableHeader><TableBody>
        {config.packs.map((pack) => <TableRow key={pack.packageId} className="border-b border-neutral-100 last:border-0"><TableCell className="px-4 py-4"><p className="font-semibold text-neutral-900">{pack.displayName || pack.packageLookupKey}</p><p className="text-xs text-neutral-500">{pack.packageLookupKey}</p></TableCell><TableCell className="px-4 py-4 text-neutral-600">{pack.products.map((product) => product.storeIdentifier).join(", ") || "No store products"}</TableCell><TableCell className="px-4 py-4 font-semibold tabular-nums">{pack.tokens.toLocaleString("en-US")}</TableCell></TableRow>)}
      </TableBody></Table></div> : <EmptyPanel>No token packs are configured. Select Edit token packs to get started.</EmptyPanel>}
    </div>}
  />;
}
