"use client";

import clsx from "clsx";
import { EyeOff, ListPlus, PencilLine, Plus, Reply } from "lucide-react";
import type { ReactNode } from "react";
import { Unbroken } from "@/components/quotes/unbroken";
import { Button, LinkButton, Quoted } from "@/components/ui";
import { answerThem, editText, startLine, writeBack } from "@/components/workbench/bench";
import { fileNoteIn } from "@/lib/attached";
import { calledOffIn, type CalledOff } from "@/lib/called-off";
import { allOf } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useGoTo, useNeighbours } from "@/lib/inbox";
import { aboutQuote, afterNo, answerHeading, stepsAfter, type NamedAnswer } from "@/lib/named-quote";
import { asksForNothing, leftOver, leftWords, type LeftOver } from "@/lib/no-parts";
import { settledAs } from "@/lib/quotes";
import { useDesk, type OpenOrder } from "@/lib/store";
import type { Span } from "@/lib/types";
import { AlsoSaid, SaidWords } from "./also-said";
import { focusOnOutcome, readSubject, useAnswers, useFirstAnswer, useOutcome } from "./answer";
import { AnswerSteps } from "./answer-steps";
import { GUTTER } from "./issue-frame";
import { readPicked } from "./new-line";
import { setAsideWithUndo } from "./order-header";
import { remarkId, remarksOf } from "./remarks";

interface Words extends Span {
  words: string;
}

/** Their own words. Where they stand in the text, they light up there. */
function TheirWords({ open, said }: { open: OpenOrder; said: Words }) {
  const isMarked = said.end > said.start && remarksOf(open).some(({ start }) => start === said.start);
  return isMarked ? <SaidWords id={remarkId(said)}>{said.words}</SaidWords> : <Quoted>{said.words}</Quoted>;
}

/** What the page is about, and the buttons for it. The first one is the black one. */
function Page({ open, heading, said, note, children }: { open: OpenOrder; heading: string; said?: Words; note: string; children: ReactNode }) {
  const goTo = useGoTo();
  const { nextToDo } = useNeighbours(open.doc.id);
  return (
    <section className={clsx("py-10", GUTTER)}>
      <h3 data-outcome="" tabIndex={-1} className="rounded-tag text-heading font-semibold text-pretty">
        <Unbroken>{heading}</Unbroken>
      </h3>
      {said?.words ? (
        <p className="mt-2 max-w-[56ch] text-pretty">
          <TheirWords open={open} said={said} />
        </p>
      ) : null}
      <p className="mt-2 max-w-[56ch] text-pretty text-ink-2">{note}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {children}
        {nextToDo ? (
          <Button variant="quiet" onClick={() => goTo(nextToDo)}>
            Next request
          </Button>
        ) : null}
      </div>
    </section>
  );
}

const lookOf = (main?: boolean) => (main ? ("primary" as const) : undefined);

/** asked is a question of theirs that leads the message. */
function WriteBack({ main, asked, label = "Write back" }: { main?: boolean; asked?: string; label?: string }) {
  return (
    <Button variant={lookOf(main)} icon={<Reply className="size-4" />} onClick={() => (asked ? answerThem(asked, null) : writeBack())}>
      {label}
    </Button>
  );
}

function SetAside({ docId, main, label = "Not a request" }: { docId: string; main?: boolean; label?: string }) {
  const drop = () => {
    setAsideWithUndo(docId);
    focusOnOutcome();
  };
  return (
    <Button variant={lookOf(main)} icon={<EyeOff className="size-4" />} onClick={drop}>
      {label}
    </Button>
  );
}

function AddLine({ open, main, span }: { open: OpenOrder; main?: boolean; span?: Span }) {
  return (
    <Button data-add-line="" variant={lookOf(main)} icon={<Plus className="size-4" />} onClick={() => startLine(span ? readPicked(open, span) : null)}>
      Add a line
    </Button>
  );
}

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** Out of the queue: what it was, and the way back. */
function PutAway({ open }: { open: OpenOrder }) {
  const outcome = useOutcome(open);
  const answers = useAnswers(open);
  const now = useNow();
  const about = outcome && now ? answers.find(({ quote }) => outcome.includes(quote.id)) : undefined;
  const putBack = () => {
    useDesk.getState().setAside([open.doc.id], false);
    focusOnOutcome();
  };
  return (
    <Page
      open={open}
      heading={outcome ?? "Set aside as not a request"}
      note={
        about && now
          ? `${capital(aboutQuote(about.quote, null, now))}. Their message is out of the queue.`
          : "It is out of the queue. Put it back if there is something to quote after all."
      }
    >
      {about ? <LinkButton href={`/quotes/${about.quote.id}`}>Open the quote</LinkButton> : null}
      <Button variant={about ? "quiet" : undefined} onClick={putBack}>
        Put it back
      </Button>
    </Page>
  );
}

