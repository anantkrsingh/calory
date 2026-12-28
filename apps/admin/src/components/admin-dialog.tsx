"use client";

import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Shadcn/Radix modal with a sticky heading and explicit, write-safe dismissal. */
export function AdminDialog({ title, subtitle, children, onClose, busy = false, wide = false, extraWide = false }: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  wide?: boolean;
  extraWide?: boolean;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent
        showCloseButton={false}
        aria-modal="true"
        {...(!subtitle ? { "aria-describedby": undefined } : {})}
        onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={() => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener.current?.isConnected) opener.current.focus();
        }}
        className={cn("admin-dialog block max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-none overflow-auto overscroll-contain rounded-xl p-0 shadow-2xl", extraWide ? "sm:max-w-6xl" : wide ? "sm:max-w-4xl" : "sm:max-w-xl")}
      >
        <DialogHeader className="sticky top-0 z-10 flex flex-row items-start justify-between gap-4 border-b border-neutral-200 bg-background px-5 py-4 text-left sm:px-6">
          <div className="min-w-0">
            <DialogTitle className="break-words text-lg font-semibold leading-normal text-foreground">{title}</DialogTitle>
            {subtitle && <DialogDescription className="mt-1 break-words">{subtitle}</DialogDescription>}
          </div>
          <Button type="button" variant="ghost" size="icon" disabled={busy} onClick={onClose} aria-label="Close dialog"><X aria-hidden="true" size={20} /></Button>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
