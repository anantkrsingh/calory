import type {
  ChatCreditPurchase,
  ChatCreditsConfig,
  Paginated,
  RevenueCatOffering,
} from "@fitness/types";
import type { Metadata } from "next";

import { ApiError, apiFetch } from "@/lib/api";

import { ChatCreditsConfigForm } from "./config-form";

export const metadata: Metadata = { title: "Chat tokens — Fitness Admin" };

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

export default async function ChatCreditsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  const [config, offeringsResult, purchases] = await Promise.all([
    apiFetch<ChatCreditsConfig>("/chat-credits/admin/config"),
    apiFetch<RevenueCatOffering[]>("/chat-credits/admin/revenuecat-offerings").then(
      (offerings) => ({ offerings, error: null }),
      (error: unknown) => ({
        offerings: [] as RevenueCatOffering[],
        error: error instanceof ApiError ? error.message : "Could not load RevenueCat offerings.",
      }),
    ),
    apiFetch<Paginated<ChatCreditPurchase>>(
      `/chat-credits/admin/purchases?page=${page}&limit=20`,
    ),
  ]);
  const { items, meta } = purchases;

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">Chat tokens</h1>
        <p className="text-sm text-neutral-500">
          Token packs users can buy in chat once their free/plan message credits run out. Each reply then deducts the tokens it used.
        </p>
      </div>

      <ChatCreditsConfigForm
        config={config}
        offerings={offeringsResult.offerings}
        offeringsError={offeringsResult.error}
      />

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-neutral-900">Purchase history</h2>
          <span className="text-sm text-neutral-500">{meta.total} purchases</span>
        </div>
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Credits</th>
                <th className="px-4 py-3">Revenue (USD)</th>
                <th className="px-4 py-3">Store</th>
                <th className="px-4 py-3">Transaction</th>
              </tr>
            </thead>
            <tbody>
              {items.map((purchase) => (
                <tr key={purchase.id} className="border-b border-neutral-100">
                  <td className="px-4 py-3 text-xs text-neutral-500" suppressHydrationWarning>
                    {formatDate(purchase.purchasedAt)}
                  </td>
                  <td className="px-4 py-3 text-neutral-900">{purchase.userEmail ?? purchase.userId}</td>
                  <td className="px-4 py-3 text-neutral-600">
                    {purchase.storeIdentifier ?? purchase.productId}
                  </td>
                  <td className="px-4 py-3 font-medium text-amber-700">
                    <span className={purchase.refundedAt ? "line-through text-neutral-400" : ""}>
                      +{purchase.tokens.toLocaleString("en-US")}
                    </span>
                    {purchase.refundedAt ? (
                      <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-[11px] text-red-700">Refunded</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-neutral-600">
                    {purchase.revenueUsd != null ? `$${purchase.revenueUsd.toFixed(2)}` : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-600">
                    {purchase.store ?? "—"}
                    {purchase.environment === "sandbox" ? (
                      <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-neutral-500">
                        sandbox
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-500">
                    {purchase.storeTransactionId ?? purchase.revenueCatPurchaseId}
                  </td>
                </tr>
              ))}
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-neutral-500">
                    No token purchases yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {meta.totalPages > 1 ? (
          <div className="mt-4 flex items-center justify-between text-sm text-neutral-600">
            <span>
              Page {meta.page} of {meta.totalPages}
            </span>
            <div className="flex gap-2">
              {meta.hasPreviousPage ? (
                <a href={`?page=${page - 1}`} className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                  Previous
                </a>
              ) : null}
              {meta.hasNextPage ? (
                <a href={`?page=${page + 1}`} className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                  Next
                </a>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
