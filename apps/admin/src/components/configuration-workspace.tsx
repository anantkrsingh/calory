"use client";

import { Pencil, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";

/** Saved configuration is readable by default. Drafts only exist while editing. */
export function ConfigurationWorkspace({ title, description, summary, renderEditor, editLabel = "Edit configuration", unavailable }: {
  title: string;
  description: string;
  summary: ReactNode;
  renderEditor: (actions: { onCancel: () => void; onSaved: () => void }) => ReactNode;
  editLabel?: string;
  unavailable?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const router = useRouter();
  const headingId = useId();
  const close = (didSave = false) => {
    setEditing(false);
    setSaved(didSave);
    // The heading stays mounted, so keyboard users return to the overview.
    document.getElementById(headingId)?.focus();
    if (didSave) router.refresh();
  };
  return (
    <section className="min-w-0 space-y-4" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 tabIndex={-1} id={headingId} className="text-lg font-semibold text-neutral-900">{title}</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-neutral-500">{description}</p>
        </div>
        {!editing && (
          <button type="button" disabled={unavailable} onClick={() => { setSaved(false); setEditing(true); }} className="admin-primary-button">
            <Pencil aria-hidden="true" size={16} />{editLabel}
          </button>
        )}
      </div>
      <div role="status" aria-live="polite">
        {saved && <p className="flex items-center gap-2 text-sm font-medium text-emerald-700"><ShieldCheck aria-hidden="true" size={17} />Changes saved.</p>}
      </div>
      {editing ? (
        <div className="space-y-3">
          <p className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-900">Editing configuration. Changes are not applied until you save.</p>
          {renderEditor({ onCancel: () => close(), onSaved: () => close(true) })}
        </div>
      ) : summary}
    </section>
  );
}

export function SummaryMetric({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return <div className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
    <dt className="text-xs font-medium text-neutral-500">{label}</dt>
    <dd className="mt-2 break-words text-xl font-semibold tracking-tight text-neutral-900 tabular-nums">{value}</dd>
    {detail && <dd className="mt-1 text-xs text-neutral-500">{detail}</dd>}
  </div>;
}

export function EmptyPanel({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-5 py-10 text-center text-sm leading-6 text-neutral-500">{children}</div>;
}
