"use client";

import clsx from "clsx";
import { Button, Quoted } from "@/components/ui";
import { answerHeading, type FirstAnswer } from "@/lib/named-quote";
import { quoteStatus } from "@/lib/quotes";
import { useSettling } from "@/lib/settling";
import type { OpenOrder } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import { focusOnOutcome, takeAsNew, useFirstAnswer } from "./answer";
import { AnswerDialogs, AnswerSteps } from "./answer-steps";
import { ApproveBar } from "./approve-bar";
import { GUTTER } from "./issue-frame";
import { setAsideWithUndo } from "./order-header";

/** Goods that were quoted already would make a second order of the first. */
function sameGoodsNote({ answer: { quote } }: FirstAnswer): string {
  return quoteStatus(quote, new Date()) === "won"
    ? "It is marked as won already, so there is nothing left to file."
    : "Approving them as an order of their own would file them twice.";
}

/** Stands where the approve button is while the message says something about a quote first. */
function AnswerBar({ open, first }: { open: OpenOrder; first: FirstAnswer }) {
  const { answer, steps, isSame } = first;
  const { doc, result, work } = open;
  const settling = useSettling(doc.id);
  const says = answer.kind !== "asks";
  const drop = () => {
    setAsideWithUndo(doc.id);
    focusOnOutcome();
  };
  return (
    <section aria-label="Their answer" {...settling} className="@container border-t border-line bg-paper">
      <div className={clsx("flex min-h-21 flex-wrap items-center justify-between gap-x-6 gap-y-2.5 py-3", GUTTER)}>
        <div className="min-w-0 flex-[1_1_16rem]">
          <p className="font-semibold text-pretty">
            {says || !isSame ? answerHeading(answer, result.header.po?.value) : `These are the goods of ${answer.quote.id}`}
          </p>
          {says && answer.words ? (
            <p className="mt-0.5 line-clamp-2">
              <Quoted title={answer.words}>{answer.words}</Quoted>
            </p>
          ) : (
            <p className="mt-0.5 text-small text-pretty text-ink-2">{sameGoodsNote(first)}</p>
          )}
        </div>
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          <Button variant="quiet" onClick={() => takeAsNew(doc.id)}>
            It is a new order
          </Button>
          <AnswerSteps open={open} answer={answer} steps={steps} place="bar" />
          {steps.length === 0 ? (
            <Button variant="primary" data-answer-first="" data-tour={TOUR.approve} disabled={work.setAside} onClick={drop}>
              {work.setAside ? "Out of the queue" : "Set it aside"}
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** The one thing to do next: to answer for a quote they write about, or else to approve the order. open is null while it is being read. */
export function NextBar({ open }: { open: OpenOrder | null }) {
  const first = useFirstAnswer(open);
  // Without parts the answer is the page itself, and has its buttons there.
  const isBar = open !== null && first !== null && open.order.lines.length > 0;
  return (
    <>
      {isBar ? <AnswerBar open={open} first={first} /> : <ApproveBar open={open} />}
      {open ? <AnswerDialogs open={open} /> : null}
    </>
  );
}
