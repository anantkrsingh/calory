"use client";

import type {
  PremiumConfig,
  PremiumPeriod,
  PremiumTokenExpiry,
  RevenueCatOffering,
} from "@fitness/types";
import { useState, useTransition } from "react";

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

export function PremiumConfigForm({
  config,
  offerings,
  offeringsError,
}: {
  config: PremiumConfig;
  offerings: RevenueCatOffering[];
  offeringsError: string | null;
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
      setMessage(result.error ? { ok: false, text: result.error } : { ok: true, text: "Saved." });
    });
  };

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-5">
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
        <CustomDropdown options={options} value={offeringId} onChange={setOfferingId} />
      </div>

      {offering ? (
        <div className="rounded-xl border border-neutral-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3">Package</th>
                <th className="px-4 py-3 w-28">Duration</th>
                <th className="px-4 py-3 w-32">Tokens</th>
                <th className="px-4 py-3 w-28">Diet generations</th>
                <th className="px-4 py-3 w-44">Cap period</th>
                <th className="px-4 py-3 w-52">Token expiry</th>
              </tr>
            </thead>
            <tbody>
              {offering.packages.map((pkg) => {
                const row = rowFor(pkg.id);
                const off = !row.enabled || pkg.products.length === 0;
                const duration = describeDuration(pkg.products.find((p) => p.duration)?.duration);
                const capTooLong =
                  !off && duration && PERIOD_DAYS[row.period] > duration.days;
                return (
                  <tr key={pkg.id} className="border-b border-neutral-100 last:border-0">
                    <td className="px-4 py-3">
                      <label className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={row.enabled}
                          disabled={pkg.products.length === 0}
                          onChange={(e) => setRow(pkg.id, { enabled: e.target.checked })}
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
                      </label>
                    </td>
                    <td className="px-4 py-3 text-neutral-700">
                      {duration ? duration.label : <span className="text-neutral-400">One-time</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="relative">
                        <input type="number" min={0} step="any" disabled={off} value={row.tokensK}
                          onChange={(e) => setRow(pkg.id, { tokensK: e.target.value })}
                          className={`${inputClass} pr-7`} />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">
                          k
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <input type="number" min={0} step={1} disabled={off} value={row.diets}
                        onChange={(e) => setRow(pkg.id, { diets: e.target.value })} className={inputClass} />
                    </td>
                    <td className="px-4 py-3">
                      <CustomDropdown options={PERIODS} value={row.period}
                        onChange={(period) => setRow(pkg.id, { period: period as PremiumPeriod })} />
                      {capTooLong ? (
                        <p className="mt-1 text-[11px] text-amber-700">
                          Longer than the {duration.label} subscription — it ends before a refill.
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 space-y-2">
                      <CustomDropdown options={EXPIRIES} value={row.expiry}
                        onChange={(expiry) => setRow(pkg.id, { expiry: expiry as PremiumTokenExpiry })} />
                      {row.expiry === "custom" ? (
                        <input type="number" min={1} step={1} placeholder="Days" disabled={off}
                          value={row.expiryDays}
                          onChange={(e) => setRow(pkg.id, { expiryDays: e.target.value })}
                          className={inputClass} />
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {offering.packages.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-neutral-500">
                    This offering has no packages.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="grid max-w-2xl grid-cols-3 gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-neutral-900">
            Free users: diet generations
          </label>
          <input type="number" min={0} step={1} value={freeDiets}
            onChange={(e) => setFreeDiets(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-neutral-900">Per</label>
          <CustomDropdown options={FREE_PERIODS} value={freeDietPeriod}
            onChange={(period) => setFreeDietPeriod(period as PremiumPeriod)} />
        </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-neutral-900">
          Free users: reps history (days)
        </label>
        <input type="number" min={1} step={1} placeholder="Unlimited" value={freeRepsDays}
          onChange={(e) => setFreeRepsDays(e.target.value)} className={inputClass} />
        <p className="mt-1 text-xs text-neutral-500">Premium users always see full history.</p>
      </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={saving || Boolean(offeringsError)}
          className="cursor-pointer rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {message ? (
          <span className={`text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>
            {message.text}
          </span>
        ) : null}
      </div>
    </section>
  );
}
