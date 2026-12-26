"use client";
import { Badge } from "@/components/ui/badge";


import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";


import type { NotificationCampaign, Paginated } from "@fitness/types";
import { Plus } from "lucide-react";
import Link from "next/link";
import { Eye, XCircle } from "lucide-react";
import { TableAction } from "@/components/table-action";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { cancelNotificationAction } from "@/lib/notification-actions";
import { CampaignStatusBadge } from "./status-badge";
import { NewNotificationModal } from "./new-notification-modal";

const STATUS_TABS = [
  { value: undefined, label: "All" },
  { value: "scheduled", label: "Scheduled" },
  { value: "sending", label: "Sending" },
  { value: "sent", label: "Sent" },
  { value: "canceled", label: "Canceled" },
  { value: "failed", label: "Failed" },
] as const;

function formatDateTime(value?: string): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const PLATFORM_LABEL: Record<NotificationCampaign["targetPlatform"], string> = {
  all: "",
  ios: " · iOS only",
  android: " · Android only",
};

function targetLabel(campaign: NotificationCampaign): string {
  const base =
    campaign.targetType === "all"
      ? "All users"
      : (() => {
          const count = campaign.targetUserIds?.length ?? 0;
          return `${count} user${count === 1 ? "" : "s"}`;
        })();
  return `${base}${PLATFORM_LABEL[campaign.targetPlatform]}`;
}

function buildQueryUrl(page: number, status?: string): string {
  const params = new URLSearchParams({ page: String(page) });
  if (status) params.set("status", status);
  return params.toString();
}

interface NotificationsPageClientProps {
  campaigns: NotificationCampaign[];
  meta: Paginated<NotificationCampaign>["meta"];
  page: number;
  status?: string;
}

export function NotificationsPageClient({
  campaigns,
  meta,
  page,
  status,
}: NotificationsPageClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCancel = (id: string) => {
    if (!window.confirm("Cancel this scheduled notification?")) return;
    setCancelingId(id);
    startTransition(async () => {
      try {
        await cancelNotificationAction(id);
        router.refresh();
      } finally {
        setCancelingId(null);
      }
    });
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1>Notifications</h1>
          <Badge variant="outline" className="admin-count">{meta.total}<span className="sr-only"> sent or scheduled notifications</span></Badge>
        </div>
        <Button variant="ghost"
          onClick={() => setModalOpen(true)}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-800"
        >
          <Plus size={16} />
          New notification
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {STATUS_TABS.map((tab) => (
          <Link
            key={tab.label}
            href={`?${buildQueryUrl(1, tab.value)}`}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              status === tab.value
                ? "bg-neutral-900 text-white"
                : "bg-white text-neutral-600 border border-neutral-200 hover:bg-neutral-50"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <div className="admin-table">
        <Table className="w-full text-left text-sm">
          <TableHeader className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500">
            <TableRow>
              <TableHead className="px-4 py-3">Title</TableHead>
              <TableHead className="px-4 py-3">Target</TableHead>
              <TableHead className="px-4 py-3">Status</TableHead>
              <TableHead className="px-4 py-3">Delivered</TableHead>
              <TableHead className="px-4 py-3">Failed</TableHead>
              <TableHead className="px-4 py-3">When</TableHead>
              <TableHead className="px-4 py-3 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {campaigns.map((campaign) => (
              <TableRow
                key={campaign.id}
                className="border-b border-neutral-100 transition hover:bg-neutral-50/60"
              >
                <TableCell className="px-4 py-3">
                  <Link
                    href={`/notifications/${campaign.id}`}
                    className="font-medium text-neutral-900 hover:underline"
                  >
                    {campaign.title}
                  </Link>
                  <p className="mt-0.5 max-w-xs truncate text-xs text-neutral-500">
                    {campaign.body}
                  </p>
                </TableCell>
                <TableCell className="px-4 py-3 text-neutral-600">{targetLabel(campaign)}</TableCell>
                <TableCell className="px-4 py-3">
                  <CampaignStatusBadge status={campaign.status} />
                </TableCell>
                <TableCell className="px-4 py-3 text-neutral-600">
                  {campaign.counts.delivered} / {campaign.recipientCount}
                </TableCell>
                <TableCell className="px-4 py-3">
                  {campaign.counts.failed > 0 ? (
                    <span className="font-medium text-red-600">{campaign.counts.failed}</span>
                  ) : (
                    <span className="text-neutral-400">0</span>
                  )}
                </TableCell>
                <TableCell className="px-4 py-3 text-xs text-neutral-500">
                  {formatDateTime(campaign.sentAt ?? campaign.scheduledAt)}
                </TableCell>
                <TableCell className="px-4 py-3 text-right">
                  {campaign.status === "scheduled" ? (
                    <TableAction label="Cancel" destructive disabled={isPending && cancelingId === campaign.id} onClick={() => handleCancel(campaign.id)}><XCircle aria-hidden="true" /></TableAction>
                  ) : (
                    <TableAction label="View" href={`/notifications/${campaign.id}`}><Eye aria-hidden="true" /></TableAction>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {campaigns.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="px-4 py-8 text-center text-neutral-500">
                  No notifications yet.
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
                href={`?${buildQueryUrl(page - 1, status)}`}
                className="cursor-pointer rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50"
              >
                Previous
              </a>
            ) : null}
            {meta.hasNextPage ? (
              <a
                href={`?${buildQueryUrl(page + 1, status)}`}
                className="cursor-pointer rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50"
              >
                Next
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      <NewNotificationModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
