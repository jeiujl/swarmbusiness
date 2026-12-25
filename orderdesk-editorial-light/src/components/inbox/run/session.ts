"use client";

import { create } from "zustand";
import { findSource, useBench } from "@/components/workbench/bench";
import { byNextToDo, isOpen, standingOf } from "@/lib/inbox";
import { sessionStart } from "@/lib/session";
import { docOf, openOrder, personOf, useDesk, type OpenOrder } from "@/lib/store";
import type { LineDecision } from "@/lib/types";
import {
  nextOpen,
  questionList,
  type Choice,
  type RunAnswer,
  type RunQuestion,
} from "./questions";

/**
 * The run someone is in the middle of: where they are, what they answered and
 * what was filed. The decisions themselves are on the orders, so leaving, or
 * losing this, loses nothing but the way back through the answers.
 */

export const STEPS = ["Read", "Decide", "Approve", "Done"];
export const [READ, DECIDE, APPROVE, DONE] = [0, 1, 2, 3];

export interface Session {
  /** The ids it was asked for, as they stand in the address. Null when there is no run. */
  key: string | null;
  /** The requests in it, in the order they are gone through. */
  docIds: string[];
  step: number;
  /** The question on screen. Null shows the first open one. */
  at: string | null;
  /** Oldest first. */
  answers: RunAnswer[];
  /** Quotes filed from it, newest last. */
  quoteIds: string[];
  /** Orders unticked at approval. */
  leftOut: string[];
  /** Seconds on the clock before it last started from zero. */
  spent: number;
  /** The decisions on each order as this run left them, to notice work done elsewhere. */
  seen: Record<string, unknown>;
}

const EMPTY: Session = {
  key: null,
  docIds: [],
  step: READ,
  at: null,
  answers: [],
  quoteIds: [],
  leftOut: [],
  spent: 0,
  seen: {},
};

export const useSession = create<Session>(() => EMPTY);

const { getState: session, setState: set } = useSession;
const decisionsOn = (docId: string) => useDesk.getState().work[docId]?.decisions;

/** The orders of the run as they stand this moment. For event handlers. */
function ordersNow(): OpenOrder[] {
  const desk = useDesk.getState();
  return session().docIds.flatMap((id) => openOrder(desk, id) ?? []);
}

const listNow = () => questionList(ordersNow(), session().answers, personOf(useDesk.getState()));

/* ------------------------------------------------------------------ */
/* Coming and going                                                    */
/* ------------------------------------------------------------------ */

/** Starts a run with these requests, or carries on with the one that was about them. */
export function begin(asked: string[]) {
  const desk = useDesk.getState();
  const { key, answers, seen } = session();
  if (asked.join(",") === key) {
    // An order someone changed in the meantime is taken as it is now.
    set({ answers: answers.filter(({ docId }) => decisionsOn(docId) === seen[docId]) });
  } else {
    const docIds = asked.filter((id) => docOf(desk, id) && isOpen(desk, id));
    set({ ...EMPTY, key: asked.join(","), docIds });
  }
  desk.startRun(session().docIds);
}

/** Stops the clock. Everything else stays, in case they come back. */
export function pause() {
  if (session().docIds.length === 0) return set(EMPTY);
  const desk = useDesk.getState();
  const spent = session().spent + desk.tickRun();
  desk.endRun();
  const seen = Object.fromEntries(session().answers.map(({ docId }) => [docId, decisionsOn(docId)]));
  set({ spent, seen });
}

/** What is due soonest first, now that everything has been read. */
function inOrder(): string[] {
  const rows = ordersNow().map((open) => ({ id: open.doc.id, doc: open.doc, owner: "", standing: standingOf(open), open }));
  return rows.sort(byNextToDo(sessionStart())).map((row) => row.id);
}

/** Moves to another step. The clock counts the time up to here. */
export function go(step: number) {
  useDesk.getState().tickRun();
  set({ step, at: null, ...(session().step === READ ? { docIds: inOrder() } : {}) });
}

export const show = (questionId: string) => set({ at: questionId });

/** The first open question of one order, for "Answer them" beside an order that is not ready. */
export function showOpen(docId: string) {
  const first = listNow().find((question) => question.docId === docId && question.answer === null);
  if (first) set({ step: DECIDE, at: first.id });
}

export const leaveOut = (docId: string, out: boolean) => {
  const { leftOut } = session();
  set({ leftOut: out ? [...leftOut, docId] : leftOut.filter((id) => id !== docId) });
};

export const leaveOutAll = (docIds: string[]) => set({ leftOut: docIds });

/* ------------------------------------------------------------------ */
/* Answering                                                           */
/* ------------------------------------------------------------------ */

/** Does what the choice says. False when it takes more than one press. */
function carryOut({ docId, view }: RunQuestion, { act }: Choice, reason: string): boolean {
  const desk = useDesk.getState();
  const lineId = view?.line.id;
  switch (act.do) {
    case "aside":
      desk.setAside([docId], true);
      return true;
    case "keep":
      return true;
    case "type":
    case "source":
      return false;
  }
  if (!lineId) return false;
  switch (act.do) {
    case "decide":
      desk.decide(docId, lineId, act.change);
      return true;
    case "ask":
      desk.askException(docId, lineId, { price: act.price, reason });
      return true;
    case "answer":
      desk.answerException(docId, lineId, act.answer);
      if (act.hold !== undefined) desk.decide(docId, lineId, { price: act.hold });
      return true;
  }
}

