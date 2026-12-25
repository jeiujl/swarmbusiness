import { Menu as MenuIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DemoBadge } from "@/components/ui/demo-badge";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/cn";
import type { Iso } from "@/lib/types";
import { BrandMark } from "./brand-mark";
import { DemoClock } from "./demo-clock";
import { PanelsSwitch } from "./panels-switch";

export interface TopBarProps {
  clock: Iso;
  zoneLabel: string;
  /** The "Reset demo" button. */
  reset: ReactNode;
  onOpenMenu: () => void;
}

/**
 * One bar for both sizes, so the badge and the clock exist once. On a desktop everything is on one line. On a phone
 * the badge drops to a line of its own, and the settings move into the menu.
 */
export function TopBar({ clock, zoneLabel, reset, onOpenMenu }: TopBarProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-(--shell-top) flex-wrap content-start items-center border-b border-line bg-frame px-gutter",
        "lg:flex-nowrap lg:content-center",
      )}
    >
      <Link href="/" aria-label="SpendGuard, live requests" className="flex h-(--bar-height) min-w-11 items-center lg:hidden">
        <BrandMark />
      </Link>
      <div className="max-lg:order-last max-lg:flex max-lg:h-(--badge-height) max-lg:basis-full max-lg:items-start">
        <DemoBadge />
      </div>
      <DemoClock clock={clock} zoneLabel={zoneLabel} className="ml-auto" />
      <div className="ml-5 flex items-center gap-4 border-l border-line pl-5 max-lg:hidden">
        <PanelsSwitch />
        <div className="-mr-2.5">{reset}</div>
      </div>
      <IconButton icon={MenuIcon} label="Open menu" className="-mr-3 ml-1 lg:hidden" tooltipSide="bottom" onClick={onOpenMenu} />
    </header>
  );
}
