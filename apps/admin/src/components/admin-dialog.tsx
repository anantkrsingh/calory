"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

/** Native modal dialog: the background becomes inert, keyboard focus is trapped,
 * Escape cancels (except during a write), and focus returns to the opener. */
export function AdminDialog({ title, subtitle, children, onClose, busy = false, wide = false, extraWide = false }: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  wide?: boolean;
  extraWide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); event.stopPropagation(); if (!busy) onClose(); }} className={`admin-dialog ${extraWide ? "max-w-6xl" : wide ? "max-w-4xl" : "max-w-xl"}`}>
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-neutral-200 bg-white px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 id={titleId} className="break-words text-lg font-semibold text-neutral-900">{title}</h2>
          {subtitle && <p className="mt-1 break-words text-sm text-neutral-500">{subtitle}</p>}
        </div>
        <button type="button" disabled={busy} onClick={onClose} aria-label="Close dialog" className="admin-icon-button"><X aria-hidden="true" size={20} /></button>
      </header>
      {children}
    </dialog>
  );
}
