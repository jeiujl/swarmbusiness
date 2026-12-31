"use client";

import { create } from "zustand";
import type { Picked } from "@/components/order/new-line";
import type { Detail } from "@/lib/order-details";
import { useDesk } from "@/lib/store";
import type { Span } from "@/lib/types";
import type { PlaceId } from "./marks";

/**
 * What is open on the workbench besides the order itself: an editor, a dialog,
 * the side on show in a small window. None of it is worth remembering.
 */

export type EditField = "qty" | "price" | "item";

/** Stands for the id of a line that is still being put on by hand. */
export const NEW_LINE = "new";

export interface Bench {
  /** The line being edited, and the field that gets the cursor. */
  editing: { lineId: string; field: EditField } | null;
  /** A line is being put on by hand. picked is the words in the document it answers, if there are any. */
  adding: { picked: Picked | null } | null;
  /**
   * ask: a price under the floor, for a manager. source: a part we do not carry.
   * repeat: what they had on an earlier quote. details: how the order goes, when
   * and where to, with the cursor on one of them. reply: to the contractor, on a
   * question of theirs if there is one. text: to put right what was read, with
   * the cursor on the words it is about.
   */
  dialog:
    | { kind: "ask"; lineId: string; price?: number }
    | { kind: "source"; lineId: string }
    | { kind: "repeat"; lineId: string; quoteId: string }
    | { kind: "details"; lineId?: never; focus?: Detail }
    | { kind: "reply"; lineId?: never; asked?: string; answer?: string | null }
    | { kind: "text"; lineId?: string; about?: Span }
    | null;
  /** The header fact or the sentence whose words are lit in the document. */
  factId: PlaceId | null;
  /** Windows too narrow for both sides show one of them. */
  side: "document" | "order";
}

const CLEAR: Bench = { editing: null, adding: null, dialog: null, factId: null, side: "order" };

export const useBench = create<Bench>(() => CLEAR);

/** Another document is on the bench. */
export const clearBench = () => useBench.setState(CLEAR);

export const editLine = (lineId: string, field: EditField = "qty") => {
  useDesk.getState().setActiveLine(lineId);
  useBench.setState({ editing: { lineId, field }, adding: null, factId: null, side: "order" });
};
/** How long a page may take to show the order. */
const ARRIVE_MS = 5000;

