"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { LiveRegion } from "@/components/ui/announcer";
import { Toaster } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { Iso, Person } from "@/lib/types";
import { BottomTabs } from "./bottom-tabs";
import { formatClock } from "./demo-clock";
import { MoreDrawer } from "./more-drawer";
import { Rail } from "./rail";
import { ResetDemo } from "./reset-demo";
import { ReviewerSwitcher } from "./reviewer-switcher";
import { TopBar } from "./top-bar";

export interface ShellFrameProps {
  tenant: string;
  zoneLabel: string;
  clock: Iso;
  /** Where "Reset demo" puts the clock back to. */
  opensAt: Iso;
  waitingCount: number;
  reviewers: readonly Person[];
  reviewer: Person;
  onSwitchReviewer: (reviewerId: string) => void;
  onReset: () => void;
  children: ReactNode;
}

/** The frame around every page. It knows nothing about the store: `console-shell.tsx` connects the two. */
export function ShellFrame(props: ShellFrameProps) {
  const { tenant, zoneLabel, clock, waitingCount, reviewers, reviewer, onSwitchReviewer, onReset, children } = props;
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const opensAt = formatClock(props.opensAt, zoneLabel);

  return (
    <>
      <a
        href="#main"
        className={cn(
          "sr-only rounded-md bg-ink font-medium text-ink-inverse",
          "focus:not-sr-only focus:fixed focus:top-1.5 focus:left-1.5 focus:z-50 focus:px-3 focus:py-2",
        )}
      >
        Skip to content
      </a>
      <div className="lg:grid lg:grid-cols-[var(--rail-width)_minmax(0,1fr)]">
        <Rail
          pathname={pathname}
          waitingCount={waitingCount}
          tenant={tenant}
          footer={<ReviewerSwitcher reviewers={reviewers} current={reviewer} onSwitch={onSwitchReviewer} />}
        />
        <div className="min-w-0">
          <TopBar
            clock={clock}
            zoneLabel={zoneLabel}
            onOpenMenu={() => setMenuOpen(true)}
            reset={<ResetDemo opensAt={opensAt} onReset={onReset} />}
          />
          <main id="main" tabIndex={-1} className="pb-(--shell-bottom) outline-none">
            {children}
          </main>
        </div>
      </div>
      <BottomTabs pathname={pathname} waitingCount={waitingCount} onMore={() => setMenuOpen(true)} />
      <MoreDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        pathname={pathname}
        waitingCount={waitingCount}
        tenant={tenant}
        reviewers={reviewers}
        reviewer={reviewer}
        onSwitchReviewer={onSwitchReviewer}
        reset={<ResetDemo opensAt={opensAt} onReset={onReset} variant="secondary" />}
      />
      <LiveRegion />
      <Toaster />
    </>
  );
}
