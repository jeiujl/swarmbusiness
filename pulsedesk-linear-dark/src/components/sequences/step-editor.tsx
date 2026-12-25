"use client";

import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { smsLength } from "@/components/messages";
import { Button, Field, Input, Segmented, Textarea } from "@/components/ui";
import { plural } from "@/lib/format";
import { useIsMac } from "@/lib/hooks";
import { useBusiness } from "@/lib/store";
import type { Lead, SequenceChannel, SequenceStep } from "@/lib/types";
import { unknownTokens } from "./sequence-words";
import { losesOptOut, problemsIn, type StepDraft } from "./step-draft";
import { StepWords, useStepFill } from "./step-words";
import type { WaitUnit } from "./wait";

const BODY_LABEL: Record<SequenceChannel, string> = {
  sms: "Text",
  email: "Email",
  call_task: "What to do on the call",
};

const UNITS: { value: WaitUnit; label: string }[] = [
  { value: "minute", label: "Minutes" },
  { value: "hour", label: "Hours" },
  { value: "day", label: "Days" },
];

/** What gets filled in, by the name a person would use for it. */
const TOKENS = [
  { token: "first", label: "First name" },
  { token: "service", label: "Service" },
  { token: "business", label: "Business" },
  { token: "agent", label: "Assistant" },
  { token: "owner", label: "Owner" },
  { token: "phone", label: "Phone" },
  { token: "city", label: "City" },
] as const;
const KNOWN = TOKENS.map(({ token }) => token);

/** How long a text is once the names are in it, which is what the carrier counts. */
function SmsLength({ text }: { text: string }) {
  const { characters, segments, encoding } = smsLength(text);
  return (
    <span className="tabular-nums">
      {`${plural(characters, "character")}, ${plural(segments, "segment")}.`}
      {segments > 1 && ` Carriers charge for ${segments} texts.`}
      {encoding === "UCS-2" && " An emoji or accent leaves room for only 70 a segment."}
    </span>
  );
}

/** Changes one step where it stands, with the result underneath as it is typed. */
export function StepEditor({
  steps,
  step,
  draft,
  person,
  hasGone,
  onChange,
  onSave,
  onCancel,
}: {
  steps: readonly SequenceStep[];
  step: SequenceStep;
  draft: StepDraft;
  person?: Lead;
  /** They already got this step, so a change is only for whoever comes next. */
  hasGone: boolean;
  onChange: (draft: StepDraft) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const { channel } = step;
  const fill = useStepFill(channel, person);
  const { agentName } = useBusiness();
  const modifier = useIsMac() ? "⌘" : "Ctrl";
  const body = useRef<HTMLTextAreaElement>(null);
  const [hasTried, setHasTried] = useState(false);
  const isFirst = steps[0]?.id === step.id;

  useEffect(() => {
    const field = body.current;
    field?.focus({ preventScroll: true });
    field?.setSelectionRange(field.value.length, field.value.length);
    field?.closest("form")?.scrollIntoView({ block: "nearest" });
  }, []);

  const problems = problemsIn(draft, channel);
  const shown = hasTried ? problems : draft.amount.trim() ? { wait: problems.wait } : {};
  const unknown = unknownTokens(`${draft.subject} ${draft.body}`, KNOWN);
  const save = () => {
    setHasTried(true);
    if (Object.keys(problems).length === 0) onSave();
  };

  const insert = (token: string) => {
    const field = body.current;
    if (!field) return;
    field.setRangeText(`{${token}}`, field.selectionStart, field.selectionEnd, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      save();
    }
  };

  return (
    <form
      noValidate
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        save();
      }}
      onKeyDown={onKeyDown}
      className="flex max-w-[34rem] scroll-mt-16 scroll-mb-6 flex-col gap-4 pt-1"
    >
      <Field
        label={isFirst ? "Wait after the start" : "Wait after the step before"}
        error={shown.wait}
        hint={steps.at(-1)?.id === step.id ? undefined : "Later steps move along with it."}
      >
        {(field) => (
          <span className="flex flex-wrap items-center gap-2">
            <Input
              {...field}
              inputMode="numeric"
              autoComplete="off"
              value={draft.amount}
              onChange={({ target }) => onChange({ ...draft, amount: target.value })}
              className="w-20 tabular-nums"
            />
            <Segmented
              label="Counted in"
              value={draft.unit}
              onValueChange={(unit) => onChange({ ...draft, unit })}
              options={UNITS}
            />
          </span>
        )}
      </Field>

      {channel === "email" && (
        <Field label="Subject" error={shown.subject}>
          {(field) => (
            <Input
              {...field}
              value={draft.subject}
              onChange={({ target }) => onChange({ ...draft, subject: target.value })}
            />
          )}
        </Field>
      )}

      <div>
        <Field
          label={BODY_LABEL[channel]}
          error={shown.body}
          hint={channel === "sms" ? <SmsLength text={fill(draft.body)} /> : undefined}
        >
          {(field) => (
            <Textarea
              {...field}
              ref={body}
              value={draft.body}
              onChange={({ target }) => onChange({ ...draft, body: target.value })}
              className="field-sizing-content max-h-80 text-base"
            />
          )}
        </Field>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 text-xs text-ink-3">Fill in</span>
          {TOKENS.map(({ token, label }) => (
            <Button key={token} size="sm" onClick={() => insert(token)}>
              {token === "agent" ? agentName : label}
            </Button>
          ))}
        </div>
      </div>

      {unknown.length > 0 && (
        <p role="status" className="text-pretty text-waiting-ink">
          {`${unknown.join(" and ")} would go out as typed. Pick one from the list instead.`}
        </p>
      )}
      {losesOptOut(steps, draft) && (
        <p role="status" className="text-pretty text-waiting-ink">
          No text here would tell people how to stop. Keep “Reply STOP to opt out.” in one of them.
        </p>
      )}

      {channel !== "call_task" && draft.body.trim() && (
        <div className="flex flex-col gap-1.5">
          <p className="font-medium">
            {!person
              ? "What they get"
              : hasGone
                ? `${person.name} got the last version. From now on it reads`
                : `What ${person.name} gets`}
          </p>
          <StepWords step={{ ...step, subject: draft.subject, body: draft.body }} person={person} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary">
          Save step
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <span className="text-xs text-ink-3 pointer-coarse:hidden">{`${modifier} Enter saves, Esc cancels`}</span>
      </div>
    </form>
  );
}
