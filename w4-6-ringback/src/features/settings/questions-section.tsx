"use client";

import { ArrowDown, ArrowUp, GripVertical, Lock, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import type { CSSProperties, FormEvent, ReactNode, RefObject } from "react";
import { flushSync } from "react-dom";
import { MessageBubble } from "@/components/phone/message-bubble";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Select, TextArea, TextInput } from "@/components/ui/inputs";
import { toast } from "@/components/ui/toast";
import { Switch } from "@/components/ui/toggles";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import { SETTINGS_LIMITS } from "@/lib/settings";
import { askedIn } from "@/lib/settings-effects";
import { canAddQuestion, customQuestion, isAlwaysAsked, moveItem } from "@/lib/settings-edit";
import type { IntakeQuestion } from "@/lib/types";
import { useDesk } from "./desk";
import { PhoneScreen } from "./phone-screen";
import { SectionPanel, SplitBody } from "./section-panel";
import { rowStyle, useDragOrder } from "./use-drag-order";
import { useDraft } from "./use-draft";

export function QuestionsSection() {
  return (
    <SectionPanel section="questions">
      <SplitBody effect={<QuestionsPreview />}>
        <QuestionList />
      </SplitBody>
    </SectionPanel>
  );
}

/* ------------------------------------------------------------------ */
/* The list                                                            */
/* ------------------------------------------------------------------ */

function QuestionList() {
  const { settings, change } = useDesk();
  const questions = settings.intakeQuestions;
  const [news, setNews] = useState("");
  const adder = useRef<HTMLButtonElement>(null);

  const setQuestions = (update: (current: IntakeQuestion[]) => IntakeQuestion[]) =>
    change((current) => ({ ...current, intakeQuestions: update(current.intakeQuestions) }));

  const move = (from: number, to: number) => {
    const question = questions[from];
    if (!question || !(to in questions) || from === to) return;
    setQuestions((current) => moveItem(current, from, to));
    setNews(`“${question.label}” moved to ${to + 1} of ${questions.length}.`);
  };
  const edit = (id: string, part: Partial<IntakeQuestion>) =>
    setQuestions((current) =>
      current.map((question) => (question.id === id ? { ...question, ...part } : question)),
    );
  const remove = (question: IntakeQuestion, index: number) => {
    setQuestions((current) => current.filter(({ id }) => id !== question.id));
    toast("Question removed", {
      undo: () =>
        setQuestions((current) =>
          current.some(({ id }) => id === question.id)
            ? current
            : current.toSpliced(index, 0, question),
        ),
    });
    adder.current?.focus({ preventScroll: true });
  };

  const { list, drag, handle } = useDragOrder(move);
  const asked = questions.filter((question) => question.enabled || isAlwaysAsked(question));

  return (
    <>
      <ol ref={list} className="-mt-3">
        {questions.map((question, index) => (
          <QuestionRow
            key={question.id}
            question={question}
            place={asked.indexOf(question) + 1}
            first={index === 0}
            last={index === questions.length - 1}
            onEdit={(part) => edit(question.id, part)}
            onMove={(step) => move(index, index + step)}
            onRemove={() => remove(question, index)}
            grip={
              <span
                {...handle}
                data-row={index}
                className="tap-target -ml-1 grid size-8 cursor-grab touch-none place-items-center text-steel-400 hover:text-ink active:cursor-grabbing"
              >
                <GripVertical aria-hidden="true" className="size-5" />
              </span>
            }
            lifted={drag?.from === index}
            style={rowStyle(drag, index)}
          />
        ))}
      </ol>
      <p role="status" className="sr-only">
        {news}
      </p>
      <AddQuestion
        ref={adder}
        full={!canAddQuestion(questions)}
        onAdd={(typed) => {
          const question = customQuestion(questions, typed);
          setQuestions((current) => [...current, question]);
          setNews(`“${question.label}” added. It is asked last.`);
        }}
      />
    </>
  );
}

