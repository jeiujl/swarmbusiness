"use client";

import { cn } from "@/components/ui";
import { MODELED_DATA_NOTICE, datasetNotice } from "@/lib/report/notice";
import { useDataStore } from "@/lib/state";

/**
 * Always on screen, and on every report, so nobody mistakes modeled figures for official ones. When
 * space is short, the name of an imported file is cut rather than what follows it.
 */
export function DatasetBadge({ className }: { className?: string }) {
  const source = useDataStore((state) => state.model?.dataset.source);
  const notice = source ? datasetNotice(source) : MODELED_DATA_NOTICE;
  const filename = source?.kind === "import" ? source.filename : undefined;
  const [before, after] = filename ? notice.split(filename) : [];
  return (
    <p
      title={notice}
      className={cn(
        "inline-flex min-w-0 items-center rounded-xs border border-rule-strong px-2 py-0.5 text-micro text-ink-2",
        className,
      )}
    >
      {filename && after !== undefined ? (
        <>
          <span className="shrink-0 whitespace-pre">{before}</span>
          <span className="truncate">{filename}</span>
          <span className="shrink-0 whitespace-pre">{after}</span>
        </>
      ) : (
        <span className="truncate">{notice}</span>
      )}
    </p>
  );
}
