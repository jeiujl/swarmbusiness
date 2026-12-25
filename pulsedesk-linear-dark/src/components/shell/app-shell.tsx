"use client";

import { MonitorPlay, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useMemo } from "react";
import { CommandPalette } from "@/components/palette/command-palette";
import { PresenterOverlay } from "@/components/present/presenter-overlay";
import { Button, Toaster, TooltipProvider } from "@/components/ui";
import { VerticalSwitcher } from "@/components/vertical-switcher";
import { VERTICAL_LIST } from "@/lib/data";
import { type HotkeyMap, useHotkeys } from "@/lib/hotkeys";
import { useDeepLink, usePresentation } from "@/lib/present";
import { ROUTES } from "@/lib/routes";
import { type SimKind, useSim } from "@/lib/sim";
import { useBusiness, usePulse, useUi } from "@/lib/store";
import { cn } from "@/lib/utils";
import { DESK_NAV, type NavItem, PITCH_NAV } from "./nav-items";

function useGlobalHotkeys(): void {
  const router = useRouter();
  const map = useMemo<HotkeyMap>(() => {
    const run = (kind: SimKind) => () => {
      router.push(ROUTES.simulator);
      useSim.getState().start({ kind });
    };
    const keys: HotkeyMap = {
      m: run("missed_call"),
      w: run("web_lead"),
      p: () => usePresentation.getState().toggle(),
      "?": () => useUi.getState().setShortcutsOpen(true),
    };
    for (const item of [...DESK_NAV, ...PITCH_NAV]) keys[item.hotkey] = () => router.push(item.href);
    VERTICAL_LIST.forEach((vertical, i) => {
      keys[String(i + 1)] = () => usePulse.getState().setVertical(vertical.id);
    });
    return keys;
  }, [router]);
  useHotkeys(map);
  useHotkeys(
    useMemo(
      () => ({
        "mod+k": () => useUi.getState().setPaletteOpen(!useUi.getState().paletteOpen),
      }),
      [],
    ),
    { allowInInput: true, allowInDialog: true },
  );
}

function NavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-7 items-center gap-2 rounded-md px-2 text-sm font-medium",
        active ? "bg-selected text-ink" : "text-ink-2 hover:bg-hover hover:text-ink",
      )}
    >
      <item.icon aria-hidden className="size-4" strokeWidth={1.75} />
      {item.label}
    </Link>
  );
}

/** STUB: agent 1 owns the shell. Chrome disappears while presenting. */
export function AppShell({ children }: { children: ReactNode }) {
  const presenting = useUi((state) => state.presenting);
  const business = useBusiness();
  useDeepLink();
  useGlobalHotkeys();
  return (
    <TooltipProvider delayDuration={400}>
      <div className="flex min-h-dvh">
        {!presenting && (
          <nav aria-label="Main" className="hidden w-56 shrink-0 flex-col gap-4 border-r p-3 md:flex">
            <p className="px-2 pt-1 text-sm font-semibold">PulseDesk</p>
            {[DESK_NAV, PITCH_NAV].map((items, i) => (
              <div key={i} className="flex flex-col gap-0.5">
                {items.map((item) => (
                  <NavLink key={item.href} item={item} />
                ))}
              </div>
            ))}
          </nav>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {!presenting && (
            <header className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b bg-canvas px-4">
              <VerticalSwitcher />
              <span className="min-w-0 flex-1 truncate text-sm text-ink-2 max-md:hidden">
                {business.name}
              </span>
              <Button
                icon={Search}
                hotkey="mod+k"
                data-testid="open-palette"
                className="ml-auto"
                onClick={() => useUi.getState().setPaletteOpen(true)}
              >
                Search
              </Button>
              <Button
                icon={MonitorPlay}
                hotkey="p"
                onClick={() => usePresentation.getState().start()}
              >
                Present
              </Button>
            </header>
          )}
          <main id="main" className="flex-1 pb-[calc(var(--presenter-h)+4rem)] md:pb-(--presenter-h)">
            {children}
          </main>
        </div>
        {!presenting && (
          <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 z-30 flex h-14 border-t bg-canvas md:hidden"
          >
            {[DESK_NAV[0], DESK_NAV[1], PITCH_NAV[0], DESK_NAV[2]].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-1 flex-col items-center justify-center gap-0.5 text-2xs text-ink-2"
              >
                <item.icon aria-hidden className="size-5" strokeWidth={1.75} />
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
      <CommandPalette />
      <PresenterOverlay />
      <Toaster />
    </TooltipProvider>
  );
}
