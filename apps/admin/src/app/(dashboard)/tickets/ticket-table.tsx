"use client";

import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";


import type { SupportTicket, TicketStatus } from "@fitness/types";
import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { TableAction } from "@/components/table-action";
import { AdminDialog } from "@/components/admin-dialog";
import { TicketEditor } from "./ticket-review-form";

const STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open", in_review: "In review", resolved: "Resolved", closed: "Closed",
};
const STATUS_CLASSES: Record<TicketStatus, string> = {
  open: "bg-blue-50 text-blue-700",
  in_review: "bg-amber-50 text-amber-700",
  resolved: "bg-emerald-50 text-emerald-700",
  closed: "bg-neutral-100 text-neutral-600",
};
const EVENT_LABELS = {
  created: "Ticket created", comment: "Comment", status_change: "Status changed", reopened: "Ticket reopened",
} as const;
const dateFormatter = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

function StatusBadge({ status }: { status: TicketStatus }) {
  return <Badge variant="outline" className={STATUS_CLASSES[status]}>{STATUS_LABELS[status]}</Badge>;
}

function TicketDetails({ ticket, onClose }: { ticket: SupportTicket; onClose: () => void }) {
  return (
    <AdminDialog title="Ticket details" subtitle={ticket.subject} wide onClose={onClose}>
      <div className="space-y-5 px-5 py-5 sm:px-6">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="min-w-0 rounded-xl border border-neutral-200 p-3">
            <dt className="text-xs text-neutral-500">Submitted by</dt>
            <dd className="mt-1 break-words text-sm font-semibold">{ticket.userDisplayName || "User"}</dd>
            <dd className="break-all text-xs text-neutral-600">{ticket.userEmail || ticket.userId}</dd>
          </div>
          <div className="rounded-xl border border-neutral-200 p-3">
            <dt className="text-xs text-neutral-500">Status</dt>
            <dd className="mt-1"><StatusBadge status={ticket.status} /></dd>
          </div>
          <div className="rounded-xl border border-neutral-200 p-3">
            <dt className="text-xs text-neutral-500">Created (UTC)</dt>
            <dd className="mt-1 text-sm font-medium"><time dateTime={ticket.createdAt}>{dateFormatter.format(new Date(ticket.createdAt))}</time></dd>
          </div>
        </dl>
        <section className="rounded-xl border border-neutral-200 p-4">
          <h3 className="text-sm font-semibold text-neutral-900">Message</h3>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-neutral-700">{ticket.message}</p>
          {ticket.attachments.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {ticket.attachments.map((attachment, index) => (
                <Button key={attachment.publicId} variant="outline" asChild><a href={attachment.url} target="_blank" rel="noreferrer">
                  Attachment {index + 1}{attachment.bytes ? ` · ${(attachment.bytes / (1024 * 1024)).toFixed(1)} MB` : ""}
                </a></Button>
              ))}
            </div>
          )}
        </section>
        <section className="rounded-xl border border-neutral-200 p-4">
          <h3 className="text-sm font-semibold text-neutral-900">Admin review</h3>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-neutral-600">{ticket.adminNote || "No admin note yet."}</p>
        </section>
        <section className="rounded-xl border border-neutral-200 p-4">
          <h3 className="text-sm font-semibold text-neutral-900">Timeline ({ticket.timeline.length})</h3>
          {ticket.timeline.length > 0 ? (
            <ol className="mt-3 grid gap-4">
              {ticket.timeline.map((event) => (
                <li key={event.id} className="border-l-2 border-neutral-300 pl-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-neutral-900">
                      {event.type === "status_change" && event.toStatus
                        ? `Status changed to ${STATUS_LABELS[event.toStatus]}` : EVENT_LABELS[event.type]}
                    </p>
                    <time className="text-xs text-neutral-500" dateTime={event.createdAt}>{dateFormatter.format(new Date(event.createdAt))}</time>
                  </div>
                  <p className="break-words text-xs text-neutral-500">
                    {event.actorRole === "admin" ? "Admin" : "User"}{event.actorName ? ` · ${event.actorName}` : ""}
                  </p>
                  {event.message && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-neutral-700">{event.message}</p>}
                </li>
              ))}
            </ol>
          ) : <p className="mt-2 text-sm text-neutral-500">No timeline events yet.</p>}
        </section>
      </div>
      <div className="admin-dialog-actions"><Button variant="outline" type="button" size="lg" onClick={onClose}>Close</Button></div>
    </AdminDialog>
  );
}

export function TicketTable({ tickets }: { tickets: SupportTicket[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<{ id: string; mode: "view" | "edit" } | null>(null);
  const [saved, setSaved] = useState(false);
  const ticket = selected ? tickets.find((item) => item.id === selected.id) : undefined;
  const close = () => setSelected(null);

  return (
    <>
      <div role="status" aria-live="polite">{saved && <p className="mb-3 text-sm font-medium text-emerald-700">Review saved.</p>}</div>
      <div className="admin-table">
        <Table className="w-full text-left text-sm">
          <TableHeader className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-500">
            <TableRow>
              {["Subject", "User", "Status", "Created (UTC)", "Attachments"].map((label) => <TableHead key={label} scope="col" className="px-4 py-3">{label}</TableHead>)}
              <TableHead scope="col" className="min-w-[100px] px-4 py-3 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets.map((item) => (
              <TableRow key={item.id} className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
                <TableCell className="min-w-[180px] px-4 py-4"><p className="max-w-sm break-words font-semibold text-neutral-900">{item.subject}</p></TableCell>
                <TableCell className="min-w-[160px] px-4 py-4"><p className="break-words font-medium text-neutral-800">{item.userDisplayName || "User"}</p><p className="break-all text-xs text-neutral-500">{item.userEmail || item.userId}</p></TableCell>
                <TableCell className="px-4 py-4"><StatusBadge status={item.status} /></TableCell>
                <TableCell className="min-w-[150px] px-4 py-4 text-xs text-neutral-600"><time dateTime={item.createdAt}>{dateFormatter.format(new Date(item.createdAt))}</time></TableCell>
                <TableCell className="px-4 py-4 tabular-nums text-neutral-600">{item.attachments.length}</TableCell>
                <TableCell className="px-4 py-4">
                  <div className="flex justify-end gap-2">
                    <TableAction label="View" onClick={() => { setSaved(false); setSelected({ id: item.id, mode: "view" }); }}><Eye aria-hidden="true" /></TableAction>
                    <TableAction label="Edit review" onClick={() => { setSaved(false); setSelected({ id: item.id, mode: "edit" }); }}><Pencil aria-hidden="true" /></TableAction>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {tickets.length === 0 && <TableRow><TableCell colSpan={6} className="px-4 py-10 text-center text-neutral-500">No tickets found.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      {ticket && selected?.mode === "view" && <TicketDetails key={ticket.id} ticket={ticket} onClose={close} />}
      {ticket && selected?.mode === "edit" && <TicketEditor key={ticket.id} ticket={ticket} onCancel={close} onSaved={() => { close(); setSaved(true); router.refresh(); }} />}
    </>
  );
}
