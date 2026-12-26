"use client";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";


import type { User } from "@fitness/types";
import { Bell, Coins, Crown, Dumbbell, LifeBuoy, LogOut, Settings, Users as UsersIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";

import { logoutAction } from "@/lib/logout-action";

const NAV_ITEMS = [
  { href: "/users", label: "Users", icon: UsersIcon },
  { href: "/premium", label: "Premium", icon: Crown },
  { href: "/chat-credits", label: "Chat tokens", icon: Coins },
  { href: "/exercises", label: "Exercises", icon: Dumbbell },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/tickets", label: "Tickets", icon: LifeBuoy },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ user }: { user: User }) {
  const pathname = usePathname();

  return (
    <aside className="flex h-dvh w-16 shrink-0 flex-col border-r border-neutral-200 bg-white sm:w-56 lg:w-64">
      <div className="flex items-center justify-center gap-3 border-b border-neutral-100 px-2 py-4 sm:justify-start sm:px-5 sm:py-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-base font-bold text-white shadow-sm shadow-orange-500/20">
          C
        </div>
        <div className="hidden min-w-0 sm:block">
          <span className="text-sm font-bold tracking-tight text-neutral-900 block">
            Calory Admin
          </span>
          <span className="text-[11px] font-medium text-neutral-400 block -mt-0.5">
            Management Portal
          </span>
        </div>
      </div>

      <nav aria-label="Admin navigation" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 py-4 sm:px-3">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Tooltip key={href}>
              <TooltipTrigger asChild>
                <Button variant="ghost" asChild className="h-auto w-full p-0">
            <Link
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center justify-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium transition-colors sm:justify-start sm:px-3.5 ${
                active
                  ? "bg-orange-50 text-orange-800 font-semibold"
                  : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
              }`}
            >
              <Icon aria-hidden="true" size={18} strokeWidth={active ? 2.5 : 2} className={active ? "text-orange-600" : "text-neutral-400"} />
              <span className="hidden sm:inline">{label}</span>
            </Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" className="sm:hidden">{label}</TooltipContent>
            </Tooltip>
          );
        })}
      </nav>

      <div className="border-t border-neutral-200 px-2 py-3 sm:px-3">
        <div className="mb-2 hidden px-3 sm:block">
          <p className="truncate text-sm font-medium text-neutral-900">
            {user.profile.displayName}
          </p>
          <p className="truncate text-xs text-neutral-500">{user.email}</p>
        </div>
        <form action={logoutAction}>
          <Button variant="ghost"
            type="submit" aria-label="Logout" title="Logout"
            className="flex min-h-10 w-full items-center justify-center gap-3 sm:justify-start rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-900"
          >
            <LogOut size={18} strokeWidth={2} />
            <span className="hidden sm:inline">Logout</span>
          </Button>
        </form>
      </div>
    </aside>
  );
}
