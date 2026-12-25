"use client";

import { useMemo, useSyncExternalStore } from "react";
import { desks, type DeskId } from "@/config/rate-card";

/**
 * The visitor's own statement. Each demo finishes by adding one line, priced from the
 * rate card and carrying the seconds the visitor actually spent reviewing. The header
 * shows the running count, and the booking section prints the whole thing.
 *
 * It lives in memory only: a refresh starts a clean statement, and nothing is stored.
 */
export interface StatementLine {
  id: string;
  desk: DeskId;
  /** What came in: "Quote request from Halden Build, 9 lines" */
  job: string;
  /** What went out: "Quoted. One line settled by you." */
  outcome: string;
  /** Seconds the visitor spent checking the job. Measured, never estimated. */
  reviewSeconds: number;
  price: number;
}

/** What the calculator last worked out, so the booking can carry it along. */
export interface Projection {
  desk: DeskId;
  jobsPerMonth: number;
  minutesByHand: number;
  /** Monthly cost of staffing the work. */
  staffingPerMonth: number;
  /** Monthly retainer for the same volume. */
  retainerPerMonth: number;
}

interface State {
  lines: readonly StatementLine[];
  projection: Projection | null;
}

const initial: State = { lines: [], projection: null };
let state: State = initial;
let counter = 0;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Adds a finished job. Call it from the handler where the visitor approves the work. */
export function addStatementLine(
  input: Pick<StatementLine, "desk" | "job" | "outcome" | "reviewSeconds">,
): StatementLine {
  counter += 1;
  const line: StatementLine = {
    ...input,
    reviewSeconds: Math.max(1, Math.round(input.reviewSeconds)),
    id: `${input.desk}-${counter}`,
    price: desks[input.desk].pricePerJob,
  };
  set({ ...state, lines: [...state.lines, line] });
  return line;
}

export function setProjection(projection: Projection | null) {
  set({ ...state, projection });
}

export function useStatement() {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );
  return useMemo(() => {
    const { lines, projection } = current;
    const total = lines.reduce((sum, line) => sum + line.price, 0);
    const reviewTotal = lines.reduce((sum, line) => sum + line.reviewSeconds, 0);
    return {
      lines,
      projection,
      count: lines.length,
      total,
      averageReviewSeconds: lines.length > 0 ? reviewTotal / lines.length : null,
    };
  }, [current]);
}