/** They write about a quote of ours, and about nothing else. */
function AboutQuote({ open, answer }: { open: OpenOrder; answer: NamedAnswer }) {
  const now = useNow();
  if (!now) return null;
  const { doc, result, order } = open;
  const { kind, words, quote } = answer;
  const steps = stepsAfter(kind, quote);
  const stands = `${capital(aboutQuote(quote, order.customer?.id ?? null, now))}.`;
  const isDone = steps.length === 0;
  const asked = kind === "asks" && words.includes("?") ? words : undefined;
  return (
    <Page
      open={open}
      heading={answerHeading(answer, result.header.po?.value)}
      said={answer}
      note={kind === "no" ? afterNo(quote, now) : isDone && !asked ? `It is marked as ${settledAs(quote)} already, so there is nothing left to do.` : stands}
    >
      {asked ? <WriteBack main asked={asked} /> : null}
      <AnswerSteps open={open} answer={answer} steps={steps} place="page" isMain={!asked} />
      {isDone ? <SetAside docId={doc.id} main={!asked} label="Set it aside" /> : null}
      {asked ? null : <WriteBack />}
      <LinkButton href={`/quotes/${quote.id}`}>Open the quote</LinkButton>
    </Page>
  );
}

/** They call something off that is no quote on file here. */
function AboutOrder({ open, off }: { open: OpenOrder; off: CalledOff }) {
  return (
    <Page
      open={open}
      heading="They call an order off"
      said={off}
      note={`${off.isNamed ? "No quote on file here goes by that number." : "They do not say which one."} If it is an order in the ERP, it goes on until somebody stops it.`}
    >
      <WriteBack main />
      <SetAside docId={open.doc.id} label="Set it aside" />
      <AddLine open={open} />
    </Page>
  );
}

/** Nothing in it can be quoted. Says what there is instead, and leaves chatter to be put away only where it is no more than that. */
function AboutRest({ open, left }: { open: OpenOrder; left: LeftOver }) {
  const { doc } = open;
  const { kind, picture } = left;
  const { heading, note } = leftWords(left);
  const lines = doc.text.split("\n").filter((line) => line.trim() !== "").length;
  const typeIn = (
    <Button
      variant="primary"
      icon={<PencilLine className="size-4" />}
      onClick={() => editText(picture && fileNoteIn(doc.text.slice(picture.start, picture.end)) ? picture : undefined)}
    >
      Type in what it says
    </Button>
  );
  const drop = <SetAside docId={doc.id} />;
  const addLine = <AddLine open={open} />;

  if (asksForNothing(left)) {
    return (
      <Page open={open} heading={heading} note={note}>
        <SetAside docId={doc.id} main />
        <WriteBack />
        {addLine}
      </Page>
    );
  }
  switch (kind) {
    case "subject":
      return (
        <Page open={open} heading={heading} said={left} note={note}>
          <Button variant="primary" icon={<ListPlus className="size-4" />} onClick={() => readSubject(doc, left.words)}>
            Read the subject too
          </Button>
          <WriteBack label="Ask what they need" />
          {addLine}
          {drop}
        </Page>
      );
    case "picture":
    case "elsewhere":
      return (
        <Page open={open} heading={heading} said={left} note={note}>
          {typeIn}
          <WriteBack label="Ask what they need" />
          {addLine}
          {drop}
        </Page>
      );
    case "question":
      return (
        <Page open={open} heading={heading} said={left} note={note}>
          <WriteBack main asked={left.words} />
          {addLine}
          {drop}
        </Page>
      );
    case "number":
      return (
        <Page open={open} heading={heading} said={left} note={note}>
          <WriteBack main />
          <SetAside docId={doc.id} label="Set it aside" />
          {addLine}
        </Page>
      );
    case "waiting":
      return (
        <Page open={open} heading={heading} said={left} note={note}>
          <WriteBack main />
          {addLine}
          {drop}
        </Page>
      );
    case "goods":
      return (
        <Page open={open} heading={heading} said={left} note={note}>
          <AddLine open={open} main span={left} />
          <WriteBack label="Ask what they need" />
          {drop}
        </Page>
      );
    default:
      return (
        <Page
          open={open}
          heading={heading}
          note={`We read ${lines === 1 ? "the one line" : allOf(lines, "lines")} of it and could not find a part they want to buy. If one is there, select its words in the message.`}
        >
          <WriteBack main label="Ask what they need" />
          {addLine}
          {drop}
        </Page>
      );
  }
}

/** Nothing in the message can be quoted. Says what it is about, and offers what can be done about that. */
export function NoLines({ open }: { open: OpenOrder }) {
  const answers = useAnswers(open);
  const answer = useFirstAnswer(open)?.answer ?? answers[0];
  if (open.work.setAside) return <PutAway open={open} />;
  const off = calledOffIn(open);
  const left = leftOver(open);
  // What the page shows on top, and the picture its button opens, need no row of their own.
  const opensPicture = !answer && !off && (left.kind === "picture" || left.kind === "elsewhere");
  const picture = opensPicture && left.picture ? [{ start: left.picture.start + 1 }] : [];
  const shown = [answer ?? off ?? left, ...picture].map(remarkId);
  return (
    <>
      {answer ? <AboutQuote open={open} answer={answer} /> : off ? <AboutOrder open={open} off={off} /> : <AboutRest open={open} left={left} />}
      <AlsoSaid open={open} without={shown} />
    </>
  );
}
