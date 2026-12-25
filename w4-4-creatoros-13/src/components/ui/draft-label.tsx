import type { DraftStatus } from "@/lib/engine/types";
import { DRAFT_LABEL, DRAFT_ONLY_BADGE } from "@/lib/skills/catalog";
import { DraftEdge } from "./sheet";

const LABELS: Record<DraftStatus, { text: string; look: string }> = {
  draft: { text: DRAFT_LABEL, look: "text-ink" },
  approved: { text: "Approved, not sent", look: "bg-wash text-ink-deep" },
  archived: { text: "Set aside", look: "text-graphite" },
};

/** Dashed while it is a draft, solid once the creator approves it. Never "sent". */
export function DraftLabel({ status = "draft" }: { status?: DraftStatus }) {
  const { text, look } = LABELS[status];
  return (
    <span
      className={`relative inline-flex shrink-0 items-center rounded-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap ${look}`}
    >
      <DraftEdge status={status} small />
      {text}
    </span>
  );
}

/** The promise, on every page, always visible. The shell shows it, so pages don't have to. */
export function DraftOnlyBadge({ className = "" }: { className?: string }) {
  return (
    <p
      data-testid="draft-only-badge"
      className={`relative flex items-center justify-center px-3 py-1 text-sm font-medium text-ink ${className}`}
    >
      <DraftEdge status="draft" small />
      {DRAFT_ONLY_BADGE}
    </p>
  );
}
