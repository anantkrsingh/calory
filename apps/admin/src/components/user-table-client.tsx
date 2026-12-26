"use client";
import { Badge } from "@/components/ui/badge";


import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";


import type { AppSettings, Paginated, PremiumPack, User } from "@fitness/types";
import { Edit3, MessageSquare, Sparkles } from "lucide-react";
import { TableAction } from "@/components/table-action";
import { useState } from "react";

import { EditUserModal } from "./edit-user-modal";

interface UserTableClientProps {
  users: User[];
  meta: Paginated<User>["meta"];
  packs: PremiumPack[];
  settings: AppSettings | null;
  page: number;
  search?: string;
}

function buildQueryUrl(page: number, search?: string): string {
  const params = new URLSearchParams({ page: String(page), limit: "20" });
  if (search) params.set("search", search);
  return params.toString();
}

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function formatTokenCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}k`;
  return String(count);
}

export function UserTableClient({
  users,
  meta,
  packs,
  settings,
  page,
  search,
}: UserTableClientProps) {
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const defaultCredits = settings?.freeChatsLimit ?? 5;

  return (
    <div>
      <div className="admin-table">
        <Table className="w-full text-left text-sm">
          <TableHeader className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500">
            <TableRow>
              <TableHead className="px-4 py-3">Name</TableHead>
              <TableHead className="px-4 py-3">Email</TableHead>
              <TableHead className="px-4 py-3">Role</TableHead>
              <TableHead className="px-4 py-3">Plan</TableHead>
              <TableHead className="px-4 py-3">Credits</TableHead>
              <TableHead className="px-4 py-3">Tokens used</TableHead>
              <TableHead className="px-4 py-3">Joined</TableHead>
              <TableHead className="px-4 py-3 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => {
              const remaining = user.remainingCredits ?? defaultCredits;
              const total = user.totalCredits ?? defaultCredits;
              const deletionDaysRemaining = user.scheduledDeletionDaysRemaining;
              return (
                <TableRow key={user.id} className="border-b border-neutral-100 hover:bg-neutral-50/60 transition">
                  <TableCell className="px-4 py-3 font-medium text-neutral-900">
                    {user.profile.displayName}
                    {deletionDaysRemaining !== undefined ? (
                      <div className="mt-1 text-xs font-medium text-red-600">
                        Scheduled for deletion, {deletionDaysRemaining}{" "}
                        {deletionDaysRemaining === 1 ? "Day" : "Days"} remaining
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-neutral-600">{user.email}</TableCell>
                  <TableCell className="px-4 py-3">
                    <Badge variant="outline"
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        user.role === "admin"
                          ? "bg-neutral-900 text-white"
                          : "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      {user.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    {user.planName ? (
                      <span className="rounded-md bg-indigo-50 border border-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">
                        {user.planName}
                      </span>
                    ) : (
                      <span className="text-xs text-neutral-400">Free</span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-100 rounded-md px-2 py-0.5 w-fit">
                      <Sparkles size={12} />
                      <span>
                        {remaining} / {total}
                      </span>
                    </div>
                    {user.tokenBalance ? (
                      <div className="mt-1 text-xs text-neutral-500">
                        +{user.tokenBalance.toLocaleString("en-US")} tokens
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-neutral-600" title={`${user.lifetimeInputTokens ?? 0} in / ${user.lifetimeOutputTokens ?? 0} out`}>
                    {formatTokenCount(user.lifetimeTotalTokens ?? 0)}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-neutral-500" suppressHydrationWarning>
                    {formatDate(user.createdAt)}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <TableAction label="Chats" href={`/users/${user.id}/chats`}><MessageSquare aria-hidden="true" /></TableAction>
                      <TableAction label="Edit User" onClick={() => setSelectedUser(user)}><Edit3 aria-hidden="true" /></TableAction>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="px-4 py-8 text-center text-neutral-500">
                  No users found.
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
          <div className="flex gap-2">
            {meta.hasPreviousPage ? (
              <a
                href={`?${buildQueryUrl(page - 1, search)}`}
                className="cursor-pointer rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50"
              >
                Previous
              </a>
            ) : null}
            {meta.hasNextPage ? (
              <a
                href={`?${buildQueryUrl(page + 1, search)}`}
                className="cursor-pointer rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50"
              >
                Next
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      <EditUserModal
        key={selectedUser?.id ?? "none"}
        user={selectedUser}
        packs={packs}
        defaultCredits={defaultCredits}
        isOpen={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
      />
    </div>
  );
}
