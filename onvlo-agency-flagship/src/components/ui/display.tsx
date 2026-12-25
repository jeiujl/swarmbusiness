"use client";

import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";
import { useSeen } from "@/lib/motion";

const sizes = {
  1: "text-display-1",
  2: "text-display-2",
  3: "text-display-3",
  4: "text-display-4",
} as const;

interface DisplayProps {
  /** One entry per line on wide screens. Lines still wrap when there is no room. */
  lines: readonly string[];
  as?: "h1" | "h2" | "h3" | "p";
  size?: keyof typeof sizes;
  id?: string;
  className?: string;
  /** Plays on page load instead of waiting to be scrolled to. Only the hero uses it. */
  immediate?: boolean;
}

/** Headline in Instrument Serif italic. Lines rise into place once. */
export function Display({
  lines,
  as: Tag = "h2",
  size = 2,
  id,
  className,
  immediate = false,
}: DisplayProps) {
  const [ref, seen] = useSeen<HTMLHeadingElement>();
  return (
    <Tag
      ref={ref}
      id={id}
      className={cx("headline flex flex-col", sizes[size], className)}
      data-immediate={immediate || undefined}
      data-seen={(!immediate && seen) || undefined}
    >
      {lines.map((line, index) => (
        <span key={line} className="display-line" style={{ "--i": index } as CSSProperties}>
          <span className="display-line-inner">{line}</span>{" "}
        </span>
      ))}
    </Tag>
  );
}
