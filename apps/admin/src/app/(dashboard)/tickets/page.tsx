import { Badge } from "@/components/ui/badge";
import type { Paginated, SupportTicket, TicketStatus } from "@fitness/types";
import type { Metadata } from "next";
import Link from "next/link";

import { apiFetch } from "@/lib/api";

import { TicketTable } from "./ticket-table";

export const metadata: Metadata = { title: "Support Tickets — Fitness Admin" };

const FILTERS: Array<{ label: string; value?: TicketStatus }> = [
  { label: "All" },
  { label: "Open", value: "open" },
  { label: "In review", value: "in_review" },
  { label: "Resolved", value: "resolved" },
  { label: "Closed", value: "closed" },
];

function buildQuery(page: number, status?: string): string {
  const params = new URLSearchParams({ page: String(page), limit: "20" });
  if (status) params.set("status", status);
  return params.toString();
}

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string }>;
}) {
  const { page: pageParam, status } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const { items: tickets, meta } = await apiFetch<Paginated<SupportTicket>>(
    `/tickets/admin?${buildQuery(page, status)}`,
  );

  return (
    <div className="admin-page">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1>Support tickets</h1>
          <Badge variant="outline" className="admin-count">{meta.total}<span className="sr-only"> total tickets</span></Badge>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((filter) => {
          const active = (filter.value ?? "") === (status ?? "");
          const href = filter.value ? `/tickets?status=${filter.value}` : "/tickets";
          return (
            <Link
              key={filter.label}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                active
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {filter.label}
            </Link>
          );
        })}
      </div>

      <TicketTable tickets={tickets} />

      {meta.totalPages > 1 ? (
        <div className="mt-6 flex items-center justify-between text-sm">
          <Link
            href={`/tickets?${buildQuery(Math.max(1, page - 1), status)}`}
            className={`rounded-md border border-neutral-200 px-3 py-2 font-medium ${
              meta.hasPreviousPage
                ? "text-neutral-700 hover:bg-neutral-50"
                : "pointer-events-none text-neutral-300"
            }`}
          >
            Previous
          </Link>
          <span className="text-neutral-500">
            Page {meta.page} of {meta.totalPages}
          </span>
          <Link
            href={`/tickets?${buildQuery(page + 1, status)}`}
            className={`rounded-md border border-neutral-200 px-3 py-2 font-medium ${
              meta.hasNextPage
                ? "text-neutral-700 hover:bg-neutral-50"
                : "pointer-events-none text-neutral-300"
            }`}
          >
            Next
          </Link>
        </div>
      ) : null}
    </div>
  );
}
