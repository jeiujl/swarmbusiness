"use client";

import { cn } from "@/components/ui";
import { MODELED_DATA_NOTICE, datasetNotice } from "@/lib/report/notice";
import { useDataStore } from "@/lib/state";

/** Always on screen, and on every report, so nobody mistakes modeled figures for official ones. */
export function DatasetBadge({ className }: { className?: string }) {
  const source = useDataStore((state) => state.model?.dataset.source);
  const notice = source ? datasetNotice(source) : MODELED_DATA_NOTICE;
  return (
    <p
      title={notice}
      className={cn(
        "inline-flex min-w-0 items-center rounded-xs border border-rule-strong px-2 py-0.5 text-micro text-ink-2",
        className,
      )}
    >
      <span className="truncate">{notice}</span>
    </p>
  );
}
