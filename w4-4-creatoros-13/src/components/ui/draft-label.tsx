import type { DraftStatus } from "@/lib/engine/types";
import { DRAFT_LABEL, DRAFT_ONLY_BADGE } from "@/lib/skills/catalog";

/** Dashed while it is a draft, solid once the creator approves it. Never "sent". */
export function DraftLabel({ status = "draft" }: { status?: DraftStatus }) {
  const base = "inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap";
  if (status === "approved") {
    return <span className={`${base} border border-ink bg-wash text-ink-deep`}>Approved, not sent</span>;
  }
  if (status === "archived") {
    return <span className={`${base} border border-rule text-graphite`}>Set aside</span>;
  }
  return <span className={`${base} border border-dashed border-ink text-ink`}>{DRAFT_LABEL}</span>;
}

/** The promise, on every page, always visible. */
export function DraftOnlyBadge({ className = "" }: { className?: string }) {
  return (
    <p
      data-testid="draft-only-badge"
      className={`inline-flex items-center justify-center rounded-sm border border-dashed border-ink px-3 py-1 text-sm font-medium text-ink ${className}`}
    >
      {DRAFT_ONLY_BADGE}
    </p>
  );
}
