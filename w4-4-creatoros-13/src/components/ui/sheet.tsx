import type { ReactNode } from "react";
import type { DraftStatus } from "@/lib/engine/types";

/**
 * The blue line around a draft. Dashed until the creator approves it, and then
 * the dashes close up. Drawn as a path so every dash is the same length, which
 * a CSS border doesn't promise.
 */
export function DraftEdge({ status, small = false }: { status: DraftStatus; small?: boolean }) {
  const dashes = small ? "4 3" : "6 4";
  const closed = small ? "7 0" : "10 0";
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-[0.5px] h-[calc(100%-1px)] w-[calc(100%-1px)] overflow-visible"
    >
      <rect
        width="100%"
        height="100%"
        rx="2.5"
        fill="none"
        strokeWidth={small ? 1 : 1.25}
        strokeDasharray={status === "draft" ? dashes : closed}
        className={`transition-all duration-300 ease-draw ${status === "archived" ? "stroke-rule" : "stroke-ink"}`}
      />
    </svg>
  );
}

/** Paper with writing on it. Give it a `status` when the writing is a draft. */
export function Sheet({
  status,
  as: Tag = "div",
  className = "p-5 sm:px-7 sm:py-6",
  children,
}: {
  status?: DraftStatus;
  as?: "div" | "article" | "section" | "li";
  /** Padding and anything else. Replaces the usual padding. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag className={`relative rounded-sm bg-sheet ${status ? "" : "border border-rule"} ${className}`}>
      {status && <DraftEdge status={status} />}
      {children}
    </Tag>
  );
}
