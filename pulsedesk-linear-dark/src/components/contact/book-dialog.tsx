"use client";

import { RadioGroup } from "radix-ui";
import { type RefObject, useEffect, useId, useRef, useState } from "react";
import { MessageBubble } from "@/components/messages";
import { Button, Dialog, DialogContent, Field, Input, Switch, toast } from "@/components/ui";
import { INDUSTRIES } from "@/lib/data";
import { dayLabel, startOfDay } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useHotkeys } from "@/lib/hotkeys";
import { useBusiness, useFill, useLeadEvents, useVertical, useWorkspace } from "@/lib/store";
import type { Appointment, Lead } from "@/lib/types";
import { type OpenDay, openDays } from "./open-days";
import { PickMenu } from "./pick-menu";
import { reachOf } from "./reach";
import { bookVisit, confirmationText, moveVisit, whenInFull } from "./visit-actions";
import { type VisitKind, visitKinds } from "./visit-kinds";

const HOUR = 3_600_000;
const DAYS_SHOWN = 6;

/** "Thursday, Dec 31, 10 AM to noon" without the day: "10 AM to noon". */
const timeOnly = (inFull: string) => inFull.replace(/^\w+, \w+ \d+(,| at) /, "");

function Choices({
  label,
  value,
  onPick,
  options,
  groupRef,
}: {
  label: string;
  value: number | undefined;
  onPick: (value: number) => void;
  options: { value: number; label: string }[];
  groupRef?: RefObject<HTMLDivElement | null>;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <span id={id} className="text-sm font-medium">
        {label}
      </span>
      <RadioGroup.Root
        ref={groupRef}
        aria-labelledby={id}
        value={value === undefined ? "" : String(value)}
        onValueChange={(next) => onPick(Number(next))}
        className="flex flex-wrap gap-1.5"
      >
        {options.map((option) => (
          <RadioGroup.Item
            key={option.value}
            value={String(option.value)}
            className="h-8 rounded-md border px-2.5 text-sm whitespace-nowrap text-ink-2 tabular-nums hover:border-line-strong hover:text-ink data-[state=checked]:border-ink data-[state=checked]:bg-selected data-[state=checked]:text-ink pointer-coarse:h-11 pointer-coarse:px-3.5"
          >
            {option.label}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}

/** Starts on the time picked before when it is still open, otherwise on the first one. */
function settle(days: OpenDay[], wanted: number | null): number | undefined {
  const all = days.flatMap(({ starts }) => starts);
  return all.find((start) => start === wanted) ?? all[0];
}

function BookForm({
  lead,
  visit,
  onDone,
}: {
  lead: Lead;
  /** The visit to move. Left out for a new one. */
  visit?: Appointment;
  onDone: () => void;
}) {
  const vertical = useVertical();
  const workspace = useWorkspace();
  const { agentName } = useBusiness();
  const events = useLeadEvents(lead.id);
  const fill = useFill();
  const now = useNow();
  const dayGroup = useRef<HTMLDivElement>(null);

  const [kinds] = useState<VisitKind[]>(() =>
    visit
      ? [
          {
            title: visit.title,
            minutes: visit.durationMin,
            assigneeId: visit.assigneeId,
            place: visit.location,
          },
        ]
      : visitKinds(workspace, lead, vertical),
  );
  const [kind, setKind] = useState(kinds[0]);
  const [assigneeId, setAssigneeId] = useState(kinds[0].assigneeId);
  const [picked, setPicked] = useState<number | null>(null);
  const [address, setAddress] = useState(() => fill(lead.address ?? "", lead));
  const reach = reachOf(lead, events);
  const [wantsText, setWantsText] = useState(reach.canText);

  const { schedule } = INDUSTRIES[lead.verticalId];
  const booked = workspace.appointments.filter(({ id }) => id !== visit?.id);
  const days = openDays(schedule, booked, {
    from: now + HOUR,
    minutes: kind.minutes,
    assigneeId,
    count: DAYS_SHOWN,
  })
    .map(({ day, starts }) => ({ day, starts: starts.filter((at) => at !== visit?.startAt) }))
    .filter(({ starts }) => starts.length > 0);
  const startAt = settle(days, picked);
  const day = days.find(({ starts }) => startAt !== undefined && starts.includes(startAt));

  /* Days and times are the reason this is open, so the arrow keys work on them at once. */
  useEffect(() => {
    const timer = setTimeout(() =>
      dayGroup.current?.querySelector<HTMLElement>("[data-state='checked']")?.focus(),
    );
    return () => clearTimeout(timer);
  }, []);

  const word = vertical.lexicon.booking;
  const save = () => {
    if (startAt === undefined) return;
    const withText = reach.canText && wantsText;
    const goesOut = kind.place === null;
    const undo = visit
      ? moveVisit(lead, visit, { startAt, assigneeId }, withText)
      : bookVisit(
          lead,
          {
            title: kind.title,
            assigneeId,
            startAt,
            durationMin: kind.minutes,
            location: kind.place ?? (address.trim() || lead.city),
          },
          withText,
          goesOut ? address.trim() : undefined,
        );
    toast({
      title: `${word.charAt(0).toUpperCase()}${word.slice(1)} ${visit ? "moved" : "booked"}`,
      description: `${lead.name}, ${whenInFull(lead, startAt, kind.minutes)}`,
      action: { label: "Undo", onClick: undo },
    });
    onDone();
  };
  useHotkeys({ "mod+enter": save }, { allowInDialog: true, allowInInput: true });

  return (
    <DialogContent
      title={visit ? `Move ${word}` : `Book ${word}`}
      description={visit ? `${lead.name}, ${visit.title}` : lead.name}
      footer={
        <>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button
            variant="primary"
            hotkey="mod+enter"
            disabled={startAt === undefined}
            onClick={save}
            data-testid="book-save"
          >
            {visit ? `Move ${word}` : `Book ${word}`}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {!visit && (
            <PickMenu
              label="What"
              value={kind.title}
              onPick={(title) => {
                const next = kinds.find((option) => option.title === title) ?? kind;
                setKind(next);
                setAssigneeId(next.assigneeId);
              }}
              options={kinds.map(({ title, minutes }) => ({
                value: title,
                label: title,
                note: `${minutes} min`,
              }))}
            />
          )}
          <PickMenu
            label="With"
            value={assigneeId}
            onPick={setAssigneeId}
            options={vertical.team.map(({ id, name, role }) => ({
              value: id,
              label: name,
              note: role,
            }))}
          />
        </div>
        {days.length === 0 ? (
          <p className="text-ink-2">
            Nothing is open in the next three months. Pick somebody else, or a shorter visit.
          </p>
        ) : (
          <>
            <Choices
              label="Day"
              groupRef={dayGroup}
              value={day?.day}
              onPick={(next) =>
                setPicked(days.find((option) => option.day === next)?.starts[0] ?? null)
              }
              options={days.map((option) => ({
                value: option.day,
                label: dayLabel(option.day, startOfDay(now)),
              }))}
            />
            <Choices
              label="Time"
              value={startAt}
              onPick={setPicked}
              options={(day?.starts ?? []).map((start) => ({
                value: start,
                label: timeOnly(whenInFull(lead, start, kind.minutes)),
              }))}
            />
          </>
        )}
        {!visit && kind.place === null && (
          <Field
            label="Where"
            hint={address ? undefined : `We only know the city, ${lead.city}.`}
          >
            {(props) => (
              <Input
                {...props}
                value={address}
                placeholder="Street and number"
                autoComplete="off"
                onChange={(event) => setAddress(event.target.value)}
              />
            )}
          </Field>
        )}
        {reach.canText ? (
          <div className="flex flex-col gap-2.5 border-t pt-4">
            <Switch label="Text them the time" checked={wantsText} onCheckedChange={setWantsText} />
            {wantsText && startAt !== undefined && (
              <MessageBubble
                author="ai"
                label={`${agentName}, AI`}
                lang={lead.language === "es" ? "es" : undefined}
              >
                {confirmationText(lead, startAt, kind.minutes, visit !== undefined)}
              </MessageBubble>
            )}
          </div>
        ) : (
          <p className="border-t pt-4 text-ink-2">
            Tell them the time on the phone. {reach.label}: {reach.reason}.
          </p>
        )}
      </div>
    </DialogContent>
  );
}

/** Books a visit in an open slot, or gives one another time. */
export function BookDialog({
  lead,
  visit,
  open,
  onOpenChange,
}: {
  lead: Lead;
  visit?: Appointment;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <BookForm lead={lead} visit={visit} onDone={() => onOpenChange(false)} />}
    </Dialog>
  );
}
