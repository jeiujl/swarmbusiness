"use client";

import clsx from "clsx";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { CommandCenter } from "@/components/command/command-center";
import { PitchMode, usePresenterDocked } from "@/components/pitch/pitch-mode";
import { Toaster } from "@/components/ui";
import { primeDesk } from "@/lib/reading";
import { DropAnywhere } from "./drop-anywhere";
import { FetchAhead } from "./fetch-ahead";
import { MemoryNotice } from "./memory-notice";
import { Rail } from "./rail";
import { ResetDialog } from "./reset-dialog";
import { SmallScreenMenu, TopBar } from "./small-screen-menu";
import { useGlobalCommands } from "./use-global-commands";
import { useRouteFocus } from "./use-route-focus";

/** Screens that take the whole window because the person is in the middle of one task. */
const FULL_WINDOW = ["/inbox/run", "/catalog/import", "/presenter"];

export function AppShell({ children }: { children: ReactNode }) {
  const main = useRouteFocus();
  const alone = FULL_WINDOW.includes(usePathname());
  // The presenter's notes stand where the rail is.
  const docked = usePresenterDocked();
  useGlobalCommands();
  useEffect(primeDesk, []);

  return (
    <div className="flex h-dvh flex-col lg:flex-row print:block print:h-auto">
      <a
        href="#main"
        className="sr-only rounded-control bg-ink px-3.5 py-2 font-medium text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-10"
      >
        Skip to the page
      </a>
      {alone ? null : (
        <>
          <TopBar />
          <aside
            className={clsx(
              "relative w-56 shrink-0 flex-col bg-desk",
              // A line under the tabs, so the one in front can cover it and join the page.
              "after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-line",
              docked ? "hidden" : "hidden lg:flex print:hidden",
            )}
          >
            <Rail />
          </aside>
        </>
      )}
      <main
        ref={main}
        id="main"
        tabIndex={-1}
        // A field that takes the focus stops above a bar that floats over the end of the page.
        // It is what everything on it is placed against, so nothing reaches past it and makes the window scroll.
        className="relative min-h-0 min-w-0 flex-1 overflow-y-auto bg-paper outline-none has-data-floating-bar:scroll-pb-20 max-sm:has-data-floating-bar:scroll-pb-36"
      >
        {children}
      </main>
      {/* Where that bar is, for the notices: they cannot follow something that moves with the page. */}
      <div
        aria-hidden="true"
        className="page-foot pointer-events-none fixed inset-x-0 bottom-0 hidden h-16 max-sm:h-29 [main:has([data-floating-bar])+&]:block"
      />
      <PitchMode />
      <DropAnywhere busy={alone} />
      <CommandCenter />
      <SmallScreenMenu />
      <ResetDialog />
      <MemoryNotice />
      <FetchAhead />
      <Toaster />
    </div>
  );
}
