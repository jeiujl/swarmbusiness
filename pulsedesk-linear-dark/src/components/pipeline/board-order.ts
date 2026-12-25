import type { BoardPosition } from "@/lib/store";
import { STAGE_KEYS, type StageKey, type Workspace } from "@/lib/types";
import { clamp } from "@/lib/utils";

export type Board = Workspace["board"];
export type Direction = "up" | "down" | "left" | "right";

export function positionOf(board: Board, leadId: string): BoardPosition | null {
  for (const stage of STAGE_KEYS) {
    const index = board[stage].indexOf(leadId);
    if (index !== -1) return { stage, index };
  }
  return null;
}

/** The board as it would look with one card somewhere else. The original is left alone. */
export function withMove(board: Board, leadId: string, to: BoardPosition): Board {
  const next = Object.fromEntries(
    STAGE_KEYS.map((stage) => [stage, board[stage].filter((id) => id !== leadId)]),
  ) as Board;
  next[to.stage].splice(clamp(to.index, 0, next[to.stage].length), 0, leadId);
  return next;
}

export function firstCard(board: Board): string | null {
  return STAGE_KEYS.flatMap((stage) => board[stage]).at(0) ?? null;
}

const across = (direction: Direction) => (direction === "left" ? -1 : 1);

/** The card focus goes to next. Sideways it keeps its row and steps over empty columns. */
export function neighbour(board: Board, leadId: string, direction: Direction): string | null {
  const from = positionOf(board, leadId);
  if (!from) return firstCard(board);
  if (direction === "up") return board[from.stage][from.index - 1] ?? null;
  if (direction === "down") return board[from.stage][from.index + 1] ?? null;
  const step = across(direction);
  for (let i = STAGE_KEYS.indexOf(from.stage) + step; STAGE_KEYS[i]; i += step) {
    const column = board[STAGE_KEYS[i]];
    if (column.length > 0) return column[Math.min(from.index, column.length - 1)];
  }
  return null;
}

/** Where a picked-up card goes next: one place at a time, empty columns included. */
export function nextPlace(board: Board, leadId: string, direction: Direction): BoardPosition | null {
  const from = positionOf(board, leadId);
  if (!from) return null;
  if (direction === "up") return from.index > 0 ? { ...from, index: from.index - 1 } : null;
  if (direction === "down") {
    return from.index < board[from.stage].length - 1 ? { ...from, index: from.index + 1 } : null;
  }
  const stage = stageBeside(from.stage, across(direction));
  return stage && { stage, index: Math.min(from.index, board[stage].length) };
}

export function stageBeside(stage: StageKey, step: 1 | -1): StageKey | null {
  return STAGE_KEYS[STAGE_KEYS.indexOf(stage) + step] ?? null;
}
