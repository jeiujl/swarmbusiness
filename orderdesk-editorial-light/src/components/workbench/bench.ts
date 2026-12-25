"use client";

import { create } from "zustand";
import { useDesk } from "@/lib/store";
import type { FactId } from "./marks";

/**
 * What is open on the workbench besides the order itself: an editor, a dialog,
 * the side on show in a small window. None of it is worth remembering.
 */

export type EditField = "qty" | "price" | "item";

export interface Bench {
  /** The line being edited, and the field that gets the cursor. */
  editing: { lineId: string; field: EditField } | null;
  /** ask: a price under the floor, for a manager. source: a part we do not carry. */
  dialog: { kind: "ask" | "source"; lineId: string } | null;
  /** The header fact whose words are lit in the document. */
  factId: FactId | null;
  /** Windows too narrow for both sides show one of them. */
  side: "document" | "order";
}

const CLEAR: Bench = { editing: null, dialog: null, factId: null, side: "order" };

export const useBench = create<Bench>(() => CLEAR);

/** Another document is on the bench. */
export const clearBench = () => useBench.setState(CLEAR);

export const editLine = (lineId: string, field: EditField = "qty") => {
  useDesk.getState().setActiveLine(lineId);
  useBench.setState({ editing: { lineId, field }, factId: null, side: "order" });
};
export const closeEditor = () => useBench.setState({ editing: null });

export const openDialog = (kind: "ask" | "source", lineId: string) =>
  useBench.setState({ dialog: { kind, lineId } });
export const closeDialog = () => useBench.setState({ dialog: null });

/* ------------------------------------------------------------------ */
/* Finding things on the page                                          */
/* ------------------------------------------------------------------ */

const find = (attribute: string, id: string) =>
  document.querySelector<HTMLElement>(`[${attribute}="${CSS.escape(id)}"]`);

export const rowOf = (lineId: string) => find("data-line-row", lineId);
export const markOf = (lineId: string) => find("data-line-mark", lineId);
export const factOf = (factId: FactId) => find("data-fact", factId);
export const factMarkOf = (factId: FactId) => find("data-fact-mark", factId);

/** Brings something into view by the shortest way, and leaves it alone when it already is. */
export function show(element: HTMLElement | null) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
}

/** Lights a line on both sides. focus moves the keyboard there as well. */
export function selectLine(lineId: string, { focus = false } = {}) {
  useDesk.getState().setActiveLine(lineId);
  useBench.setState({ factId: null });
  show(markOf(lineId));
  const row = rowOf(lineId);
  show(row);
  if (focus) row?.focus({ preventScroll: true });
}

/** Lights the words a header fact was read from. */
export function selectFact(factId: FactId) {
  useBench.setState({ factId });
  show(factMarkOf(factId));
  show(factOf(factId));
}

/** Turns a narrow window to one side and points at a line there. */
export function turnTo(side: Bench["side"], lineId?: string) {
  useBench.setState({ side });
  if (lineId) requestAnimationFrame(() => selectLine(lineId));
}
