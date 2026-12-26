"use client";
import { Card } from "@/components/ui/card";


import { Button } from "@/components/ui/button";


import { Pencil, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";

/** Saved configuration is readable by default. The summary stays mounted underneath the modal editor; drafts only exist while editing. */
export function ConfigurationWorkspace({ title, summary, renderEditor, editLabel = "Edit configuration", unavailable }: {
  title: string;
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
    if (didSave) router.refresh();
  };
  return (
    <section className="min-w-0 space-y-4" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={headingId} className="text-lg font-semibold text-neutral-900">{title}</h2>
        </div>
        <Button variant="default" type="button" disabled={unavailable} onClick={() => { setSaved(false); setEditing(true); }} size="lg">
            <Pencil aria-hidden="true" size={16} />{editLabel}
        </Button>
      </div>
      <div role="status" aria-live="polite">
        {saved && <p className="flex items-center gap-2 text-sm font-medium text-emerald-700"><ShieldCheck aria-hidden="true" size={17} />Changes saved.</p>}
      </div>
      {summary}
      {editing && renderEditor({ onCancel: () => close(), onSaved: () => close(true) })}
    </section>
  );
}

export function SummaryMetric({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return <Card className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
    <dt className="text-xs font-medium text-neutral-500">{label}</dt>
    <dd className="mt-2 break-words text-xl font-semibold tracking-tight text-neutral-900 tabular-nums">{value}</dd>
    {detail && <dd className="mt-1 text-xs text-neutral-500">{detail}</dd>}
  </Card>;
}

export function EmptyPanel({ children }: { children: ReactNode }) {
  return <Card className="rounded-xl border border-dashed border-neutral-300 bg-white px-5 py-10 text-center text-sm leading-6 text-neutral-500">{children}</Card>;
}
