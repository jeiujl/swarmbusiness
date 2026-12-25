import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/live";
import { StudioProvider } from "@/lib/studio/provider";
import { CreatorSwitcher } from "./creator-switcher";
import { NavList } from "./nav-list";
import { StepBar } from "./step-bar";
import { Brand, TopBar } from "./top-bar";

/** Everything around a page: the nav, the creator, the draft-only promise and the steps. */
export function StudioShell({ children }: { children: ReactNode }) {
  return (
    <StudioProvider>
      <a
        href="#page"
        className="sr-only z-50 rounded-md bg-ink font-medium text-sheet focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:px-4 focus:py-3"
      >
        Skip to the page
      </a>
      <div className="lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        <aside aria-label="Studio menu" className="sticky top-0 hidden h-dvh flex-col border-r border-rule lg:flex">
          <div className="px-5 pt-6 pb-4">
            <Brand />
            <div className="mt-5">
              <CreatorSwitcher />
            </div>
          </div>
          <div className="min-h-0 grow overflow-y-auto px-5 pt-1 pb-6">
            <NavList />
          </div>
        </aside>
        <div className="flex min-h-dvh min-w-0 flex-col">
          <TopBar />
          <main id="page" tabIndex={-1} className="grow px-4 pt-7 pb-14 outline-none sm:px-6 lg:px-10 lg:pt-10">
            <div className="max-w-[71rem]">{children}</div>
          </main>
          <StepBar />
        </div>
      </div>
      <Toaster />
    </StudioProvider>
  );
}
