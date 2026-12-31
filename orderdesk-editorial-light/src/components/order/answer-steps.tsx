"use client";

import { ChevronDown, CircleCheck, CircleX, PencilLine } from "lucide-react";
import { useRequest } from "@/components/quotes/actions";
import { LostDialog, WonDialog } from "@/components/quotes/outcome-dialogs";
import { Button, KeyHint, Menu } from "@/components/ui";
import type { AnswerStep, FirstAnswer, NamedAnswer } from "@/lib/named-quote";
import type { OpenOrder } from "@/lib/store";
import { focusOnOutcome, useAnswering, useTakeStep } from "./answer";

export const STEP_LABEL: Record<AnswerStep, string> = {
  won: "They said yes",
  lost: "They said no",
  revise: "Revise the quote",
};

/** Under a heading that says what they said, a button says what it does. */
const DOES: Record<AnswerStep, string> = { ...STEP_LABEL, won: "Mark as won", lost: "Mark as lost" };

const ICON = { won: CircleCheck, lost: CircleX, revise: PencilLine };

/** What the main button of the answer says, for whoever looks for it by name. */
export const mainStepLabel = ({ answer, steps: [step] }: FirstAnswer): string =>
  !step ? "Set it aside" : answer.kind === "asks" ? "Won or lost" : STEP_LABEL[step];

/**
 * The buttons for what their words call for. Where the words are not sure, one
 * that offers both. A change is never marked as won by the main one.
 */
export function AnswerSteps({
  open,
  answer,
  steps,
  main = null,
}: {
  open: OpenOrder;
  answer: NamedAnswer;
  steps: AnswerStep[];
  /** Where the main thing to do on the page is one of them: at the end of a bar, or first under its heading. */
  main?: "bar" | "page" | null;
}) {
  const request = useRequest(answer.quote);
  const take = useTakeStep(open, request);
  const size = main ? undefined : "sm";
  const hint = main ? (
    <span className="contents @max-[32rem]:hidden">
      <KeyHint keys="mod+enter" onInk />
    </span>
  ) : null;
  if (steps.length === 0) return null;

  if (answer.kind === "asks") {
    return (
      <span {...(main && { "data-answer-menu": "" })} className="contents">
        <Menu
          label="Won or lost"
          variant={main ? "primary" : undefined}
          size={size}
          align={main === "page" ? "start" : "end"}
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

  const possible = steps.filter((step) => step !== "revise" || request);
  const isMain = (step: AnswerStep) => main !== null && step === steps[0];
  const buttons = possible.map((step) => {
    const isQuiet = step !== steps[0];
    return (
      <Button
        key={step}
        size={size}
        variant={isMain(step) ? "primary" : isQuiet ? "quiet" : undefined}
        {...(isMain(step) && { "data-answer-first": "" })}
        onClick={() => take(answer, step)}
      >
        {(main === "page" && !isQuiet ? DOES : STEP_LABEL)[step]}
        {isMain(step) ? hint : null}
      </Button>
    );
  });
  return <>{main === "bar" ? buttons.reverse() : buttons}</>;
}

/** Asks for the PO of a yes, or for the reason of a no. Stands where it is on show whichever side a small window shows. */
export function AnswerDialogs({ open }: { open: OpenOrder }) {
  const asks = useAnswering((s) => s.asks);
  if (asks?.docId !== open.doc.id) return null;
  const { answer, step, docId } = asks;
  const close = () => useAnswering.setState({ asks: null });
  const dialog = { quote: answer.quote, open: true, onClose: close, by: { answer, docId }, onDone: focusOnOutcome };
  return step === "won" ? <WonDialog {...dialog} po={open.result.header.po?.value} /> : <LostDialog {...dialog} />;
}
