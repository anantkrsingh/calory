"use client";

import { ChevronDown, Search } from "lucide-react";
import { useId, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Option = { value: string; label: string };

interface MultiSelectDropdownProps {
  label: string;
  options: Option[];
  value: string[];
  onChange: (next: string[]) => void;
  required?: boolean;
  disabled?: boolean;
}

export function MultiSelectDropdown({
  label, options, value, onChange, required = false, disabled = false,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const labelId = useId();
  const summaryId = useId();
  const summary = value.map((item) => options.find((option) => option.value === item)?.label ?? item).join(", ");
  const filtered = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="min-w-0">
      <Label id={labelId} className="mb-1 text-xs">{label}{required && " *"}</Label>
      <Popover open={open} onOpenChange={(next) => { setOpen(next); if (next) setQuery(""); }}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" disabled={disabled} aria-labelledby={labelId} aria-describedby={summaryId}
            className="min-h-11 w-full justify-between gap-2">
            <span id={summaryId} title={summary || undefined} className={`min-w-0 flex-1 truncate text-left ${value.length ? "text-foreground" : "text-muted-foreground"}`}>{summary || "Select muscles…"}</span>
            {value.length > 0 && <Badge variant="secondary" aria-hidden="true">{value.length}</Badge>}
            <ChevronDown aria-hidden="true" className={open ? "rotate-180" : ""} />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] max-h-[var(--radix-popover-content-available-height)] overflow-auto p-2">
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" aria-label={`Search ${label.toLowerCase()}`} autoComplete="off" placeholder="Search muscles…" value={query}
              onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} className="pl-9" />
          </div>
          <div role="group" aria-label={`${label} options`} className="mt-2 max-h-44 overflow-y-auto overscroll-contain">
            {filtered.map((option) => (
              <Label key={option.value} htmlFor={`${labelId}-${option.value}`} className="min-h-9 cursor-pointer rounded-md px-2 py-1.5 text-sm font-normal hover:bg-accent">
                <Checkbox id={`${labelId}-${option.value}`} aria-label={option.label} checked={value.includes(option.value)} disabled={disabled}
                  onCheckedChange={(checked) => onChange(checked === true ? [...value, option.value] : value.filter((item) => item !== option.value))} />
                <span className="min-w-0 break-words">{option.label}</span>
              </Label>
            ))}
            {filtered.length === 0 && <p role="status" className="px-2 py-3 text-sm text-muted-foreground">No matching muscles.</p>}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
            <span aria-live="polite" className="text-xs text-muted-foreground">{value.length} selected</span>
            <Button type="button" size="sm" variant="secondary" onClick={() => setOpen(false)}>Done</Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
