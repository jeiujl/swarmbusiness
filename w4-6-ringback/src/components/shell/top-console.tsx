"use client";

import {
  ChevronDown,
  EllipsisVertical,
  Link2,
  PenLine,
  Presentation,
  RotateCcw,
  Search,
  UserRoundPlus,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { TRADE_LABEL } from "@/lib/labels";
import { formatDay, formatTime } from "@/lib/time";
import { useActiveShop, useDemoNow, useGuest, useHydrated, useSettings, useShops } from "@/store";
import { openWindow, setPitch, usePitch } from "@/store/shell";
import { IconButton } from "../ui/icon-button";
import { Lamp } from "../ui/lamp";
import { Menu, type MenuItem } from "../ui/menu";
import { Skeleton } from "../ui/skeleton";
import { copyShopLink } from "./copy-shop-link";
import { Logomark } from "./logomark";
import { ResetDemoDialog } from "./reset-demo";
import { switchShop } from "./shop-link";
import { describeShopStatus } from "./shop-status";

/**
 * The bar across the top of every screen: whose shop this is, whether it is open, and the demo clock.
 * On a phone the shop's nameplate carries the open/closed line inside it, so nothing wraps.
 */
export function TopConsole() {
  return (
    <header className="surface-console sticky top-0 z-30 flex h-(--console-h) items-center gap-2.5 border-b border-line px-3.5 max-[374px]:gap-1.5 md:gap-3 md:pr-2 md:pl-0 lg:gap-4.5 lg:pr-3 print:hidden">
      <Link
        href="/"
        // Above the plate, which sits close enough on a narrow phone to cover the edge of its tap area.
        className="tap-target z-10 flex shrink-0 items-center rounded-sm md:h-full md:gap-3 md:focus-visible:-outline-offset-4 lg:gap-4.5"
      >
        <span className="grid place-items-center md:h-full md:w-(--rail-w) md:border-r md:border-line">
          <Logomark className="size-[30px] md:size-9.5" />
        </span>
        <span className="font-display text-[1.6875rem] leading-none font-bold max-md:sr-only">
          RingBack
        </span>
      </Link>

      <div className="relative min-w-0 flex-1 md:contents">
        <ShopSwitcher />
        <ShopLamp />
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1 md:ml-auto md:flex-row-reverse md:items-center md:gap-3 lg:gap-4.5">
        <DemoClock />
        <span className="rounded-sm border border-dashed border-steel-300 px-1.5 text-xs whitespace-nowrap text-steel-300 md:px-2.5 md:py-1">
          Demo data
        </span>
      </div>

      <Tools />
    </header>
  );
}

/** Opens the form where a prospect's name goes on the demo. The More sheet has the same row. */
function guestItem(hasGuest: boolean): MenuItem {
  return hasGuest
    ? {
        label: "Change the prospect’s details",
        icon: PenLine,
        onSelect: () => openWindow("guest"),
      }
    : {
        label: "Use a prospect’s name",
        detail: "Their shop, trade and town on every screen",
        icon: UserRoundPlus,
        onSelect: () => openWindow("guest"),
      };
}

/** Fixed widths from tablets up, so switching between a short and a long name moves nothing. */
const PLATE =
  "flex h-11 w-full items-start gap-1 rounded-sm border border-navy-700 bg-navy-950 px-2.5 pt-0.5 text-left md:h-10 md:w-32 md:shrink-0 md:items-center md:gap-2 md:px-3 md:pt-0 lg:w-64 xl:w-76";

function ShopSwitcher() {
  const hydrated = useHydrated();
  const shops = useShops();
  const active = useActiveShop();
  const guest = useGuest();

  if (!hydrated) {
    return (
      <div className={PLATE}>
        <Skeleton className="mt-0.5 h-3.5 w-36 max-w-full md:mt-0" />
      </div>
    );
  }

  return (
    <Menu
      label="Switch shop"
      matchWidth
      items={[
        ...shops.map((shop) => ({
          label: shop.name,
          detail: `${TRADE_LABEL[shop.trade]} in ${shop.city}`,
          checked: shop.id === active.id,
          onSelect: () => switchShop(shop.id),
        })),
        "divider",
        guestItem(guest !== null),
      ]}
    >
      {(trigger) => (
        <button
          type="button"
          {...trigger}
          className={cn(PLATE, "transition-colors duration-100 hover:border-steel-500")}
        >
          <span className="flex min-w-0 flex-1 items-baseline gap-2.5">
            <span className="sr-only">Switch shop. Now showing </span>
            {/* The full name fits from 356px up. Tablets and the smallest phones get the short one. */}
            <span className="truncate font-display text-[1.0625rem] leading-[1.2] font-semibold max-[374px]:text-[1rem] md:text-lg md:leading-tight">
              <span className="max-[355px]:hidden md:max-lg:hidden">{active.name}</span>
              <span className="hidden max-[355px]:inline md:max-lg:inline">{active.shortName}</span>
            </span>
            {/* A prospect's name can fill the plate. The city goes before the name is cut. */}
            {active.name.length <= 28 && (
              <span className="hidden shrink-0 text-xs text-steel-300 xl:inline">
                {active.city}
              </span>
            )}
          </span>
          {/* On a phone it shares the name's line, which leaves the whole line below for the hours. */}
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-steel-300 max-md:mt-[3px]"
          />
        </button>
      )}
    </Menu>
  );
}

function ShopLamp() {
  const hydrated = useHydrated();
  const now = useDemoNow();
  const settings = useSettings();
  const box =
    "flex min-w-0 items-center gap-1.5 text-xs max-md:pointer-events-none max-md:absolute max-md:right-1.5 max-md:bottom-1 max-md:left-[11px] md:gap-2.5 md:text-sm";

  if (!hydrated) {
    return (
      <div className={box}>
        <Lamp tone="off" className="max-md:size-2.5" />
        <Skeleton className="h-3 w-28 md:w-32" />
      </div>
    );
  }
  const status = describeShopStatus(now, settings);
  return (
    <div className={box}>
      <Lamp tone={status.open ? "green" : "amber"} className="max-md:size-2.5" />
      {/* The smallest phones are a few pixels short of the longest line, "Closed since Wed 6:00 PM". */}
      <span className="truncate max-[355px]:tracking-tighter">{status.text}</span>
    </div>
  );
}

function DemoClock() {
  const hydrated = useHydrated();
  const now = useDemoNow();
  // Wide enough for the longest date and time, so the clock can run without nudging its neighbour.
  const box =
    "min-w-[3.9rem] text-right font-mono text-sm leading-tight whitespace-nowrap md:min-w-[4.25rem] md:text-base xl:min-w-40";

  if (!hydrated) {
    return (
      <div className={box}>
        <Skeleton className="ml-auto h-[1.125rem] w-14 xl:w-36" />
      </div>
    );
  }
  return (
    <time dateTime={now} className={box}>
      <span className="sr-only">Demo clock: </span>
      <span className="hidden xl:inline">{formatDay(now)} </span>
      {formatTime(now)}
    </time>
  );
}

/** From tablets up. On a phone all of these are in the More sheet. */
function Tools() {
  const pitching = usePitch() !== null;
  const [asking, setAsking] = useState(false);
  return (
    <div className="hidden shrink-0 items-center gap-1 md:flex">
      <IconButton
        label="Search"
        icon={Search}
        tooltip="bottom"
        aria-haspopup="dialog"
        onClick={() => openWindow("palette")}
        className="max-lg:hidden"
      />
      <IconButton
        label="Pitch mode"
        icon={Presentation}
        tooltip="bottom"
        aria-pressed={pitching}
        onClick={() => setPitch(pitching ? null : "cold_call")}
        className="aria-pressed:bg-hivis aria-pressed:text-navy-950 aria-pressed:hover:bg-hivis-bright max-lg:hidden"
      />
      <Menu
        label="Demo options"
        align="end"
        items={[
          { label: "Search", icon: Search, onSelect: () => openWindow("palette") },
          {
            label: pitching ? "Leave pitch mode" : "Pitch mode",
            icon: Presentation,
            onSelect: () => setPitch(pitching ? null : "cold_call"),
          },
          { label: "Copy link to this shop", icon: Link2, onSelect: () => void copyShopLink() },
          "divider",
          { label: "Reset demo", icon: RotateCcw, onSelect: () => setAsking(true) },
        ]}
      >
        {(trigger) => (
          <IconButton label="Demo options" icon={EllipsisVertical} tooltip="bottom" {...trigger} />
        )}
      </Menu>
      <ResetDemoDialog open={asking} onClose={() => setAsking(false)} />
    </div>
  );
}