/** Puts back what these answers changed, latest first. */
function restore(answers: RunAnswer[]) {
  const desk = useDesk.getState();
  for (const { kind, docId, lineId, before } of [...answers].reverse()) {
    if (lineId) desk.resetLine(docId, lineId, before);
    else if (kind === "empty") desk.setAside([docId], false);
  }
}

/** Takes back an answer and whatever was answered about the same line because of it. */
function takeBack(question: RunQuestion) {
  const { answers } = session();
  const at = answers.findIndex(({ questionId }) => questionId === question.id);
  if (at < 0) return;
  const { docId, lineId } = answers[at];
  const gone = answers.filter((a, i) => i >= at && a.docId === docId && a.lineId === lineId);
  restore(gone);
  set({ answers: answers.filter((answer) => !gone.includes(answer)) });
}

const nextBatch = () => (session().answers.at(-1)?.batch ?? 0) + 1;

const entry = (question: RunQuestion, choice: Choice, before: LineDecision | undefined, batch: number): RunAnswer => ({
  questionId: question.id,
  kind: question.kind,
  docId: question.docId,
  lineId: question.view?.line.id ?? null,
  choiceId: choice.id,
  said: choice.said,
  before,
  batch,
});

const decisionOn = (question: RunQuestion): LineDecision | undefined =>
  question.view ? useDesk.getState().work[question.docId]?.decisions[question.view.line.id] : undefined;

/** Records an answer, in place of an earlier one if there was one, and moves on to what is still open. */
export function answer(question: RunQuestion, choice: Choice, reason = ""): boolean {
  if (question.answer) takeBack(question);
  const before = decisionOn(question);
  if (!carryOut(question, choice, reason)) return false;
  set({ answers: [...session().answers, entry(question, choice, before, nextBatch())] });
  set({ at: nextOpen(listNow(), question.id)?.id ?? null });
  return true;
}

/**
 * Orders a part in: the dialog records the vendor's answer on the line itself,
 * so this looks at the line again once the dialog is gone.
 */
export function orderIn(question: RunQuestion, choice: Choice) {
  if (!question.view) return;
  if (question.answer) takeBack(question);
  const before = decisionOn(question);
  findSource(question.view.line.id);
  const stop = useBench.subscribe(({ dialog }) => {
    if (dialog) return;
    stop();
    if (decisionOn(question) === before) return;
    set({ answers: [...session().answers, entry(question, choice, before, nextBatch())] });
    set({ at: nextOpen(listNow(), question.id)?.id ?? null });
  });
}

/** Takes our first choice for many questions at once. Returns how to take them all back. */
export function acceptAll(picks: { question: RunQuestion; choice: Choice }[]): () => void {
  const batch = nextBatch();
  for (const { question, choice } of picks) {
    const before = decisionOn(question);
    if (carryOut(question, choice, "")) {
      set({ answers: [...session().answers, entry(question, choice, before, batch)] });
    }
  }
  set({ at: null });
  return () => undoBatch(batch);
}

function undoBatch(batch: number) {
  const { answers } = session();
  const first = answers.find((given) => given.batch === batch);
  if (!first) return;
  // Later answers about the same lines rest on these.
  const lines = new Set(answers.filter((given) => given.batch === batch).map(lineOf));
  const from = answers.indexOf(first);
  const gone = answers.filter((given, i) => i >= from && lines.has(lineOf(given)));
  restore(gone);
  set({ answers: answers.filter((given) => !gone.includes(given)), at: first.questionId });
}

const lineOf = ({ docId, lineId }: RunAnswer) => `${docId}:${lineId}`;

/** The last thing answered, in words. Null when there is nothing to take back. */
export function lastSaid({ answers }: Pick<Session, "answers">): string | null {
  const last = answers.at(-1);
  if (!last) return null;
  const together = answers.filter(({ batch }) => batch === last.batch).length;
  return together > 1 ? `${together} answered at once` : last.said;
}

/** Takes back the last thing answered. Says what it was, or null when there is nothing left. */
export function undoLast(): string | null {
  const said = lastSaid(session());
  if (said) undoBatch(session().answers.at(-1)!.batch);
  return said;
}

/* ------------------------------------------------------------------ */
/* Filing                                                              */
/* ------------------------------------------------------------------ */

/** Files these orders with the time the run has taken so far. Returns how many there were. */
export function approve(docIds: string[]): number {
  const desk = useDesk.getState();
  const seconds = desk.tickRun();
  const quotes = desk.approveRun(docIds);
  const { spent, quoteIds, answers } = session();
  if (quotes.length > 0) {
    set({
      step: DONE,
      at: null,
      spent: spent + seconds,
      quoteIds: [...quoteIds, ...quotes.map((quote) => quote.id)],
      // What was answered about them is on the quotes now.
      answers: answers.filter(({ docId }) => isOpen(useDesk.getState(), docId)),
    });
  }
  return quotes.length;
}
