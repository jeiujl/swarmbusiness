"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { LogoMark } from "./logo";
import { DESK_NAV, isCurrent, type NavItem, PITCH_NAV } from "./nav-items";

function NavLink({ item, unread }: { item: NavItem; unread: number }) {
  const current = isCurrent(item, usePathname());
  return (
    <Link
      href={item.href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "group flex h-7.5 items-center gap-2.5 rounded-md px-2 text-sm font-medium pointer-coarse:h-10",
        current ? "bg-selected text-ink" : "text-ink-2 hover:bg-hover hover:text-ink",
      )}
    >
      <item.icon
        aria-hidden
        className={cn("size-4 shrink-0", !current && "text-ink-3 group-hover:text-ink-2")}
        strokeWidth={1.75}
      />
      <span className="flex-1 truncate">{item.label}</span>
      <Kbd
        keys={item.hotkey}
        className="hidden group-hover:inline-flex group-focus-visible:inline-flex"
      />
      {unread > 0 && (
        <span className="min-w-4 text-right text-xs text-ink-2 tabular-nums">
          {unread}
          <span className="sr-only"> unread</span>
        </span>
      )}
    </Link>
  );
}

/** Also drawn by the loading screen, before there is any data: hence the props. */
export function Sidebar({ unread = 0, foot }: { unread?: number; foot: ReactNode }) {
  return (
    <div className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r md:flex">
      <div className="flex h-12 shrink-0 items-center gap-2.5 px-5 text-base font-semibold">
        <LogoMark />
        PulseDesk
      </div>
      <nav
        aria-label="Main"
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 py-2"
      >
        {[DESK_NAV, PITCH_NAV].map((items) => (
          <ul key={items[0].href} className="flex flex-col gap-0.5">
            {items.map((item) => (
              <li key={item.href}>
                <NavLink item={item} unread={item.label === "Inbox" ? unread : 0} />
              </li>
            ))}
          </ul>
        ))}
      </nav>
      <div className="flex h-14 shrink-0 items-center gap-1 px-3">{foot}</div>
    </div>
  );
}
