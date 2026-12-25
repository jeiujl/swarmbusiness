"use client";

import { useDroppable } from "@dnd-kit/core";
import { useId } from "react";
import type { Lead, StageKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BoardCard } from "./board-card";
import { shiftFor } from "./slots";
import { StageHeader } from "./stage-header";

/** Space between cards. Drag maths and layout both read it, so they cannot drift apart. */
const GAP = "0.375rem";

/** A card in the hand, as one column sees it. */
interface HeldInColumn {
  leadId: string;
  height: number;
  /** Where it was picked up, if it came from this column. */
  heldIndex: number | null;
  /** Where it would land, if it is over this column. */
  gapIndex: number | null;
  /** Top of that place, measured from the first card. */
  gapTop: number;
}

export function StageColumn({
  stage,
  leads,
  total,
  visits,
  held,
  carriedId,
  currentId,
  freshId,
  fadeOthers,
  describedBy,
  onMove,
}: {
  stage: StageKey;
  leads: Lead[];
  total: { count: number; value: number };
  /** Start of each lead's next visit. */
  visits: ReadonlyMap<string, number>;
  held: HeldInColumn | null;
  carriedId: string | null;
  currentId: string | null;
  freshId: string | null;
  fadeOthers: boolean;
  describedBy: string;
  onMove: (leadId: string, to: StageKey) => void;
}) {
  const headingId = useId();
  const { setNodeRef } = useDroppable({ id: stage });
  const isTarget = held !== null && held.gapIndex !== null;
  const needsRoom = isTarget && held.heldIndex === null;
  return (
    <section
      aria-labelledby={headingId}
      data-testid={`stage-col-${stage}`}
      className="flex min-h-0 min-w-0 flex-col"
    >
      <StageHeader stage={stage} headingId={headingId} {...total} />
      <div
        ref={setNodeRef}
        className={cn(
          "min-h-0 flex-1 overflow-x-hidden overflow-y-auto rounded-lg p-1 [scrollbar-width:none]",
          isTarget && "bg-hover",
        )}
      >
        <ul
          data-stage-list={stage}
          className="relative flex flex-col"
          style={{ gap: GAP, paddingBottom: needsRoom ? `calc(${held.height}px + ${GAP})` : undefined }}
        >
          {isTarget && (
            <li
              aria-hidden
              className="absolute inset-x-0 rounded-lg border border-dashed border-line-strong"
              style={{ top: held.gapTop, height: held.height }}
            />
          )}
          {leads.map((lead, index) => {
            const steps = held ? shiftFor(index, held.heldIndex, held.gapIndex) : 0;
            return (
              <BoardCard
                key={lead.id}
                lead={lead}
                visitAt={visits.get(lead.id) ?? null}
                shift={steps ? `calc(${steps} * (${held?.height}px + ${GAP}))` : undefined}
                isFresh={lead.id === freshId}
                isCurrent={lead.id === currentId}
                isHeld={lead.id === held?.leadId}
                isCarried={lead.id === carriedId}
                isFaded={fadeOthers && lead.id !== freshId}
                isSettling={held === null}
                describedBy={describedBy}
                onMove={onMove}
              />
            );
          })}
        </ul>
        {leads.length === 0 && !isTarget && (
          <p className="px-1.5 py-2 text-xs text-ink-3">Nobody here right now</p>
        )}
      </div>
    </section>
  );
}
