"use client";

import { ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

type Option = { value: string; label: string };

interface MultiSelectDropdownProps {
  label: string;
  options: Option[];
  value: string[];
  onChange: (next: string[]) => void;
  required?: boolean;
  disabled?: boolean;
}

/** Compact, searchable disclosure with native checkboxes; no single-select
 * behavior is imposed on a field whose API expects an array. */
export function MultiSelectDropdown({
  label, options, value, onChange, required = false, disabled = false,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const summaryId = useId();
  const panelId = useId();
  const summary = value.map((item) => options.find((option) => option.value === item)?.label ?? item).join(", ");
  const filtered = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div
      ref={root}
      className={`relative min-w-0 ${open ? "z-30" : ""}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <span id={labelId} className="mb-1 block text-xs font-medium text-neutral-700">
        {label}{required && " *"}
      </span>
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-labelledby={labelId}
        aria-describedby={summaryId}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setQuery("");
          setOpen((current) => !current);
        }}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-left text-sm shadow-xs hover:border-neutral-300 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span id={summaryId} title={summary || undefined} className={`min-w-0 truncate ${value.length ? "font-medium text-neutral-800" : "text-neutral-500"}`}>
          {summary || "Select muscles…"}
        </span>
        {value.length > 0 && <span aria-hidden="true" className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">{value.length}</span>}
        <ChevronDown aria-hidden="true" size={16} className={`shrink-0 text-neutral-500 ${open ? "rotate-180" : ""}`} />
      </button>
      <div id={panelId} hidden={!open} className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-neutral-200 bg-white p-2 shadow-xl">
        <div className="relative">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            ref={search}
            type="search"
            aria-label={`Search ${label.toLowerCase()}`}
            autoComplete="off"
            placeholder="Search muscles…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
            className="w-full rounded-lg border border-neutral-300 py-2 pl-9 pr-2 text-sm text-neutral-900"
          />
        </div>
        <div role="group" aria-label={`${label} options`} className="mt-2 max-h-44 overflow-y-auto overscroll-contain">
          {filtered.map((option) => (
            <label key={option.value} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-neutral-700 hover:bg-neutral-50">
              <input
                type="checkbox"
                checked={value.includes(option.value)}
                disabled={disabled}
                onChange={(event) => onChange(event.target.checked
                  ? [...value, option.value]
                  : value.filter((item) => item !== option.value))}
                className="size-4 shrink-0 accent-orange-700"
              />
              <span className="min-w-0 break-words">{option.label}</span>
            </label>
          ))}
          {filtered.length === 0 && <p role="status" className="px-2 py-3 text-sm text-neutral-500">No matching muscles.</p>}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-neutral-100 pt-2">
          <span aria-live="polite" className="text-xs text-neutral-500">{value.length} selected</span>
          <button type="button" onClick={close} className="cursor-pointer rounded-md bg-neutral-100 px-3 py-1.5 text-sm font-medium text-neutral-800 hover:bg-neutral-200">Done</button>
        </div>
      </div>
    </div>
  );
}
