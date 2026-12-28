"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";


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
      <Input type="hidden" name="id" value={ticket.id} />
      <div className="grid gap-1">
        <Label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Status
        </Label>
        <NativeSelect
          aria-label="Ticket status"
          name="status"
          defaultValue={ticket.status}
          className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-900 outline-none focus:border-neutral-900"
        >
          {STATUS_OPTIONS.map((option) => (
            <NativeSelectOption key={option.value} value={option.value}>
              {option.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1">
        <Label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Admin note
        </Label>
        <Textarea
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
      <Button variant="outline" type="button" size="lg" onClick={onCancel} disabled={pending}>Cancel</Button>
      <Button variant="default"
        type="submit"
        disabled={pending}
        size="lg"
      >
        {pending ? "Saving…" : "Save review"}
      </Button>
      </div>
    </form>
    </AdminDialog>
  );
}
