"use client";

import { CircleQuestionMark } from "lucide-react";
import type { ReactNode } from "react";
import { CommandPalette } from "@/components/palette/command-palette";
import { PresenterOverlay } from "@/components/present/presenter-overlay";
import { IconButton, Toaster, TooltipProvider } from "@/components/ui";
import { useDeepLink } from "@/lib/present";
import { useUi } from "@/lib/store";
import { useGlobalHotkeys } from "./global-hotkeys";
import { SampleDataNote } from "./sample-data";
import { ShortcutsDialog } from "./shortcuts-dialog";
import { Sidebar } from "./sidebar";
import { TabBar } from "./tab-bar";
import { TopBar } from "./top-bar";
import { useUnreadCount } from "./unread";

function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(event) => {
        event.preventDefault();
        document.getElementById("main")?.focus();
      }}
      className="fixed top-2 left-2 z-70 -translate-y-16 rounded-md bg-ink px-3 py-1.5 text-sm font-medium text-canvas focus:translate-y-0"
    >
      Skip to content
    </a>
  );
}

/** Everything around a page. All of it goes away while presenting. */
export function AppShell({ children }: { children: ReactNode }) {
  const presenting = useUi((state) => state.presenting);
  const unread = useUnreadCount();
  useDeepLink();
  useGlobalHotkeys();
  return (
    <TooltipProvider delayDuration={400}>
      <SkipLink />
      <div className="flex min-h-dvh">
        {!presenting && (
          <Sidebar
            unread={unread}
            foot={
              <>
                <SampleDataNote />
                <IconButton
                  icon={CircleQuestionMark}
                  label="Keyboard shortcuts"
                  hotkey="?"
                  onClick={() => useUi.getState().setShortcutsOpen(true)}
                />
              </>
            }
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {!presenting && <TopBar />}
          <main id="main" tabIndex={-1} className="flex-1 pb-(--dock-h) outline-hidden">
            {children}
          </main>
        </div>
        {!presenting && <TabBar ready unread={unread} />}
      </div>
      <CommandPalette />
      <ShortcutsDialog />
      <PresenterOverlay />
      <Toaster />
    </TooltipProvider>
  );
}
