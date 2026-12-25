import { STAGE_KEYS, type Lead, type StageKey, type Workspace } from "@/lib/types";
import { clamp } from "@/lib/utils";

type Board = Workspace["board"];

export interface BoardPosition {
  stage: StageKey;
  index: number;
}

export function emptyBoard(): Board {
  return { new: [], qualified: [], booked: [], quoted: [], won: [], lost: [] };
}

export function positionOf(board: Board, leadId: string): BoardPosition | null {
  for (const stage of STAGE_KEYS) {
    const index = board[stage].indexOf(leadId);
    if (index !== -1) return { stage, index };
  }
  return null;
}

export function without(board: Board, leadId: string): Board {
  const next = { ...board };
  for (const stage of STAGE_KEYS) next[stage] = board[stage].filter((id) => id !== leadId);
  return next;
}

export function place(board: Board, leadId: string, { stage, index }: BoardPosition): Board {
  const next = without(board, leadId);
  next[stage].splice(clamp(index, 0, next[stage].length), 0, leadId);
  return next;
}

/** Every lead once, in the column of its own stage, in the order of the first board that has it. */
export function dealOut(leads: Record<string, Lead>, ...orders: Board[]): Board {
  const board = emptyBoard();
  const ids = [
    ...orders.flatMap((order) => STAGE_KEYS.flatMap((stage) => order[stage])),
    ...Object.keys(leads),
  ];
  for (const id of new Set(ids)) {
    const lead = Object.hasOwn(leads, id) ? leads[id] : undefined;
    if (lead?.kind === "lead") board[lead.stage].push(id);
  }
  return board;
}