interface QuestionRowProps {
  question: IntakeQuestion;
  /** Counts only the questions that are asked. */
  place: number;
  first: boolean;
  last: boolean;
  onEdit: (part: Partial<IntakeQuestion>) => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
  grip: ReactNode;
  /** It is being carried to another place. */
  lifted: boolean;
  style: CSSProperties | undefined;
}

function QuestionRow({
  question,
  place,
  first,
  last,
  onEdit,
  onMove,
  onRemove,
  grip,
  lifted,
  style,
}: QuestionRowProps) {
  const { label, custom, enabled } = question;
  const locked = isAlwaysAsked(question);
  const on = enabled || locked;
  const wording = useDraft({ stored: question.text, store: (text) => onEdit({ text }) });

  return (
    <li
      style={style}
      className={cn(
        "grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2 border-b border-line py-2.5",
        lifted ? "relative z-10 bg-hivis-100" : "bg-white",
      )}
    >
      {grip}
      <div className="min-w-0">
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3">
          <p className={cn("flex items-baseline gap-2 font-medium", !on && "text-muted")}>
            <span className="font-display text-xl leading-none font-bold">
              {on ? place : "Off"}
            </span>
            {label}
          </p>
          <div className="flex items-center gap-1 pointer-coarse:gap-4">
            <IconButton
              label={`Move ${label} up`}
              icon={ArrowUp}
              size="sm"
              aria-disabled={first || undefined}
              className="aria-disabled:opacity-40"
              onClick={() => onMove(-1)}
            />
            <IconButton
              label={`Move ${label} down`}
              icon={ArrowDown}
              size="sm"
              aria-disabled={last || undefined}
              className="aria-disabled:opacity-40"
              onClick={() => onMove(1)}
            />
            <Switch
              hideLabel
              label={`Ask about ${label.toLowerCase()}`}
              checked={on}
              disabled={locked}
              onChange={(next) => onEdit({ enabled: next })}
              className="ml-2 items-center! pointer-coarse:ml-0"
            />
          </div>
        </div>
        <TextArea
          aria-label={`Wording for ${label}`}
          aria-invalid={wording.unusable || undefined}
          rows={1}
          maxLength={SETTINGS_LIMITS.questionText}
          className={cn("mt-1 supports-[field-sizing:content]:resize-none", !on && "text-muted")}
          {...wording.bind}
        />
        {wording.unusable && (
          <p role="alert" className="mt-1.5 text-sm font-medium text-red-700">
            A question needs words. Leave it empty and the last wording stays. To drop it, switch it
            off.
          </p>
        )}
        {locked && (
          <p className="mt-1.5 flex items-start gap-1.5 text-sm text-muted">
            <Lock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            Always asked. Without an address nobody can be sent.
          </p>
        )}
        {custom && <CustomFields question={question} onEdit={onEdit} onRemove={onRemove} />}
      </div>
    </li>
  );
}

/** What only the shop's own questions have: a name, the answer of the simulated caller, a way out. */
function CustomFields({
  question,
  onEdit,
  onRemove,
}: Pick<QuestionRowProps, "question" | "onEdit" | "onRemove">) {
  const name = useDraft({ stored: question.label, store: (label) => onEdit({ label }) });
  return (
    <div className="mt-2.5 grid gap-x-3 gap-y-2.5 @xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Field label="The simulated caller answers">
        <TextInput
          value={question.demoReply}
          onChange={(demoReply) => onEdit({ demoReply })}
          maxLength={SETTINGS_LIMITS.demoReply}
          placeholder={NOT_SURE}
        />
      </Field>
      <Field label="Short name">
        <TextInput maxLength={SETTINGS_LIMITS.questionLabel} {...name.bind} />
      </Field>
      <Button
        variant="quiet"
        icon={Trash2}
        aria-label={`Remove ${question.label}`}
        className="-ml-2.5 justify-self-start px-2.5"
        onClick={onRemove}
      >
        Remove
      </Button>
    </div>
  );
}

