"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";


import type {
  PremiumConfig,
  PremiumPeriod,
  PremiumTokenExpiry,
  RevenueCatOffering,
} from "@fitness/types";
import { useState, useTransition } from "react";

import { ConfigurationWorkspace, EmptyPanel, SummaryMetric } from "@/components/configuration-workspace";
import { Checkbox } from "@/components/ui/checkbox";
import { AdminDialog } from "@/components/admin-dialog";
import { CustomDropdown } from "@/components/custom-dropdown";

import { savePremiumConfigAction } from "./actions";

const NONE = "";
const PERIODS = [
  { value: "weekly", label: "Weekly", sublabel: "Refills every 7 days" },
  { value: "monthly", label: "Monthly", sublabel: "Refills every 30 days" },
  { value: "one_time", label: "One time", sublabel: "Once per subscription term" },
];
const FREE_PERIODS = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "one_time", label: "One time (lifetime)" },
];
const EXPIRIES = [
  { value: "subscription_end", label: "End of subscription" },
  { value: "weekly", label: "After a week" },
  { value: "monthly", label: "After a month" },
  { value: "custom", label: "Custom" },
];

type Row = {
  enabled: boolean;
  /** Thousands of tokens, as typed. */
  tokensK: string;
  diets: string;
  period: PremiumPeriod;
  expiry: PremiumTokenExpiry;
  expiryDays: string;
};

/** ISO-8601 duration (P1W, P1M, P1Y…) → label and approximate days. */
const UNITS = { D: ["day", 1], W: ["week", 7], M: ["month", 30], Y: ["year", 365] } as const;
function describeDuration(iso?: string): { label: string; days: number } | null {
  const match = iso?.match(/^P(\d+)([DWMY])$/);
  if (!match) return null;
  const count = Number(match[1]);
  const [unit, days] = UNITS[match[2] as keyof typeof UNITS];
  return { label: `${count} ${unit}${count === 1 ? "" : "s"}`, days: count * days };
}
const PERIOD_DAYS: Record<PremiumPeriod, number> = { weekly: 7, monthly: 30, one_time: 0 };

const inputClass =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-900 outline-none focus:border-neutral-900 disabled:bg-neutral-50";

const toInt = (value: string) => Math.max(0, Math.trunc(Number(value) || 0));

