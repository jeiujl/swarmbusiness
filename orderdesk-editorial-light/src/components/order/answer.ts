"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { create } from "zustand";
import { reviseBy, useOpenRequest } from "@/components/quotes/actions";
import { toast } from "@/components/ui";
import { focusSoon, useBench } from "@/components/workbench/bench";
import { useNow } from "@/lib/hooks";
import { answerFirst, answersIn, outcomeOf, type AnswerStep, type FirstAnswer, type NamedAnswer } from "@/lib/named-quote";
import { allQuotes, useDesk, useQuotes, type OpenOrder } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import type { SourceDoc } from "@/lib/types";

/** What a message says about a quote of ours, and what somebody does about it. None of it is worth remembering. */
interface Answering {
  /** Messages somebody said are orders of their own. */
  asNew: string[];
  /** The question that is open: which PO, or why it was lost. */
  asks: { docId: string; answer: NamedAnswer; step: "won" | "lost" } | null;
}

export const useAnswering = create<Answering>(() => ({ asNew: [], asks: null }));

/** What to say about a quote before the message is anything else. Null as well while it is still being read. */
export function useFirstAnswer(open: OpenOrder | null): FirstAnswer | null {
  const quotes = useQuotes();
  const now = useNow();
  const isNew = useAnswering((s) => open !== null && s.asNew.includes(open.doc.id));
  return useMemo(() => (open && now && !isNew ? answerFirst(open, quotes) : null), [open, quotes, now, isNew]);
}

/** The same at the moment something is pressed. */
export function firstAnswerNow(open: OpenOrder): FirstAnswer | null {
  if (useAnswering.getState().asNew.includes(open.doc.id)) return null;
  return answerFirst(open, allQuotes(useDesk.getState()));
}

/** What the message says about each quote of ours that it names. */
export function useAnswers({ doc, result, work }: OpenOrder): NamedAnswer[] {
  const quotes = useQuotes();
  return useMemo(() => answersIn({ doc, result, work }, quotes), [doc, result, work, quotes]);
}

/** What a message out of the queue was, when it was an answer: "Order for Q-10432". */
export function useOutcome({ doc, result, work }: OpenOrder): string | null {
  const quotes = useQuotes();
  return useMemo(() => (work.setAside ? outcomeOf({ doc, result, work }, quotes) : null), [doc, result, work, quotes]);
}

/** Does what the main button of the answer does. */
export function pressAnswer() {
  useBench.setState({ side: "order" });
  requestAnimationFrame(() => document.querySelector<HTMLElement>(":is(button, a)[data-answer-first], [data-answer-first] button")?.click());
}

const APPROVE = `[data-tour="${TOUR.approve}"]`;

/** Brings the button that approves the order back. */
export function takeAsNew(docId: string) {
  useAnswering.setState(({ asNew }) => ({ asNew: [...asNew, docId] }));
  focusSoon(APPROVE);
}

/** The button that was pressed is gone, so the keyboard goes to what became of the message, or to what is left to do. */
export const focusOnOutcome = () => focusSoon(`:is([data-outcome], ${APPROVE})`);

/** Reads the subject together with the text, as the first line of it. */
export function readSubject(doc: SourceDoc, subject: string) {
  const refused = useDesk.getState().correctText(doc.id, `${subject}\n\n${doc.text}`);
  if (refused) return toast({ tone: "check", title: refused.title, body: refused.help });
  focusSoon(APPROVE);
}

/** Asks what still has to be known about a yes or a no, and opens the request where they want a change. */
export function useTakeStep({ doc, result }: OpenOrder, request: SourceDoc | null) {
  const openRequest = useOpenRequest();
  const router = useRouter();
  const docId = doc.id;
  const po = result.header.po?.value ?? null;
  return useCallback(
    (answer: NamedAnswer, step: AnswerStep) => {
      if (step !== "revise") return useAnswering.setState({ asks: { docId, answer, step } });
      // Its request may have dropped out of this browser. The quote says what can be done then.
      if (!request) return router.push(`/quotes/${answer.quote.id}`);
      reviseBy(answer, request, docId, po);
      openRequest(request);
      focusSoon("[data-answered]");
    },
    [docId, po, request, openRequest, router],
  );
}
