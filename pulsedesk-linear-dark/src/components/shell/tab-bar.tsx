"use client";

import { Ellipsis, type LucideIcon, Pencil } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button, Dialog, DialogClose, DialogTrigger, SheetContent } from "@/components/ui";
import { useUi, useVertical } from "@/lib/store";
import { cn } from "@/lib/utils";
import { isCurrent, MORE_NAV, type NavItem, TAB_NAV } from "./nav-items";
import { resetIndustry } from "./reset";
import { SampleDataText } from "./sample-data";

/** The current tab carries a tick, like the mark on a ruler. */
function tabClass(current: boolean): string {
  return cn(
    "relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-2xs font-medium",
    current
      ? "text-ink before:absolute before:top-0 before:h-0.5 before:w-6 before:bg-ink"
      : "text-ink-3 active:text-ink",
  );
}

function TabLink({ item, unread }: { item: NavItem; unread: number }) {
  const current = isCurrent(item, usePathname());
  return (
    <Link
      href={item.href}
      aria-current={current ? "page" : undefined}
      className={tabClass(current)}
    >
      <span className="relative">
        <item.icon aria-hidden className="size-5" strokeWidth={1.75} />
        {unread > 0 && (
          <span className="absolute -top-1 left-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-canvas tabular-nums ring-2 ring-canvas">
            {unread > 99 ? "99+" : unread}
            <span className="sr-only"> unread</span>
          </span>
        )}
      </span>
      {item.label}
    </Link>
  );
}

const ROW =
  "flex h-12 w-full items-center gap-3 rounded-md px-3 text-base font-medium active:bg-selected";

function RowContent({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <>
      <Icon aria-hidden className="size-5 text-ink-2" strokeWidth={1.75} />
      {label}
    </>
  );
}

function MoreSheet() {
  const pathname = usePathname();
  const vertical = useVertical();
  const [open, setOpen] = useState(false);
  const current = MORE_NAV.some((item) => isCurrent(item, pathname));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={tabClass(current)}>
        <Ellipsis aria-hidden className="size-5" strokeWidth={1.75} />
        More
      </DialogTrigger>
      <SheetContent title="More">
        <nav aria-label="More pages" className="-mx-1">
          <ul>
            {MORE_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isCurrent(item, pathname) ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(ROW, "aria-[current=page]:bg-selected")}
                >
                  <RowContent icon={item.icon} label={item.label} />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="-mx-1 mt-2 border-t pt-2">
          <DialogClose className={ROW} onClick={() => useUi.getState().setPersonalizeOpen(true)}>
            <RowContent icon={Pencil} label="Personalize for this call" />
          </DialogClose>
        </div>
        <div className="mt-2 border-t pt-4">
          <h3 className="text-sm font-semibold">This is sample data</h3>
          <p className="mt-1 text-sm text-pretty text-ink-2">
            <SampleDataText />
          </p>
          <DialogClose asChild>
            <Button className="mt-3" onClick={() => resetIndustry(vertical.id)}>
              Reset {vertical.label}
            </Button>
          </DialogClose>
        </div>
      </SheetContent>
    </Dialog>
  );
}

/** Also drawn by the loading screen, which has no data yet and leaves `ready` off. */
export function TabBar({ ready = false, unread = 0 }: { ready?: boolean; unread?: number }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-canvas pb-(--safe-bottom) md:hidden"
    >
      {TAB_NAV.map((item) => (
        <TabLink key={item.href} item={item} unread={item.label === "Inbox" ? unread : 0} />
      ))}
      {ready ? <MoreSheet /> : <span className="flex-1" />}
    </nav>
  );
}
