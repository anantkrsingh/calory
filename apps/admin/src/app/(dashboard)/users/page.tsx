import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AppSettings, Paginated, PremiumConfig, User } from "@fitness/types";
import type { Metadata } from "next";

import { UserTableClient } from "@/components/user-table-client";
import { apiFetch } from "@/lib/api";

export const metadata: Metadata = { title: "Users — Fitness Admin" };

function buildQuery(page: number, search?: string): string {
  const params = new URLSearchParams({ page: String(page), limit: "20" });
  if (search) params.set("search", search);
  return params.toString();
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  const { page: pageParam, search } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  const [usersRes, premium, settingsRes] = await Promise.all([
    apiFetch<Paginated<User>>(`/users?${buildQuery(page, search)}`),
    apiFetch<PremiumConfig>("/subscriptions/admin/config").catch(() => null),
    apiFetch<AppSettings>("/settings").catch(() => null),
  ]);

  const { items: users, meta } = usersRes;

  return (
    <div className="admin-page">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1>Users</h1>
          <Badge variant="outline" className="admin-count">{meta.total}<span className="sr-only"> total accounts</span></Badge>
        </div>
        <form method="get" className="flex min-w-0 flex-wrap gap-2">
          <Input
            type="search"
            name="search"
            defaultValue={search}
            placeholder="Search by email or name…" aria-label="Search users"
            className="w-full min-w-0 sm:w-64 rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-neutral-900 bg-white"
          />
          <Button variant="ghost"
            type="submit"
            className="cursor-pointer rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 transition"
          >
            Search
          </Button>
        </form>
      </div>

      <UserTableClient
        users={users}
        meta={meta}
        packs={premium?.packs ?? []}
        settings={settingsRes}
        page={page}
        search={search}
      />
    </div>
  );
}

