"use client";

import { FileCheck } from "lucide-react";
import { Button, LinkButton, Quoted, toast } from "@/components/ui";
import { focusSoon, useBench } from "@/components/workbench/bench";
import { useNow } from "@/lib/hooks";
import { aboutQuote, stepsAfter, type NamedAnswer } from "@/lib/named-quote";
import { undoable, useDesk, type OpenOrder } from "@/lib/store";
import type { Customer, Quote } from "@/lib/types";
import { useAnswers, useFirstAnswer, useOutcome } from "./answer";
import { AnswerSteps } from "./answer-steps";

/** A message without parts has a page of its own under the header. What that says is not said above it as well. */
export function useHasPage({ order }: OpenOrder): boolean {
  const adding = useBench((s) => s.adding !== null);
  return order.lines.length === 0 && !adding;
}

/** The quotes the header tells of. */
export function useNamedQuotes(open: OpenOrder): NamedAnswer[] {
  const answers = useAnswers(open);
  const first = useFirstAnswer(open);
  const outcome = useOutcome(open);
  if (!useHasPage(open)) return answers;
  const about = open.work.setAside ? answers.find(({ quote }) => outcome?.includes(quote.id)) : (first?.answer ?? answers[0]);
  return answers.filter(({ quote }) => quote.id !== about?.quote.id);
}

/** Whoever writes from an address we do not know often names a quote of an account we do. Never taken for granted. */
function accountOf(quote: Quote, { order, work, ctx }: OpenOrder): Customer | null {
  const isOpen = order.customer === null && work.customerId !== null && !work.approved && !work.setAside;
  return (isOpen && quote.customer.id && ctx.book.customer(quote.customer.id)) || null;
}

function charge(docId: string, { id, name }: Customer, quoteId: string) {
  const undo = undoable([docId], () => useDesk.getState().setCustomer(docId, id));
  toast({ title: `Priced for ${name}`, action: { label: "Undo", run: undo } });
  focusSoon(`[data-named="${quoteId}"]`);
}

/** Whoever answers a quote sends the whole of it back. Without a word about it, that gets filed a second time. */
export function NamedQuote({ answer, open }: { answer: NamedAnswer; open: OpenOrder }) {
  const { quote, kind, words } = answer;
  const { doc, order, work } = open;
  const now = useNow();
  const first = useFirstAnswer(open);
  if (!now) return null;
  // The bar at the foot asks about the first one, and one place to answer is enough.
  const isAsked = first?.answer.quote.id === quote.id && order.lines.length > 0;
  const steps = work.approved || work.setAside || isAsked ? [] : stepsAfter(kind, quote);
  const account = accountOf(quote, open);
  return (
    <li className="flex gap-2">
      <FileCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-2" />
      <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-pretty">They name {aboutQuote(quote, order.customer?.id ?? null, now)}.</p>
          {words && steps.length > 0 ? (
            <p className="mt-0.5 text-pretty">
              <Quoted>{words}</Quoted>
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {account ? (
            <Button size="sm" onClick={() => charge(doc.id, account, quote.id)}>
              Use {account.name}, the account of {quote.id}
            </Button>
          ) : null}
          <AnswerSteps open={open} answer={answer} steps={steps} place="row" />
          <LinkButton size="sm" data-named={quote.id} variant={steps.length > 0 || account ? "quiet" : "secondary"} href={`/quotes/${quote.id}`}>
            Open the quote
          </LinkButton>
        </div>
      </div>
    </li>
  );
}
