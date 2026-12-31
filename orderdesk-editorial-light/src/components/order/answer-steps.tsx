"use client";

import { ChevronDown, CircleCheck, CircleX, PencilLine } from "lucide-react";
import { useRequest } from "@/components/quotes/actions";
import { LostDialog, WonDialog } from "@/components/quotes/outcome-dialogs";
import { Button, KeyHint, LinkButton, Menu } from "@/components/ui";
import type { AnswerStep, FirstAnswer, NamedAnswer } from "@/lib/named-quote";
import type { OpenOrder } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import { focusOnOutcome, useAnswering, useTakeStep } from "./answer";

const STEP_LABEL: Record<AnswerStep, string> = {
  won: "They said yes",
  lost: "They said no",
  revise: "Revise the quote",
};

/** Under a heading that says what they said, a button says what it does. */
export const DOES: Record<AnswerStep, string> = { ...STEP_LABEL, won: "Mark as won", lost: "Mark as lost" };

const ICON = { won: CircleCheck, lost: CircleX, revise: PencilLine };

/** What the main button of the answer says, for whoever looks for it by name. */
export const mainStepLabel = ({ answer, steps: [step] }: FirstAnswer): string =>
  !step ? "Set it aside" : answer.kind === "asks" ? "Won or lost" : STEP_LABEL[step];

/** Where the buttons stand: beside a quote in the header, at the end of the bar at the foot, or under a heading. */
type Place = "row" | "bar" | "page";

/**
 * The buttons for what their words call for. Where the words are not sure, one
 * that offers both. A change is never marked as won by the main one.
 */
export function AnswerSteps({
  open,
  answer,
  steps,
  place,
  isMain = place !== "row",
}: {
  open: OpenOrder;
  answer: NamedAnswer;
  steps: AnswerStep[];
  place: Place;
  /** The first of them is the one thing to do here. */
  isMain?: boolean;
}) {
  const request = useRequest(answer.quote);
  const take = useTakeStep(open, request);
  const size = place === "row" ? ("sm" as const) : undefined;
  const hint =
    place === "bar" ? (
      <span className="contents @max-[32rem]:hidden">
        <KeyHint keys="mod+enter" onInk />
      </span>
    ) : null;
  // The bar has one main button, whichever it is, and whoever looks for it finds it by this.
  const mark = { ...(isMain && { "data-answer-first": "" }), ...(place === "bar" && { "data-tour": TOUR.approve }) };
  if (steps.length === 0) return null;

  if (answer.kind === "asks") {
    return (
      <span {...mark} className="inline-flex">
        <Menu
          label="Won or lost"
          variant={isMain ? "primary" : undefined}
          size={size}
          align={place === "page" ? "start" : "end"}
          items={steps.map((step) => {
            const Icon = ICON[step];
            return { label: STEP_LABEL[step], icon: <Icon className="size-4" />, onSelect: () => take(answer, step) };
          })}
        >
          Won or lost
          <ChevronDown aria-hidden="true" className="-mr-1 size-4 opacity-70" />
          {hint}
        </Menu>
      </span>
    );
  }

  const label = place === "page" ? DOES : STEP_LABEL;
  const buttons = steps.map((step, i) => {
    const isFirst = i === 0;
    const look = { size, variant: isFirst ? (isMain ? ("primary" as const) : undefined) : ("quiet" as const), ...(isFirst && mark) };
    // Its request may have dropped out of this browser. The quote says what can be done then.
    if (step === "revise" && !request) {
      return (
        <LinkButton key={step} {...look} href={`/quotes/${answer.quote.id}`}>
          Open the quote
          {hint}
        </LinkButton>
      );
    }
    return (
      <Button key={step} {...look} onClick={() => take(answer, step)}>
        {(isFirst ? label : STEP_LABEL)[step]}
        {isFirst ? hint : null}
      </Button>
    );
  });
  return <>{place === "bar" ? buttons.reverse() : buttons}</>;
}

/** Asks for the PO of a yes, or for the reason of a no. Stands where it is on show whichever side a small window shows. */
export function AnswerDialogs({ open, onDone = focusOnOutcome }: { open: OpenOrder; onDone?: () => void }) {
  const asks = useAnswering((s) => s.asks);
  if (asks?.docId !== open.doc.id) return null;
  const { answer, step, docId } = asks;
  const close = () => useAnswering.setState({ asks: null });
  const dialog = { quote: answer.quote, open: true, onClose: close, by: { answer, docId }, onDone };
  return step === "won" ? <WonDialog {...dialog} po={open.result.header.po?.value} /> : <LostDialog {...dialog} />;
}