function PremiumConfigEditor({
  config,
  offerings,
  offeringsError,
  onCancel,
  onSaved,
}: {
  config: PremiumConfig;
  offerings: RevenueCatOffering[];
  offeringsError: string | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [offeringId, setOfferingId] = useState(config.offeringId ?? NONE);
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      config.packs.map((pack) => [
        pack.packageId,
        {
          enabled: true,
          tokensK: String(pack.tokens / 1000),
          diets: String(pack.dietGenerations),
          period: pack.period,
          expiry: pack.tokenExpiry ?? (pack.tokenExpiryDays ? "custom" : "subscription_end"),
          expiryDays: pack.tokenExpiryDays ? String(pack.tokenExpiryDays) : "",
        },
      ]),
    ),
  );
  const [freeRepsDays, setFreeRepsDays] = useState(
    config.freeRepsHistoryDays ? String(config.freeRepsHistoryDays) : "",
  );
  const [freeDiets, setFreeDiets] = useState(String(config.freeDietGenerations));
  const [freeDietPeriod, setFreeDietPeriod] = useState<PremiumPeriod>(config.freeDietPeriod);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  const offering = offerings.find((o) => o.id === offeringId) ?? null;
  const savedOfferingMissing = Boolean(config.offeringId) && !offering && offerings.length > 0;

  const rowFor = (id: string): Row =>
    rows[id] ?? {
      enabled: false,
      tokensK: "",
      diets: "",
      period: "monthly",
      expiry: "subscription_end",
      expiryDays: "",
    };
  const setRow = (id: string, patch: Partial<Row>) =>
    setRows((prev) => ({ ...prev, [id]: { ...rowFor(id), ...patch } }));

  const options = [
    { value: NONE, label: "None — premium off" },
    ...offerings.map((o) => ({
      value: o.id,
      label: o.displayName || o.lookupKey,
      sublabel: `${o.lookupKey} · ${o.packages.length} packages`,
    })),
  ];

  const save = () => {
    setMessage(null);
    const packs = (offering?.packages ?? [])
      .filter((pkg) => rowFor(pkg.id).enabled && pkg.products.length > 0)
      .map((pkg) => {
        const row = rowFor(pkg.id);
        const expiryDays = toInt(row.expiryDays);
        return {
          packageId: pkg.id,
          packageLookupKey: pkg.lookupKey,
          displayName: pkg.displayName || undefined,
          products: pkg.products,
          // Typed in thousands.
          tokens: Math.round(Math.max(0, Number(row.tokensK) || 0) * 1000),
          dietGenerations: toInt(row.diets),
          period: row.period,
          tokenExpiry: row.expiry,
          ...(row.expiry === "custom" && expiryDays > 0 ? { tokenExpiryDays: expiryDays } : {}),
        };
      });
    const reps = toInt(freeRepsDays);

    startSaving(async () => {
      const result = await savePremiumConfigAction({
        offeringId: offering?.id ?? null,
        offeringLookupKey: offering?.lookupKey ?? null,
        packs,
        freeRepsHistoryDays: reps > 0 ? reps : null,
        freeDietGenerations: toInt(freeDiets),
        freeDietPeriod,
      });
      if (result.error) setMessage({ ok: false, text: result.error });
      else onSaved();
    });
  };

  return (
    <AdminDialog title="Edit benefits" onClose={onCancel} busy={saving} extraWide>
      <div className="space-y-5 px-5 py-5 sm:px-6">
      <div>
        <h2 className="text-base font-semibold text-neutral-900">Subscription offering</h2>
        <p className="text-sm text-neutral-500">
          Pick the RevenueCat offering with your subscriptions, then set each package’s benefits.
          Tokens are in thousands (100 = 100,000). Token expiry is counted from each refill.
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
        <CustomDropdown ariaLabel="Subscription offering" options={options} value={offeringId} onChange={setOfferingId} />
      </div>

      {offering ? (
        <div className="admin-table benefits-editor-table">
          <Table className="w-full text-left text-sm">
            <TableHeader className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500">
              <TableRow>
                <TableHead className="px-4 py-3">Package</TableHead>
                <TableHead className="px-4 py-3 w-28">Duration</TableHead>
                <TableHead className="px-4 py-3 w-32">Tokens</TableHead>
                <TableHead className="px-4 py-3 w-28">Diet generations</TableHead>
                <TableHead className="px-4 py-3 w-44">Cap period</TableHead>
                <TableHead className="px-4 py-3 w-52">Token expiry</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offering.packages.map((pkg) => {
                const row = rowFor(pkg.id);
                const off = !row.enabled || pkg.products.length === 0;
                const duration = describeDuration(pkg.products.find((p) => p.duration)?.duration);
                const capTooLong =
                  !off && duration && PERIOD_DAYS[row.period] > duration.days;
                return (
                  <TableRow key={pkg.id} className="border-b border-neutral-100 last:border-0">
                    <TableCell className="px-4 py-3">
                      <Label className="flex items-start gap-2">
                        <Checkbox
                          className="mt-1"
                          checked={row.enabled}
                          disabled={pkg.products.length === 0}
                          onCheckedChange={(checked) => setRow(pkg.id, { enabled: checked === true })}
                        />
                        <span>
                          <span className="block font-medium text-neutral-900">
                            {pkg.displayName || pkg.lookupKey}
                          </span>
                          <span className="block text-xs text-neutral-500">
                            {pkg.products.length
                              ? pkg.products.map((p) => p.storeIdentifier).join(", ")
                              : "No products attached"}
                          </span>
                        </span>
                      </Label>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-neutral-700">
                      {duration ? duration.label : <span className="text-neutral-400">One-time</span>}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="relative">
                        <Input aria-label={`${pkg.displayName || pkg.lookupKey} tokens in thousands`} type="number" min={0} step="any" disabled={off} value={row.tokensK}
                          onChange={(e) => setRow(pkg.id, { tokensK: e.target.value })}
                          className={`${inputClass} pr-7`} />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">
                          k
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <Input aria-label={`${pkg.displayName || pkg.lookupKey} diet generations`} type="number" min={0} step={1} disabled={off} value={row.diets}
                        onChange={(e) => setRow(pkg.id, { diets: e.target.value })} className={inputClass} />
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <NativeSelect aria-label={`${pkg.displayName || pkg.lookupKey} refill period`} className={inputClass} disabled={off} value={row.period} onChange={(event) => setRow(pkg.id, { period: event.target.value as PremiumPeriod })}>{PERIODS.map((period) => <NativeSelectOption key={period.value} value={period.value}>{period.label}</NativeSelectOption>)}</NativeSelect>
                      {capTooLong ? (
                        <p className="mt-1 text-[11px] text-amber-700">
                          Longer than the {duration.label} subscription — it ends before a refill.
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="px-4 py-3 space-y-2">
                      <NativeSelect aria-label={`${pkg.displayName || pkg.lookupKey} token expiry`} className={inputClass} disabled={off} value={row.expiry} onChange={(event) => setRow(pkg.id, { expiry: event.target.value as PremiumTokenExpiry })}>{EXPIRIES.map((expiry) => <NativeSelectOption key={expiry.value} value={expiry.value}>{expiry.label}</NativeSelectOption>)}</NativeSelect>
                      {row.expiry === "custom" ? (
                        <Input aria-label={`${pkg.displayName || pkg.lookupKey} token expiry days`} type="number" min={1} step={1} placeholder="Days" disabled={off}
                          value={row.expiryDays}
                          onChange={(e) => setRow(pkg.id, { expiryDays: e.target.value })}
                          className={inputClass} />
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
              {offering.packages.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="px-4 py-6 text-center text-neutral-500">
                    This offering has no packages.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      ) : null}

      <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <Label className="mb-1 block text-sm font-medium text-neutral-900">
            Free users: diet generations
          </Label>
          <Input aria-label="Free user diet generations" type="number" min={0} step={1} value={freeDiets}
            onChange={(e) => setFreeDiets(e.target.value)} className={inputClass} />
        </div>
        <div>
          <Label className="mb-1 block text-sm font-medium text-neutral-900">Per</Label>
          <CustomDropdown ariaLabel="Free diet period" dropUp options={FREE_PERIODS} value={freeDietPeriod}
            onChange={(period) => setFreeDietPeriod(period as PremiumPeriod)} />
        </div>
      <div>
        <Label className="mb-1 block text-sm font-medium text-neutral-900">
          Free users: reps history (days)
        </Label>
        <Input aria-label="Free user reps history days" type="number" min={1} step={1} placeholder="Unlimited" value={freeRepsDays}
          onChange={(e) => setFreeRepsDays(e.target.value)} className={inputClass} />
        <p className="mt-1 text-xs text-neutral-500">Premium users always see full history.</p>
      </div>
      </div>

      </div>
      <div className="admin-dialog-actions">
        <Button variant="outline" type="button" size="lg" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button variant="default"
          type="button"
          onClick={save}
          disabled={saving || Boolean(offeringsError)}
          size="lg"
        >
          {saving ? "Saving…" : "Save benefits"}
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

const PERIOD_LABELS: Record<PremiumPeriod, string> = { weekly: "Weekly", monthly: "Monthly", one_time: "Once per term" };

export function PremiumConfigForm({ config, offerings, offeringsError }: { config: PremiumConfig; offerings: RevenueCatOffering[]; offeringsError: string | null }) {
  const offering = offerings.find((item) => item.id === config.offeringId);
  return <ConfigurationWorkspace
    title="Subscription benefits"
    editLabel="Edit benefits"
    unavailable={Boolean(offeringsError)}
    renderEditor={(actions) => <PremiumConfigEditor config={config} offerings={offerings} offeringsError={offeringsError} {...actions} />}
    summary={<div className="space-y-4">
      {offeringsError && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Could not load RevenueCat offerings. Saved benefits are shown below; editing is disabled until the connection is available. {offeringsError}</p>}
      {config.offeringId && !offering && !offeringsError && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">The saved offering is not in the current RevenueCat catalogue.</p>}
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryMetric label="RevenueCat offering" value={offering?.displayName || config.offeringLookupKey || config.offeringId || "Not configured"} />
        <SummaryMetric label="Configured packages" value={config.packs.length} />
        <SummaryMetric label="Free diet generations" value={config.freeDietGenerations} detail={config.freeDietPeriod === "one_time" ? "Lifetime" : PERIOD_LABELS[config.freeDietPeriod]} />
        <SummaryMetric label="Free reps history" value={config.freeRepsHistoryDays == null ? "Unlimited" : `${config.freeRepsHistoryDays} days`} />
      </dl>
      {config.packs.length ? <div className="admin-table"><Table className="w-full text-left text-sm">
        <TableHeader className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600"><TableRow>{["Package", "Tokens", "Diets", "Refill period", "Token expiry"].map((label) => <TableHead scope="col" className="px-4 py-3" key={label}>{label}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{config.packs.map((pack) => <TableRow key={pack.packageId} className="border-b border-neutral-100 last:border-0">
          <TableCell className="px-4 py-4"><p className="font-semibold text-neutral-900">{pack.displayName || pack.packageLookupKey}</p><p className="mt-1 text-xs text-neutral-500">{pack.products.map((product) => product.storeIdentifier).join(", ") || "No store products"}</p></TableCell>
          <TableCell className="px-4 py-4 font-medium tabular-nums">{pack.tokens.toLocaleString("en-US")}</TableCell><TableCell className="px-4 py-4 tabular-nums">{pack.dietGenerations}</TableCell>
          <TableCell className="px-4 py-4">{PERIOD_LABELS[pack.period]}</TableCell><TableCell className="px-4 py-4">{pack.tokenExpiry === "custom" ? `${pack.tokenExpiryDays ?? "—"} days` : EXPIRIES.find((expiry) => expiry.value === pack.tokenExpiry)?.label || "End of subscription"}</TableCell>
        </TableRow>)}</TableBody>
      </Table></div> : <EmptyPanel>No premium packages are configured. Select Edit benefits to choose an offering and configure packages.</EmptyPanel>}
    </div>}
  />;
}
