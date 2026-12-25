"use client";

import { ChevronDown, ChevronLeft, UserPlus } from "lucide-react";
import { type ReactNode, type Ref, useMemo, useRef, useState } from "react";
import { reachOf } from "@/components/contact/reach";
import { kindLabel } from "@/components/lead";
import { Button, Switch } from "@/components/ui";
import { useNow } from "@/lib/hooks";
import { useHotkeys } from "@/lib/hotkeys";
import { useLeads, useUi, useVertical, useWorkspace } from "@/lib/store";
import type { Lead, Sequence, SequenceStep } from "@/lib/types";
import { enroll, turn } from "./enrollment-actions";
import { PersonPicker } from "./person-picker";
import { rosterOf, runningId, whyNot } from "./roster";
import { RosterSection } from "./roster-section";
import { results } from "./sequence-words";
import { draftOf, dropDraft, saveDraft, stepsWith, useStepDraft } from "./step-draft";
import { StepEditor } from "./step-editor";
import { Timeline } from "./timeline";
import { timelineScale } from "./timeline-scale";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 py-1.5">
      <dt className="w-20 shrink-0 text-ink-3">{label}</dt>
      <dd className="min-w-0 text-pretty">{children}</dd>
    </div>
  );
}

/** Whoever the timeline is drawn for: the person next in line, or else the newest lead. */
function firstChoice(leads: readonly Lead[], inside: readonly { lead: Lead }[]): Lead | undefined {
  if (inside.length > 0) return inside[0].lead;
  return leads
    .filter(({ kind, textConsent }) => kind === "lead" && textConsent !== "opted_out")
    .reduce<Lead | undefined>(
      (newest, lead) => (newest && newest.createdAt >= lead.createdAt ? newest : lead),
      undefined,
    );
}

