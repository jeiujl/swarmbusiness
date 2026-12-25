"use client";

import { useDataStore } from "@/lib/state";
import { cn } from "@/components/ui";

export const DEMO_NOTICE = "Modeled demo data — not official statistics.";

/** Always on screen, and on every report, so nobody mistakes modeled figures for official ones. */
export function DatasetBadge({ className }: { className?: string }) {
  const source = useDataStore((state) => state.model?.dataset.source);
  const imported = source?.kind === "import";
  const remaining = imported ? 4 - (source.importedTables?.length ?? 4) : 0;
  return (
    <p
      role="status"
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 rounded-xs border border-rule-strong px-2 py-0.5 text-micro text-ink-2",
        className,
      )}
    >
      <span className="truncate">
        {imported ? `Imported dataset: ${source.filename}` : DEMO_NOTICE}
        {remaining > 0
          ? ` (${remaining} of 4 tables still ${remaining === 1 ? "uses" : "use"} modeled demo data)`
          : ""}
      </span>
    </p>
  );
}
