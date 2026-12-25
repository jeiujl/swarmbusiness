"use client";

import { useDraggable } from "@dnd-kit/core";
import { Ellipsis } from "lucide-react";
import { memo } from "react";
import { ContactLink, StageMenu } from "@/components/lead";
import { IconButton } from "@/components/ui";
import type { Lead, StageKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { cardFrame, LeadCardContent } from "./lead-card";

/** A card on the desktop board: a link that can be dragged, carried or sent by menu. */
export const BoardCard = memo(function BoardCard({
  lead,
  visitAt,
  shift,
  isFresh,
  isCurrent,
  isHeld,
  isCarried,
  isFaded,
  isSettling,
  describedBy,
  onMove,
}: {
  lead: Lead;
  visitAt: number | null;
  /** CSS length to step aside by while another card is over this column. */
  shift: string | undefined;
  isFresh: boolean;
  /** The one card Tab stops at. Arrows reach the rest. */
  isCurrent: boolean;
  /** In the hand: its copy follows the pointer. */
  isHeld: boolean;
  /** Picked up with the keyboard. */
  isCarried: boolean;
  isFaded: boolean;
  /** Nothing is being dragged, so cards sit still at their real places. */
  isSettling: boolean;
  describedBy: string;
  onMove: (leadId: string, to: StageKey) => void;
}) {
  const { setNodeRef, listeners } = useDraggable({ id: lead.id });
  return (
    <li
      data-card={lead.id}
      className={cn(
        "group relative",
        !isSettling && "transition-transform duration-120 ease-snap",
        isHeld && "opacity-0",
        isFaded && "opacity-45",
      )}
      style={shift ? { transform: `translateY(${shift})` } : undefined}
    >
      <ContactLink
        ref={setNodeRef}
        leadId={lead.id}
        data-testid={`lead-card-${lead.id}`}
        data-lead-id={lead.id}
        aria-describedby={describedBy}
        draggable={false}
        tabIndex={isCurrent ? 0 : -1}
        className={cn(
          cardFrame(isFresh),
          "touch-manipulation focus-visible:outline-offset-0",
          isCarried && "border-ink bg-raised shadow-pop",
        )}
        {...listeners}
      >
        <LeadCardContent
          lead={lead}
          visitAt={visitAt}
          isFresh={isFresh}
          nameClassName="pointer-coarse:pr-8"
        />
      </ContactLink>
      <span
        data-present="hide"
        className="absolute top-1 right-1 rounded-md bg-card opacity-0 group-hover:opacity-100 focus-within:opacity-100 has-data-[state=open]:opacity-100 pointer-coarse:bg-transparent pointer-coarse:opacity-100"
      >
        <StageMenu stage={lead.stage} onPick={(stage) => onMove(lead.id, stage)}>
          <IconButton
            icon={Ellipsis}
            label={`Move ${lead.name}`}
            size="sm"
            tabIndex={isCurrent ? 0 : -1}
          />
        </StageMenu>
      </span>
    </li>
  );
});