/** One sequence: what it is for, who is in it, and everything it says. */
export function SequenceDetail({
  sequence,
  firstShownId,
  isPage,
  headingRef,
  onLeave,
}: {
  sequence: Sequence;
  /** Whose way through it to start with. */
  firstShownId: string | null;
  /** On a phone this is the whole page, so the name is its h1 and there is a way back. */
  isPage: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
  onLeave: () => void;
}) {
  const vertical = useVertical();
  const leads = useLeads();
  const { sequences, events } = useWorkspace();
  const now = useNow();
  const presenting = useUi((state) => state.presenting);
  const [chosenId, setChosenId] = useState(firstShownId);
  const [picking, setPicking] = useState<"shown" | "added" | null>(null);
  const [draft, setDraft] = useStepDraft(`${vertical.id}/${sequence.id}`);
  const root = useRef<HTMLElement>(null);

  const roster = useMemo(() => rosterOf(leads, sequence, now), [leads, sequence, now]);
  const person =
    leads.find(({ id }) => id === chosenId) ?? firstChoice(leads, roster.inside);
  const edited = sequence.steps.find(({ id }) => id === draft?.stepId);
  const editedIndex = edited ? sequence.steps.indexOf(edited) : -1;
  const hasGone =
    person?.sequence?.sequenceId === sequence.id && editedIndex < person.sequence.stepIndex;
  const steps = stepsWith(sequence.steps, draft);
  const { each } = timelineScale(steps);

  const focusEdit = (stepId: string) =>
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLElement>(`[data-edit-step="${stepId}"]`)?.focus(),
    );
  const edit = (step: SequenceStep) => {
    if (draft) dropDraft(sequence, draft, setDraft);
    setDraft(draftOf(sequence.steps, step));
  };
  const cancel = () => {
    if (!draft) return;
    dropDraft(sequence, draft, setDraft);
    focusEdit(draft.stepId);
  };
  const save = () => {
    if (!draft) return;
    saveDraft(sequence, draft);
    setDraft(undefined);
    focusEdit(draft.stepId);
  };

  useHotkeys(
    {
      a: () => setPicking("added"),
      e: () => {
        const stepId = document.activeElement?.closest<HTMLElement>("[data-step]")?.dataset.step;
        const step = sequence.steps.find(({ id }) => id === stepId) ?? sequence.steps[0];
        if (step) edit(step);
      },
    },
    {
      enabled: !presenting,
      group: "Sequences",
      labels: { a: "Add someone", e: "Edit the step in focus, or the first one" },
    },
  );

  const nameOf = (id: string | null) => sequences.find((each) => each.id === id)?.name;
  const noteOn = (lead: Lead) => {
    const reason = whyNot(lead, sequence);
    if (reason) return reason;
    const other = nameOf(runningId(lead));
    if (other) return `Now in ${other}`;
    const { canText, label } = reachOf(lead, events[lead.id] ?? []);
    return canText ? null : label;
  };
  const add = (lead: Lead) => {
    const left = sequences.find(({ id }) => id === runningId(lead));
    enroll(lead, sequence, left);
    setChosenId(lead.id);
  };

  const Heading = isPage ? "h1" : "h2";
  const Subheading = isPage ? "h2" : "h3";
  return (
    <article ref={root} aria-label={sequence.name} className="flex max-w-3xl flex-col gap-7">
      <header>
        {isPage && (
          <Button variant="ghost" size="sm" icon={ChevronLeft} onClick={onLeave} className="-ml-2 mb-2">
            All sequences
          </Button>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <Heading
            ref={headingRef}
            tabIndex={-1}
            className="min-w-0 text-lg font-semibold text-balance outline-hidden"
          >
            {sequence.name}
          </Heading>
          <div data-present="hide" className="flex items-center gap-4">
            <Switch
              label={
                <>
                  {sequence.active ? "On" : "Off"}
                  <span className="sr-only">{`, ${sequence.name}`}</span>
                </>
              }
              checked={sequence.active}
              onCheckedChange={(isOn) => turn(sequence, isOn, roster.inside.length)}
            />
            <Button
              variant={draft ? "secondary" : "primary"}
              icon={UserPlus}
              hotkey="a"
              onClick={() => setPicking("added")}
            >
              Add someone
            </Button>
          </div>
        </div>
        <dl className="mt-3">
          <Fact label="Starts">{sequence.trigger}</Fact>
          <Fact label="Goal">{sequence.goal}</Fact>
          <Fact label="Stops">
            When they reply, or ask you to stop. If you text, call or book them, it waits.
          </Fact>
          <Fact label="Last 90 days">{results(sequence.stats)}</Fact>
        </dl>
      </header>

      <RosterSection roster={roster} sequence={sequence} headingLevel={Subheading} />

      <section>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <Subheading className="font-semibold">What goes out</Subheading>
          <Button
            variant="ghost"
            size="sm"
            data-present="hide"
            onClick={() => setPicking("shown")}
            className="-mr-2 max-sm:-ml-2"
          >
            <span className="truncate">{person ? `Shown for ${person.name}` : "Choose someone"}</span>
            <ChevronDown aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
          </Button>
        </div>
        <p className="mt-0.5 mb-5 text-pretty text-ink-3">
          {`Weekdays from 10 AM to 6 PM, never on a holiday, and at least three hours apart. One line on the ruler is ${each}.`}
        </p>
        <Timeline
          sequence={sequence}
          steps={steps}
          person={person}
          headingLevel={isPage ? "h3" : "h4"}
          editedId={edited?.id}
          onEdit={edit}
          editor={
            draft &&
            edited && (
              <StepEditor
                key={edited.id}
                steps={sequence.steps}
                step={edited}
                draft={draft}
                person={person}
                hasGone={hasGone}
                onChange={setDraft}
                onSave={save}
                onCancel={cancel}
              />
            )
          }
        />
      </section>

      <PersonPicker
        title={`Add someone to ${sequence.name}`}
        description={
          sequence.active ? undefined : "It is turned off, so they wait until you turn it on."
        }
        open={picking === "added"}
        onOpenChange={(isOpen) => setPicking(isOpen ? "added" : null)}
        groups={[
          { heading: "Leads", has: ({ kind }) => kind === "lead" },
          {
            heading: kindLabel("customer", vertical.lexicon, "many"),
            has: ({ kind }) => kind === "customer",
          },
        ]}
        noteOn={noteOn}
        isBlocked={(lead) => whyNot(lead, sequence) !== null}
        onPick={add}
      />
      <PersonPicker
        title="Show it for"
        open={picking === "shown"}
        onOpenChange={(isOpen) => setPicking(isOpen ? "shown" : null)}
        groups={[
          { heading: "In it now", has: ({ id }) => roster.inside.some(({ lead }) => lead.id === id) },
          { heading: "Everyone else", has: () => true },
        ]}
        noteOn={() => null}
        onPick={(lead) => setChosenId(lead.id)}
      />
    </article>
  );
}
