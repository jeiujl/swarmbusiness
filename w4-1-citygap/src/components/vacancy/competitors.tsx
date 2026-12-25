"use client";

import { useState } from "react";
import { CategoryMark, Figures } from "@/components/ui";
import { SEGMENTS, USES } from "@/lib/catalog";
import * as format from "@/lib/format";
import type { UseSimulation } from "@/lib/types";

const SHOWN = 4;

/** The businesses that compete head to head, closest first. */
export function Competitors({ result: { competitors, use } }: { result: UseSimulation }) {
  const [all, setAll] = useState(false);
  if (competitors.length === 0) {
    return <p className="text-body text-ink-2">There are no {USES[use].rivalPlural} within reach.</p>;
  }
  /* A button that reveals one row takes as much space as the row. */
  const visible = all || competitors.length <= SHOWN + 1 ? competitors : competitors.slice(0, SHOWN);
  const hidden = competitors.length - visible.length;
  return (
    <>
      <ul className="border-t border-rule-soft">
        {visible.map(({ businessId, name, category, segment, distanceM }) => (
          <li
            key={businessId}
            className="flex items-baseline gap-2.5 border-b border-rule-soft py-1.5 text-body"
          >
            <CategoryMark category={category} size={8} className="self-center" />
            <span className="min-w-0 flex-1">
              {name}
              {segment ? (
                <span className="text-ink-3">, {SEGMENTS[segment].label.toLowerCase()}</span>
              ) : null}
            </span>
            <span className="text-right">
              <Figures>{format.distance(distanceM)}</Figures>
            </span>
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-1.5 rounded-xs py-1 text-caption font-medium underline decoration-rule-strong underline-offset-3 hover:decoration-ink"
        >
          Show {hidden} more
        </button>
      ) : null}
    </>
  );
}
