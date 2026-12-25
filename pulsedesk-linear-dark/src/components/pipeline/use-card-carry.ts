"use client";

import { type KeyboardEvent, useEffect, useState } from "react";
import type { BoardPosition } from "@/lib/store";
import type { StageKey } from "@/lib/types";
import { type Board, type Direction, nextPlace, positionOf, withMove } from "./board-order";

const ARROWS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

export const directionOf = (key: string): Direction | undefined => ARROWS[key];

interface Carried {
  leadId: string;
  from: BoardPosition;
  to: BoardPosition;
}

/**
 * Dragging without a pointer: Space picks a card up, arrows carry it one place at
 * a time, Space puts it down, Escape puts it back. The board shows the card in its
 * new place as it goes, so there is nothing to aim.
 */
export function useCardCarry({
  board,
  nameOf,
  stageLabels,
  onStep,
  onDrop,
}: {
  board: Board;
  nameOf: (leadId: string) => string;
  stageLabels: Record<StageKey, string>;
  /** The card is somewhere else in the page now and needs focus again. */
  onStep: (leadId: string) => void;
  onDrop: (leadId: string, to: BoardPosition) => void;
}) {
  const [carried, setCarried] = useState<Carried | null>(null);
  const [spoken, setSpoken] = useState("");

  const where = ({ stage, index }: BoardPosition, isGuest: boolean) => {
    const size = board[stage].length + (isGuest ? 1 : 0);
    return `${stageLabels[stage]}, place ${index + 1} of ${size}`;
  };

  const putBack = () => {
    if (!carried) return;
    setCarried(null);
    setSpoken(`${nameOf(carried.leadId)} is back in ${stageLabels[carried.from.stage]}.`);
    onStep(carried.leadId);
  };

  useEffect(() => {
    if (!carried) return;
    const cancel = () => setCarried(null);
    window.addEventListener("pointerdown", cancel);
    return () => window.removeEventListener("pointerdown", cancel);
  }, [carried]);

  /** Returns true when the key belonged to a carry. */
  const onKey = (event: KeyboardEvent, leadId: string): boolean => {
    if (!carried) {
      const from = event.key === " " && positionOf(board, leadId);
      if (!from) return false;
      setCarried({ leadId, from, to: from });
      setSpoken(
        `Picked up ${nameOf(leadId)} from ${where(from, false)}. Arrows move, space puts down, escape cancels.`,
      );
      return true;
    }
    if (event.key === "Escape") putBack();
    else if (event.key === " " || event.key === "Enter") {
      setCarried(null);
      const { from, to } = carried;
      const moved = from.stage !== to.stage || from.index !== to.index;
      setSpoken(moved ? "" : `${nameOf(leadId)} stayed in ${stageLabels[from.stage]}.`);
      if (moved) onDrop(leadId, to);
      else onStep(leadId);
    } else {
      const direction = directionOf(event.key);
      const to = direction && nextPlace(withMove(board, leadId, carried.to), leadId, direction);
      if (to) {
        setCarried({ ...carried, to });
        setSpoken(where(to, to.stage !== carried.from.stage));
        onStep(leadId);
      }
    }
    return true;
  };

  return { carried, spoken, onKey };
}
