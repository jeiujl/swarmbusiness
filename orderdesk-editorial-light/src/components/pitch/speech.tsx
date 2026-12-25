"use client";

import clsx from "clsx";
import { GAPS, type Filled, type GapId, type Words } from "@/lib/pitch";

/** Words to say. A fact from the desk stands out, and a blank opens the field that fills it. */
export function Speech({
  words,
  filled,
  onGap,
}: {
  words: Words;
  filled: Filled;
  onGap: (id: GapId) => void;
}) {
  return words.map((part, i) => {
    if (typeof part === "string") return part;
    if ("fact" in part) {
      return (
        <span key={i} className="font-semibold">
          {part.fact}
        </span>
      );
    }
    const { label, gap } = GAPS[part.gap];
    const known = filled[part.gap];
    // Not a real button: those never break across two lines, and this is in a sentence.
    return (
      <span
        key={i}
        role="button"
        tabIndex={0}
        aria-label={known ? `${label}: ${known}. Change it` : `Fill in: ${label}`}
        onClick={() => onGap(part.gap)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          onGap(part.gap);
        }}
        className={clsx(
          "cursor-pointer rounded-tag underline decoration-dashed underline-offset-4 transition-colors",
          known
            ? "font-semibold decoration-line-2 hover:decoration-ink-3"
            : "text-ink-3 decoration-edge hover:text-ink hover:decoration-ink",
        )}
      >
        {known ?? gap}
      </span>
    );
  });
}
