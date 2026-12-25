"use client";

import { cn } from "@/lib/cn";
import { showCompanion } from "@/lib/sim/page";
import { useNewCount } from "./companion";
import { NewCount } from "./Count";
import "./drawer.css";

/** Opens the companion, and counts what has landed since it was last open. */
export function CompanionButton({ className }: { className?: string }) {
  const count = useNewCount();
  return (
    <button type="button" className={cn("drawer-button", className)} aria-label={count ? `What it remembers, ${count} new` : undefined} onClick={() => showCompanion("memory")}>
      What it remembers
      <NewCount n={count} />
    </button>
  );
}
