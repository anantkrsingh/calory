"use client";

import type { SupportTicket, TicketStatus } from "@fitness/types";
import { useActionState } from "react";

import { AdminDialog } from "@/components/admin-dialog";

import { updateTicketAction } from "./actions";

const STATUS_OPTIONS: { value: TicketStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in_review", label: "In review" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

export function TicketEditor({ ticket, onCancel, onSaved }: { ticket: SupportTicket; onCancel: () => void; onSaved: () => void }) {
  const [state, action, pending] = useActionState(async (previous: { error?: string; success?: boolean }, data: FormData) => { const result = await updateTicketAction(previous, data); if (result.success) onSaved(); return result; }, {});

  return (
    <AdminDialog title="Edit review" subtitle={ticket.subject} busy={pending} onClose={onCancel}>
    <form action={action}>
      <div className="grid gap-4 px-5 py-5 sm:px-6">
      <input type="hidden" name="id" value={ticket.id} />
      <div className="grid gap-1">
        <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Status
        </label>
        <select
          aria-label="Ticket status"
          name="status"
          defaultValue={ticket.status}
          className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-900 outline-none focus:border-neutral-900"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1">
        <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Admin note
        </label>
        <textarea
          aria-label="Admin note"
          name="adminNote"
          defaultValue={ticket.adminNote ?? ""}
          rows={3}
          className="resize-y rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-neutral-900"
          placeholder="Add a short note for the user."
        />
      </div>
      {state.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state.success ? (
        <p className="text-sm text-emerald-700">Ticket updated.</p>
      ) : null}
      </div>
      <div className="admin-dialog-actions">
      <button type="button" className="admin-secondary-button" onClick={onCancel} disabled={pending}>Cancel</button>
      <button
        type="submit"
        disabled={pending}
        className="admin-primary-button"
      >
        {pending ? "Saving…" : "Save review"}
      </button>
      </div>
    </form>
    </AdminDialog>
  );
}
