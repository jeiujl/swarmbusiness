"use client";

import { MonitorPlay, Pencil, Search } from "lucide-react";
import type { ReactNode } from "react";
import { Button, Kbd, Tooltip } from "@/components/ui";
import { ariaShortcut } from "@/components/ui/kbd";
import { VerticalSwitcher } from "@/components/vertical-switcher";
import { usePresentation } from "@/lib/present";
import { useBusiness, usePulse, useUi } from "@/lib/store";
import { cn } from "@/lib/utils";
import { LiveStatus } from "./live-status";

/** Shared with the loading screen, so the bar is already where it will be. */
export function TopBarFrame({ children }: { children: ReactNode }) {
  return (
    <header className="group/bar sticky top-0 z-30 flex h-12 shrink-0 items-center gap-1 border-b bg-canvas px-3 md:gap-2 md:px-4">
      {children}
    </header>
  );
}

/** Whose name is on the demo. Bright once it is the prospect's own. */
function BusinessName() {
  const business = useBusiness();
  const personalized = usePulse((state) => state.prospect.business !== "");
  return (
    <Tooltip content={personalized ? "Change the name on the demo" : "Put their name on the demo"}>
      <button
        type="button"
        data-testid="personalize-open"
        onClick={() => useUi.getState().setPersonalizeOpen(true)}
        className={cn(
          "group flex h-8 min-w-0 items-center gap-1.5 rounded-md px-2 text-sm hover:bg-hover hover:text-ink pointer-coarse:h-10",
          /* A phone has room for the name or for a running simulation, not both. */
          "max-md:group-has-data-live/bar:hidden",
          personalized ? "font-medium text-ink" : "text-ink-2",
        )}
      >
        <span className="truncate">{business.name}</span>
        <span className="sr-only">, personalize for this call</span>
        <Pencil
          aria-hidden
          className="size-3.5 shrink-0 text-ink-3 group-hover:text-ink-2"
          strokeWidth={1.75}
        />
      </button>
    </Tooltip>
  );
}

export function TopBar() {
  const iconOnlyOnPhone = "max-md:w-10 max-md:border-transparent max-md:bg-transparent max-md:px-0";
  /* On a tablet the name of the business needs the room more than this word does. */
  const iconOnlyOnTablet = "max-lg:px-0 md:max-lg:w-8 md:max-lg:pointer-coarse:w-10";
  return (
    <TopBarFrame>
      <div className="shrink-0 whitespace-nowrap">
        <VerticalSwitcher />
      </div>
      <BusinessName />
      <div className="ml-auto flex shrink-0 items-center md:gap-2">
        <LiveStatus />
        <Button
          icon={Search}
          data-testid="open-palette"
          aria-keyshortcuts={ariaShortcut("mod+k")}
          className={cn(iconOnlyOnPhone, iconOnlyOnTablet)}
          onClick={() => useUi.getState().setPaletteOpen(true)}
        >
          <span className="max-lg:sr-only">Search</span>
          <Kbd keys="mod+k" className="max-lg:hidden" />
        </Button>
        <Button
          icon={MonitorPlay}
          aria-keyshortcuts={ariaShortcut("p")}
          className={iconOnlyOnPhone}
          onClick={() => usePresentation.getState().start()}
        >
          <span className="max-md:sr-only">Present</span>
          <Kbd keys="p" className="max-lg:hidden" />
        </Button>
      </div>
    </TopBarFrame>
  );
}
