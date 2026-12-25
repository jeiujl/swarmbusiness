import { Suspense } from "react";
import type { ReactNode } from "react";
import { Rail, TabBar } from "./navigation";
import { GlobalOverlays } from "./overlays";
import { ShopFromLink } from "./shop-link";
import { TopConsole } from "./top-console";

/** Everything around the page. Printing keeps only the page itself. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-hivis px-4 py-2.5 font-display text-lg font-bold text-navy-950 focus:translate-y-0 print:hidden"
      >
        Skip to the page
      </a>
      <TopConsole />
      <div className="flex">
        <Rail />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto min-w-0 max-w-[1500px] flex-1 px-3.5 pt-4 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+20px)] outline-none md:px-6 md:pt-6 md:pb-7 print:max-w-none print:p-0"
        >
          {children}
        </main>
      </div>
      <TabBar />
      <Suspense>
        <ShopFromLink />
      </Suspense>
      <GlobalOverlays />
    </>
  );
}
