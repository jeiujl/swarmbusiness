"use client";

import clsx from "clsx";
import {
  ChartNoAxesColumn,
  Columns2,
  Inbox,
  FileChartColumn,
  Package,
  Plug,
  ReceiptText,
  Scale,
  Stamp,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { CommandCenter } from "@/components/command/command-center";
import { PitchMode } from "@/components/pitch/pitch-mode";
import { Toaster } from "@/components/ui";
import { listenForShortcuts } from "@/lib/commands";
import { LogoMark } from "./logo";

const NAV: { href: string; label: string; icon: LucideIcon; match: string[] }[] = [
  { href: "/", label: "Workbench", icon: Columns2, match: ["/", "/rfq"] },
  { href: "/inbox", label: "Inbox", icon: Inbox, match: ["/inbox"] },
  { href: "/approvals", label: "Approvals", icon: Stamp, match: ["/approvals"] },
  { href: "/quotes", label: "Quotes", icon: ReceiptText, match: ["/quotes"] },
  { href: "/catalog", label: "Catalog", icon: Package, match: ["/catalog"] },
  { href: "/margin-rules", label: "Margin rules", icon: Scale, match: ["/margin-rules"] },
  { href: "/reports", label: "Reports", icon: FileChartColumn, match: ["/reports"] },
  { href: "/roi", label: "ROI", icon: ChartNoAxesColumn, match: ["/roi"] },
  { href: "/connections", label: "Connections", icon: Plug, match: ["/connections"] },
];

/** STARTER SHELL. The workflow agent owns and refines this file. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(listenForShortcuts, []);
  const current = NAV.find((item) =>
    item.match.some((m) => (m === "/" ? pathname === "/" : pathname.startsWith(m))),
  );

  return (
    <div className="flex h-dvh">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-line bg-desk lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-5 pt-5 pb-6">
          <LogoMark className="size-7" />
          <span className="text-body font-semibold tracking-[-0.01em]">OrderDesk Pro</span>
        </Link>
        <nav aria-label="Main" className="flex flex-col gap-0.5 px-3">
          {NAV.map(({ href, label, icon: Icon }) => {
            const on = current?.href === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={on ? "page" : undefined}
                className={clsx(
                  "flex h-9 items-center gap-2.5 rounded-control px-2.5 text-body transition-colors",
                  on ? "bg-line/70 font-medium text-ink" : "text-ink-2 hover:bg-well hover:text-ink",
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
      <CommandCenter />
      <PitchMode />
      <Toaster />
    </div>
  );
}