/** The same for a line on a page that is only being opened. */
export function editSoon(lineId: string, field: EditField) {
  const until = performance.now() + ARRIVE_MS;
  const look = () => {
    // A frame later, because a page that arrives may still clear the bench.
    if (rowOf(lineId)) requestAnimationFrame(() => editLine(lineId, field));
    else if (performance.now() < until) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
export const closeEditor = () => useBench.setState({ editing: null });

export const startLine = (picked: Picked | null = null) => {
  useDesk.getState().setActiveLine(NEW_LINE);
  useBench.setState({ adding: { picked }, editing: null, factId: null, side: "order" });
};
export const stopLine = () => {
  useDesk.getState().setActiveLine(null);
  useBench.setState({ adding: null });
};

/** price is what to ask for, when it is not the price the line has now. */
export const askAbout = (lineId: string, price?: number) =>
  useBench.setState({ dialog: { kind: "ask", lineId, price } });
export const findSource = (lineId: string) =>
  useBench.setState({ dialog: { kind: "source", lineId } });
export const repeatFrom = (lineId: string, quoteId: string) =>
  useBench.setState({ dialog: { kind: "repeat", lineId, quoteId } });
/** Opens what holds for the whole order, for what a customer says and did not write. */
export const editDetails = (focus?: Detail) => useBench.setState({ dialog: { kind: "details", focus } });
/** Opens one message to the contractor with everything that is still open. */
export const writeBack = () => useBench.setState({ dialog: { kind: "reply" } });
/** The same, led by something they asked us and the answer, as far as we have it. */
export const answerThem = (asked: string, answer: string | null) =>
  useBench.setState({ dialog: { kind: "reply", asked, answer } });

/** Opens the text of the request. What is typed takes the place of the words it is about. */
export const editText = (about?: Span, lineId?: string) =>
  useBench.setState({ dialog: { kind: "text", about, lineId } });

/** The button that opened it may be gone by now, so the keyboard goes back to the line itself. */
export function closeDialog() {
  const dialog = useBench.getState().dialog;
  useBench.setState({ dialog: null });
  if (dialog?.lineId) requestAnimationFrame(() => rowOf(dialog.lineId!)?.focus({ preventScroll: true }));
  else if (dialog?.kind === "details") stayInHeader();
}

/** A question in the header goes with its answer, and the button that was pressed goes with it. */
export const stayInHeader = () =>
  requestAnimationFrame(() => {
    if (document.activeElement !== document.body) return;
    // There are two of them, and the width of the window decides which one is on the page.
    for (const button of document.querySelectorAll<HTMLElement>("[data-edit-details]")) button.focus({ preventScroll: true });
  });

/* ------------------------------------------------------------------ */
/* Finding things on the page                                          */
/* ------------------------------------------------------------------ */

/** One of the words of an attribute, because the same place can stand for several lines. */
const findAll = (attributes: string[], id: string) => [
  ...document.querySelectorAll<HTMLElement>(
    attributes.map((attribute) => `[${attribute}~="${CSS.escape(id)}"]`).join(),
  ),
];
const find = (attribute: string, id: string): HTMLElement | null => findAll([attribute], id)[0] ?? null;

export const rowOf = (lineId: string) => find("data-line-row", lineId);
/** Everything in the document that belongs to a line, in reading order. */
export const marksOf = (lineId: string) => findAll(["data-line-mark", "data-line-mark-more"], lineId);
export const markOf = (lineId: string): HTMLElement | null => marksOf(lineId)[0] ?? null;
export const factOf = (factId: PlaceId) => find("data-fact", factId);
export const factMarksOf = (factId: PlaceId) => findAll(["data-fact-mark"], factId);

/** Brings something into view by the shortest way, and leaves it alone when it already is. */
export function show(element: HTMLElement | null) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
}

/** Longer than anything takes to unfold. */
const UNFOLD_MS = 300;

/** What people do to go somewhere themselves. */
const MOVES = ["keydown", "wheel", "touchmove", "pointerdown"];

/**
 * Brings the line an order opens on into view, with its question and its words.
 * After a reveal the question unfolds first. Whoever is on their way somewhere
 * else by then is left alone, and so is a phone, where nothing points at a line
 * and an order is read from its top. Returns the way to stop.
 */
export function arriveAt(lineId: string, afterReveal: boolean): (() => void) | undefined {
  if (!window.matchMedia("(width >= 64rem)").matches) return;
  if (!afterReveal) {
    for (const element of [markOf(lineId), rowOf(lineId)]) element?.scrollIntoView({ block: "nearest" });
    return;
  }
  const moved = new AbortController();
  const timer = window.setTimeout(() => {
    moved.abort();
    show(markOf(lineId));
    show(rowOf(lineId));
  }, UNFOLD_MS);
  const stop = () => {
    window.clearTimeout(timer);
    moved.abort();
  };
  for (const move of MOVES) window.addEventListener(move, stop, { capture: true, passive: true, signal: moved.signal });
  return stop;
}

/**
 * Goes along with something that is still growing, until all of it is in view
 * or the person goes somewhere else. Returns the way to stop.
 */
export function keepInView(element: HTMLElement): () => void {
  const until = performance.now() + UNFOLD_MS;
  const watching = new AbortController();
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    watching.abort();
  };
  const step = () => {
    element.scrollIntoView({ block: "nearest" });
    if (performance.now() < until) frame = requestAnimationFrame(step);
    else stop();
  };
  for (const move of MOVES) window.addEventListener(move, stop, { capture: true, passive: true, signal: watching.signal });
  step();
  return stop;
}

/** Takes the keyboard to something that is only about to be drawn. */
export const focusSoon = (selector: string) =>
  requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }));

/** Takes the keyboard to where a line is started. */
export const focusAddLine = () =>
  document.querySelector<HTMLElement>("[data-add-line]")?.focus({ preventScroll: true });

/** Runs a change that can take the pressed button away with it. The keyboard then stays on the line. */
export function onRow(lineId: string, change: () => void) {
  const inside = rowOf(lineId)?.contains(document.activeElement);
  change();
  if (!inside) return;
  requestAnimationFrame(() => {
    if (document.activeElement === document.body) rowOf(lineId)?.focus({ preventScroll: true });
  });
}

/** Runs a change that takes a row away, and leaves the keyboard on the row beside it. */
export function withoutRow(lineId: string, change: () => void) {
  const row = rowOf(lineId);
  const rows = [...(row?.parentElement?.querySelectorAll(":scope > [data-line-row]") ?? [])];
  const at = rows.indexOf(row!);
  const beside = rows[at + 1] ?? rows[at - 1];
  change();
  requestAnimationFrame(() => {
    if (beside instanceof HTMLElement && beside.isConnected) beside.focus({ preventScroll: true });
    else focusAddLine();
  });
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

/** Lights the words a header fact was read from, or a sentence no line uses. */
export function selectFact(factId: PlaceId) {
  useBench.setState({ factId });
  show(factMarksOf(factId)[0] ?? null);
  const entry = factOf(factId);
  if (entry) return show(entry);
  // A sentence further down a long list is only shown now.
  requestAnimationFrame(() => show(factOf(factId)));
}

/** The same for somebody who is only pointing at it: nothing scrolls. */
export const pointAt = (factId: PlaceId) => useBench.setState({ factId });

/** Turns a narrow window to one side and points at a line there. */
export function turnTo(side: Bench["side"], lineId?: string) {
  useBench.setState({ side });
  if (lineId) requestAnimationFrame(() => selectLine(lineId));
}
