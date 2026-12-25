"use client";

import type { DraftStatus } from "@/lib/engine/types";
import { fillSlots, type FactSlot } from "@/lib/engine/text";
import { useWorkspace } from "@/lib/workspace/store";
import { openSlots } from "./slot-text";

export interface DraftView {
  /** What the creator would copy right now: their edit if there is one, with their facts filled in. */
  text: string;
  status: DraftStatus;
  isEdited: boolean;
  /** Every fact the draft asks for, answered or not. */
  facts: FactSlot[];
  /** The ones still open. */
  missing: FactSlot[];
}

/**
 * A draft as the creator has left it. Use it wherever a draft is shown outside
 * its card, such as in a phone preview, so both always say the same thing.
 */
export function useDraft(id: string, text: string): DraftView {
  const { edits, slotValues, statuses } = useWorkspace();
  const latest = edits[id] ?? text;
  const filled = fillSlots(latest, slotValues);
  return {
    text: filled,
    status: statuses[id] ?? "draft",
    isEdited: edits[id] !== undefined,
    facts: openSlots(latest),
    missing: openSlots(filled),
  };
}
