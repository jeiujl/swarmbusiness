"use client";

import {
  Ellipsis,
  Link2,
  PenLine,
  Presentation,
  RotateCcw,
  Search,
  UserRoundPlus,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { useGuest } from "@/store";
import { openWindow, setPitch, usePitch } from "@/store/shell";
import { BottomSheet } from "../ui/dialog";
import type { IconComponent } from "../ui/icon";
import { copyShopLink } from "./copy-shop-link";
import { DESTINATIONS, isActive } from "./nav";
import { ResetDemoDialog } from "./reset-demo";

const TABS = DESTINATIONS.filter((destination) => destination.tab);
const MORE = DESTINATIONS.filter((destination) => !destination.tab);

/** One key on the rail or the tab bar. `lit` puts an orange bar on the edge nearest the frame. */
function keyClass(lit: boolean, edge: "left" | "top") {
  return cn(
    "relative grid w-full place-content-center justify-items-center text-xs transition-colors duration-100 focus-visible:-outline-offset-4",
    lit ? "bg-navy-800 text-white" : "text-steel-300 hover:bg-navy-800/50 hover:text-white",
    lit && "before:absolute before:bg-hivis",
    lit &&
      (edge === "left"
        ? "before:inset-y-0 before:left-0 before:w-1"
        : "before:inset-x-0 before:top-0 before:h-[3px]"),
  );
}

/** The left-hand column of keys, from tablets up. */
export function Rail() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Screens"
      className="surface-console scroll-thin sticky top-(--console-h) z-20 hidden h-[calc(100dvh-var(--console-h))] w-(--rail-w) self-start overflow-y-auto border-r border-line pt-2 md:block print:hidden"
    >
      <ul>
        {DESTINATIONS.map(({ href, short, icon: Icon }) => {
          const lit = isActive({ href }, pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={lit ? "page" : undefined}
                className={cn(keyClass(lit, "left"), "h-16 gap-1.5")}
              >
                <Icon aria-hidden="true" strokeWidth={1.8} className="size-[21px]" />
                {short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The bottom row of keys on a phone. Whatever does not fit is behind More. */
export function TabBar() {
  const pathname = usePathname();
  const [showing, setShowing] = useState<"more" | "reset" | null>(null);
  const close = () => setShowing(null);
  const behindMore = MORE.some((destination) => isActive(destination, pathname));
  const guest = useGuest();
  const pitching = usePitch() !== null;
  const actions: { icon: IconComponent; label: string; onSelect: () => void }[] = [
    { icon: Search, label: "Search", onSelect: () => openWindow("palette") },
    {
      icon: Presentation,
      label: pitching ? "Leave pitch mode" : "Pitch mode",
      onSelect: () => setPitch(pitching ? null : "cold_call"),
    },
    {
      icon: guest ? PenLine : UserRoundPlus,
      label: guest ? "Change the prospect’s details" : "Use a prospect’s name",
      onSelect: () => openWindow("guest"),
    },
    { icon: Link2, label: "Copy link to this shop", onSelect: () => void copyShopLink() },
  ];

  return (
    <nav
      aria-label="Screens"
      className="surface-console fixed inset-x-0 bottom-0 z-30 border-t border-line pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
    >
      <ul className="grid h-(--tabbar-h) grid-cols-5">
        {TABS.map(({ href, short, icon: Icon }) => {
          const lit = isActive({ href }, pathname);
          return (
            <li key={href} className="grid">
              <Link
                href={href}
                aria-current={lit ? "page" : undefined}
                className={cn(keyClass(lit, "top"), "gap-1")}
              >
                <Icon aria-hidden="true" strokeWidth={1.8} className="size-5" />
                {short}
              </Link>
            </li>
          );
        })}
        <li className="grid">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={showing === "more"}
            aria-current={behindMore ? "true" : undefined}
            onClick={() => setShowing("more")}
            className={cn(keyClass(behindMore, "top"), "gap-1")}
          >
            <Ellipsis aria-hidden="true" strokeWidth={1.8} className="size-5" />
            More
          </button>
        </li>
      </ul>

      <BottomSheet open={showing === "more"} onClose={close} title="More">
        <ul className="pt-1">
          {MORE.map(({ href, label, description, icon }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={close}
                aria-current={isActive({ href }, pathname) ? "page" : undefined}
                className="flex items-start gap-3.5 px-4 py-3 hover:bg-hover focus-visible:-outline-offset-2 aria-[current=page]:bg-hover"
              >
                <Row icon={icon} label={label} detail={description} />
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-1 border-t border-line py-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))]">
          {actions.map(({ icon, label, onSelect }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                close();
                onSelect();
              }}
              className={ACTION}
            >
              <Row icon={icon} label={label} />
            </button>
          ))}
          <button type="button" onClick={() => setShowing("reset")} className={ACTION}>
            <Row icon={RotateCcw} label="Reset demo" />
          </button>
        </div>
      </BottomSheet>
      <ResetDemoDialog open={showing === "reset"} onClose={close} />
    </nav>
  );
}

const ACTION =
  "flex w-full items-start gap-3.5 px-4 py-3 text-left hover:bg-hover focus-visible:-outline-offset-2";

function Row({
  icon: Icon,
  label,
  detail,
}: {
  icon: IconComponent;
  label: string;
  detail?: string;
}) {
  return (
    <>
      <Icon aria-hidden="true" strokeWidth={1.8} className="size-5 shrink-0 text-steel-300" />
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        {detail && <span className="mt-0.5 block text-sm text-muted">{detail}</span>}
      </span>
    </>
  );
}
