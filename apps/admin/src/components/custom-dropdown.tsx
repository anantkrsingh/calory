"use client";

import { Check, ChevronDown } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface CustomDropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  icon?: string;
}

interface CustomDropdownProps {
  options: CustomDropdownOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  dropUp?: boolean;
  ariaLabel?: string;
}

export function CustomDropdown({
  options, value, onChange, placeholder = "Select an option", className = "", dropUp = false, ariaLabel,
}: CustomDropdownProps) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);
  return (
    <div className={`w-full min-w-0 ${className}`}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" className="min-h-10 w-full justify-between gap-2" aria-label={ariaLabel ? `${ariaLabel}: ${selected?.label || placeholder}` : undefined}
            onKeyDown={(event) => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setOpen(true); } }}>
            <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
              {selected?.icon && <img src={selected.icon} alt="" className="size-4 shrink-0" />}
              <span className="truncate">{selected?.label || placeholder}</span>
            </span>
            <ChevronDown aria-hidden="true" className={open ? "rotate-180" : ""} />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" side={dropUp ? "top" : "bottom"} className="w-[var(--radix-popover-trigger-width)] max-h-[min(15rem,var(--radix-popover-content-available-height))] overflow-auto p-1">
          <div ref={list} onKeyDown={(event) => {
            if (!["ArrowDown","ArrowUp","Home","End"].includes(event.key)) return;
            const items = Array.from(list.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
            if (!items.length) return;
            event.preventDefault();
            const current = items.indexOf(document.activeElement as HTMLButtonElement);
            const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : event.key === "ArrowUp" ? (current <= 0 ? items.length - 1 : current - 1) : (current + 1) % items.length;
            items[next]?.focus();
          }}>
            {options.map((option) => (
              <Button key={option.value} type="button" variant={option.value === value ? "secondary" : "ghost"} aria-pressed={option.value === value} onClick={() => { onChange(option.value); setOpen(false); }}
                className="h-auto min-h-9 w-full justify-between gap-2 px-2 py-2 text-left text-xs whitespace-normal">
                <span className="flex min-w-0 items-center gap-2">
                  {option.icon && <img src={option.icon} alt="" className="size-4 shrink-0" />}
                  <span className="flex min-w-0 flex-col">
                    <span className="break-words">{option.label}</span>
                    {option.sublabel && <span className="text-[11px] font-normal text-muted-foreground">{option.sublabel}</span>}
                  </span>
                </span>
                {option.value === value && <Check aria-hidden="true" />}
              </Button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
