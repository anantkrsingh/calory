import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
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
    <div className="admin-page space-y-6">
      <h1>Chat tokens</h1>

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
        <div className="admin-table">
          <Table className="w-full text-left text-sm">
            <TableHeader className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500">
              <TableRow>
                <TableHead className="px-4 py-3">Date</TableHead>
                <TableHead className="px-4 py-3">User</TableHead>
                <TableHead className="px-4 py-3">Product</TableHead>
                <TableHead className="px-4 py-3">Credits</TableHead>
                <TableHead className="px-4 py-3">Revenue (USD)</TableHead>
                <TableHead className="px-4 py-3">Store</TableHead>
                <TableHead className="px-4 py-3">Transaction</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((purchase) => (
                <TableRow key={purchase.id} className="border-b border-neutral-100">
                  <TableCell className="px-4 py-3 text-xs text-neutral-500" suppressHydrationWarning>
                    {formatDate(purchase.purchasedAt)}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-neutral-900">{purchase.userEmail ?? purchase.userId}</TableCell>
                  <TableCell className="px-4 py-3 text-neutral-600">
                    {purchase.storeIdentifier ?? purchase.productId}
                  </TableCell>
                  <TableCell className="px-4 py-3 font-medium text-amber-700">
                    <span className={purchase.refundedAt ? "line-through text-neutral-400" : ""}>
                      +{purchase.tokens.toLocaleString("en-US")}
                    </span>
                    {purchase.refundedAt ? (
                      <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-[11px] text-red-700">Refunded</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-neutral-600">
                    {purchase.revenueUsd != null ? `$${purchase.revenueUsd.toFixed(2)}` : "—"}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-neutral-600">
                    {purchase.store ?? "—"}
                    {purchase.environment === "sandbox" ? (
                      <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-neutral-500">
                        sandbox
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="px-4 py-3 font-mono text-xs text-neutral-500">
                    {purchase.storeTransactionId ?? purchase.revenueCatPurchaseId}
                  </TableCell>
                </TableRow>
              ))}
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="px-4 py-8 text-center text-neutral-500">
                    No token purchases yet.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>

        {meta.totalPages > 1 ? (
          <div className="mt-4 flex items-center justify-between text-sm text-neutral-600">
            <span>
              Page {meta.page} of {meta.totalPages}
            </span>
            <div className="flex min-w-0 flex-wrap gap-2">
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