/** What the engine lets a caller say when no answer was typed. */
const NOT_SURE = "not sure, can you check when you get here?";

const NOTHING = { label: "", text: "", demoReply: "" };

function AddQuestion({
  ref,
  full,
  onAdd,
}: {
  ref: RefObject<HTMLButtonElement | null>;
  full: boolean;
  onAdd: (typed: typeof NOTHING) => void;
}) {
  const [typed, setTyped] = useState<typeof NOTHING | null>(null);
  const [missing, setMissing] = useState(false);
  const question = useRef<HTMLInputElement>(null);

  /** The form goes away with whatever had the focus, so the button that opened it gets it back. */
  const close = () => {
    flushSync(() => {
      setTyped(null);
      setMissing(false);
    });
    ref.current?.focus();
  };

  if (full) {
    return (
      <p className="mt-4 text-sm text-muted">
        That is {SETTINGS_LIMITS.customQuestions} questions of your own, the most there can be.
        Remove one to add another.
      </p>
    );
  }
  if (!typed) {
    return (
      <Button ref={ref} icon={Plus} className="mt-4" onClick={() => setTyped(NOTHING)}>
        Add a question
      </Button>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!typed.text.trim()) {
      setMissing(true);
      question.current?.focus();
      return;
    }
    onAdd(typed);
    close();
  };

  return (
    <form onSubmit={submit} className="mt-4 grid gap-3">
      <Field
        label="Your question"
        error={missing && <span role="alert">Type the question first.</span>}
      >
        <TextInput
          ref={question}
          autoFocus
          maxLength={SETTINGS_LIMITS.questionText}
          value={typed.text}
          onChange={(text) => {
            setTyped({ ...typed, text });
            setMissing(false);
          }}
        />
      </Field>
      <Field
        label="What the simulated caller answers"
        hint="Nobody real is on the line. In the demo the caller replies with exactly what you type here."
      >
        <TextInput
          maxLength={SETTINGS_LIMITS.demoReply}
          placeholder={NOT_SURE}
          value={typed.demoReply}
          onChange={(demoReply) => setTyped({ ...typed, demoReply })}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Add question</Button>
        <Button variant="quiet" onClick={close}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* The effect                                                          */
/* ------------------------------------------------------------------ */

function QuestionsPreview() {
  const { settings, demoCalls } = useDesk();
  const [picked, setPicked] = useState<string | null>(null);
  const questions = settings.intakeQuestions;
  const calls = demoCalls.map(({ scenario, run }) => ({
    scenario,
    asked: askedIn(run, questions),
  }));
  const choices = calls.filter(({ asked }) => asked.length > 0);
  const call = choices.find(({ scenario }) => scenario.id === picked) ?? choices[0];
  if (!call) return null;

  const { scenario, asked } = call;
  const skipped = questions.filter(({ enabled }) => enabled).length - asked.length;
  return (
    <div className="@3xl:sticky @3xl:top-[calc(var(--console-h)+1.25rem)]">
      <Field label="How it goes on this call">
        <Select
          value={scenario.id}
          onChange={setPicked}
          options={choices.map(({ scenario: { id, title } }) => ({ value: id, label: title }))}
        />
      </Field>
      <PhoneScreen className="mt-3">
        {asked.flatMap(({ question, reply }) => [
          <MessageBubble key={question.id} message={question} />,
          <MessageBubble key={reply.id} message={reply} callerName={scenario.caller.firstName} />,
        ])}
      </PhoneScreen>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <p className="text-sm text-muted">
          {skipped > 0
            ? `Leaves out ${plural(skipped, "question")} that ${skipped === 1 ? "doesn’t" : "don’t"} fit this job.`
            : "Every question that is on gets asked."}
        </p>
        <ButtonLink href={`/?scenario=${encodeURIComponent(scenario.id)}`}>
          Play this call
        </ButtonLink>
      </div>
    </div>
  );
}
