"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  children: ReactNode;
  destructive?: boolean;
  disabled?: boolean;
  href?: string;
  onClick?: () => void;
};

/** Icon-only table actions have accessible names and keyboard/hover tooltips. */
export function TableAction({ label, children, destructive, disabled, href, onClick }: Props) {
  const className = cn("size-9", destructive && "text-destructive hover:bg-destructive/10 hover:text-destructive");
  const visual = href
    ? <Button variant="outline" size="icon" className={className} asChild><Link href={href} aria-label={label}>{children}</Link></Button>
    : <Button type="button" variant="outline" size="icon" className={className} aria-label={label} disabled={disabled} onClick={onClick}>{children}</Button>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {disabled ? <span className="inline-flex" tabIndex={0} aria-label={label}>{visual}</span> : visual}
      </TooltipTrigger>
      <TooltipContent sideOffset={5}>{label}</TooltipContent>
    </Tooltip>
  );
}
