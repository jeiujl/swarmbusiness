"use client";

import { create } from "zustand";
import { toast } from "@/components/ui";
import { usePulse } from "@/lib/store";
import type { Sequence, SequenceStep } from "@/lib/types";
import { LONGEST_WAIT, splitWait, WAIT_UNITS, type WaitUnit, waitBefore, withWait } from "./wait";

/** A step while it is being changed. The wait stays as typed until it is saved. */
export interface StepDraft {
  stepId: string;
  subject: string;
  body: string;
  amount: string;
  unit: WaitUnit;
}

export function draftOf(steps: readonly SequenceStep[], step: SequenceStep): StepDraft {
  const { amount, unit } = splitWait(waitBefore(steps, step.id));
  return {
    stepId: step.id,
    subject: step.subject ?? "",
    body: step.body,
    amount: String(amount),
    unit,
  };
}

const waitOf = ({ amount, unit }: Pick<StepDraft, "amount" | "unit">): number =>
  Number(amount) * WAIT_UNITS[unit];

type Problems = Partial<Record<"wait" | "subject" | "body", string>>;

/** What has to change before this can be saved. */
export function problemsIn(draft: StepDraft, channel: SequenceStep["channel"]): Problems {
  const problems: Problems = {};
  if (!/^\d+$/.test(draft.amount.trim())) problems.wait = "Type a whole number";
  else if (waitOf(draft) > LONGEST_WAIT) problems.wait = "A year is the longest wait";
  if (channel === "email" && !draft.subject.trim()) problems.subject = "An email needs a subject";
  if (!draft.body.trim()) problems.body = "Write what goes out";
  return problems;
}

type Change = Partial<Omit<SequenceStep, "id">>;

/** Every step a draft changes: the one itself, and the ones after it when the wait is new. */
export function changesFrom(
  steps: readonly SequenceStep[],
  draft: StepDraft,
): Map<string, Change> {
  const changes = new Map<string, Change>();
  const step = steps.find(({ id }) => id === draft.stepId);
  if (!step) return changes;
  const words: Change = {};
  if (draft.body.trim() !== step.body) words.body = draft.body.trim();
  if (step.channel === "email" && draft.subject.trim() !== step.subject) {
    words.subject = draft.subject.trim();
  }
  if (Object.keys(words).length > 0) changes.set(step.id, words);
  for (const { id, offsetMin } of withWait(steps, step.id, waitOf(draft))) {
    changes.set(id, { ...changes.get(id), offsetMin });
  }
  return changes;
}

/** The steps as they would be with this draft, for as long as its wait makes sense. */
export function stepsWith(steps: readonly SequenceStep[], draft?: StepDraft): SequenceStep[] {
  if (!draft) return [...steps];
  const step = steps.find(({ id }) => id === draft.stepId);
  const isReady = step && !problemsIn(draft, step.channel).wait;
  const changes = isReady ? changesFrom(steps, draft) : new Map<string, Change>();
  return steps.map((each) => ({ ...each, ...changes.get(each.id) }));
}

const saysHowToStop = (steps: readonly SequenceStep[]): boolean =>
  steps.some(({ channel, body }) => channel === "sms" && /\bSTOP\b/.test(body));

/** True when saving would take the only opt-out line out of a sequence that had one. */
export function losesOptOut(steps: readonly SequenceStep[], draft: StepDraft): boolean {
  return saysHowToStop(steps) && !saysHowToStop(stepsWith(steps, draft));
}

/** Leaves a draft behind, with a way back when something had been typed. */
export function dropDraft(
  { steps, name }: Sequence,
  draft: StepDraft,
  setDraft: (draft: StepDraft | undefined) => void,
): void {
  setDraft(undefined);
  if (changesFrom(steps, draft).size === 0) return;
  toast({
    title: "Changes not saved",
    description: name,
    action: { label: "Undo", onClick: () => setDraft(draft) },
  });
}

/** Saves a draft. Undo puts back only what this save changed. */
export function saveDraft({ id, steps, name }: Sequence, draft: StepDraft): void {
  const changes = changesFrom(steps, draft);
  if (changes.size === 0) return;
  const { updateSequenceStep } = usePulse.getState();
  const before = steps.filter((step) => changes.has(step.id));
  for (const [stepId, change] of changes) updateSequenceStep(id, stepId, change);
  toast({
    title: "Step saved",
    description: name,
    action: {
      label: "Undo",
      onClick: () => {
        for (const step of before) {
          const { subject, body, offsetMin } = step;
          const was = { subject, body, offsetMin };
          const keys = Object.keys(changes.get(step.id) ?? {}) as (keyof typeof was)[];
          updateSequenceStep(
            id,
            step.id,
            Object.fromEntries(keys.map((key) => [key, was[key]])) as Change,
          );
        }
      },
    },
  });
}

/* Kept outside the page: looking something up on another one must not cost a half-written text. */
const useDrafts = create<Record<string, StepDraft | undefined>>()(() => ({}));

/** The step being changed in one sequence of one industry, if any. */
export function useStepDraft(
  sequenceKey: string,
): [draft: StepDraft | undefined, setDraft: (draft: StepDraft | undefined) => void] {
  const draft = useDrafts((drafts) => drafts[sequenceKey]);
  return [draft, (next) => useDrafts.setState({ [sequenceKey]: next })];
}
