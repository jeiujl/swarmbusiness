"use client";

import { create } from "zustand";
import { LEFT_OFF } from "@/components/order/actions";
import { findSource, useBench } from "@/components/workbench/bench";
import { lastingKey, type Before } from "@/lib/decisions";
import { answerOn, byNextToDo, isOpen, standingOf } from "@/lib/inbox";
import { today } from "@/lib/session";
import { allQuotes, docOf, openOrder, personOf, useDesk, type OpenOrder } from "@/lib/store";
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
  /** Orders ticked or unticked by hand at approval. */
  ticks: Record<string, boolean>;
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
  ticks: {},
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

function listNow() {
  const desk = useDesk.getState();
  return questionList(ordersNow(), session().answers, personOf(desk), allQuotes(desk));
}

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
  const quotes = allQuotes(useDesk.getState());
  const rows = ordersNow().map((open) => {
    const standing = standingOf(open);
    return { id: open.doc.id, doc: open.doc, owner: "", standing, open, answer: answerOn(open, standing, quotes) };
  });
  return rows.sort(byNextToDo(today())).map((row) => row.id);
}

/** Moves to another step. The clock counts the time up to here. */
export function go(step: number) {
  useDesk.getState().tickRun();
  set({ step, at: null, ...(session().step === READ ? { docIds: inOrder() } : {}) });
}

export const show = (questionId: string) => set({ at: questionId });

/** The first open question of one order, for "Answer" beside an order that is not ready. */
export function showOpen(docId: string) {
  const about = listNow().filter((question) => question.docId === docId);
  const first = about.find((question) => question.answer === null) ?? about[0];
  if (first) set({ step: DECIDE, at: first.id });
}

export const tick = (docIds: string[], on: boolean) =>
  set({ ticks: { ...session().ticks, ...Object.fromEntries(docIds.map((id) => [id, on])) } });

/* ------------------------------------------------------------------ */
/* Answering                                                           */
/* ------------------------------------------------------------------ */

/** What it did besides changing the lines it was about, to take that back as well. */
type Did = Pick<RunAnswer, "added" | "aside">;

/** Does what the choice says. Null when it takes more than one press. */
function carryOut({ docId, view }: RunQuestion, { act }: Choice, reason: string): Did | null {
  const desk = useDesk.getState();
  const lineId = view?.line.id;
  switch (act.do) {
    case "aside":
      if (act.lineIds) desk.decideAll(docId, act.lineIds, LEFT_OFF);
      desk.setAside([docId], true);
      return { aside: true };
    case "keep":
      return {};
    case "type":
    case "source":
    case "reply":
    case "close":
    case "look-back":
      return null;
  }
  if (!lineId) return null;
  switch (act.do) {
    case "decide":
      desk.decideAll(docId, act.lineIds ?? [lineId], act.change);
      return {};
    case "ask":
      desk.askException(docId, lineId, { price: act.price, reason });
      return {};
    case "answer":
      desk.answerException(docId, lineId, act.answer);
      if (act.hold !== undefined) desk.decide(docId, lineId, { price: act.hold });
      return {};
    case "repeat":
      return { added: desk.repeatOrder(docId, lineId, act.quoteId, act.items) };
  }
}

/** Puts back what these answers changed, latest first. */
function restore(answers: RunAnswer[]) {
  const desk = useDesk.getState();
  for (const { docId, before, aside, added = [] } of [...answers].reverse()) {
    for (const id of added) desk.dropLine(docId, id);
    if (Object.keys(before).length > 0) desk.putBack(docId, before);
    if (aside) desk.setAside([docId], false);
  }
}

/** The lines an answer is about, those it put on the order included. */
const linesOf = ({ docId, line, before, added = [] }: RunAnswer) =>
  [line, ...Object.keys(before), ...added].map((key) => `${docId}:${key}`);

/** These answers, and everything answered since that rests on them. */
function restingOn(first: RunAnswer[]): RunAnswer[] {
  const { answers } = session();
  const from = answers.indexOf(first[0]);
  const lines = new Set(first.flatMap(linesOf));
  return answers.filter((given, i) => i >= from && linesOf(given).some((line) => lines.has(line)));
}

/** Takes back an answer and whatever was answered because of it. */
function takeBack(question: RunQuestion) {
  const { answers } = session();
  const given = answers.find(({ questionId }) => questionId === question.id);
  if (!given) return;
  const gone = restingOn([given]);
  restore(gone);
  set({ answers: answers.filter((answer) => !gone.includes(answer)) });
}

const nextBatch = () => (session().answers.at(-1)?.batch ?? 0) + 1;

const keyOf = ({ view }: RunQuestion): string | null => (view ? lastingKey(view.read) : null);

const entry = (
  question: RunQuestion,
  choice: Choice,
  before: Before,
  batch: number,
  did: Did = {},
): RunAnswer => ({
  questionId: question.id,
  kind: question.kind,
  docId: question.docId,
  line: keyOf(question),
  choiceId: choice.id,
  said: choice.said,
  batch,
  before,
  ...did,
});

/** What was decided so far on the lines an answer is about. */
function decidedOn({ docId, view }: RunQuestion, { act }: Choice): Before {
  const open = openOrder(useDesk.getState(), docId);
  const about = new Set([view?.line.id, ...("lineIds" in act ? (act.lineIds ?? []) : [])]);
  return Object.fromEntries((open?.result.lines ?? []).flatMap((line) => (about.has(line.id) ? [[lastingKey(line), open!.work.decisions[line.id]]] : [])));
}

/** Records an answer, in place of an earlier one if there was one, and moves on to what is still open. */
export function answer(question: RunQuestion, choice: Choice, reason = ""): boolean {
  if (question.answer) takeBack(question);
  const before = decidedOn(question, choice);
  const did = carryOut(question, choice, reason);
  if (!did) return false;
  set({ answers: [...session().answers, entry(question, choice, before, nextBatch(), did)] });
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
  const before = decidedOn(question, choice);
  const key = keyOf(question)!;
  findSource(question.view.line.id);
  const stop = useBench.subscribe(({ dialog }) => {
    if (dialog) return;
    stop();
    if (decidedOn(question, choice)[key] === before[key]) return;
    set({ answers: [...session().answers, entry(question, choice, before, nextBatch())] });
    set({ at: nextOpen(listNow(), question.id)?.id ?? null });
  });
}

/** Takes our first choice for many questions at once. Returns how to take them all back. */
export function acceptAll(picks: { question: RunQuestion; choice: Choice }[]): () => void {
  const batch = nextBatch();
  for (const { question, choice } of picks) {
    const before = decidedOn(question, choice);
    const did = carryOut(question, choice, "");
    if (did) set({ answers: [...session().answers, entry(question, choice, before, batch, did)] });
  }
  set({ at: null });
  return () => undoBatch(batch);
}

function undoBatch(batch: number) {
  const { answers } = session();
  const together = answers.filter((given) => given.batch === batch);
  if (together.length === 0) return;
  const gone = restingOn(together);
  restore(gone);
  set({ answers: answers.filter((given) => !gone.includes(given)), at: together[0].questionId });
}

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
