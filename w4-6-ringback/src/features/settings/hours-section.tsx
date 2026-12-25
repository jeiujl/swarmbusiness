"use client";

import { CopyCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { TimeInput } from "@/components/ui/inputs";
import { Stat } from "@/components/ui/stat";
import { toast } from "@/components/ui/toast";
import { Switch } from "@/components/ui/toggles";
import { callsHref } from "@/lib/call-filters";
import { cn } from "@/lib/cn";
import { money, percent } from "@/lib/format";
import { summarize } from "@/lib/metrics";
import { missedByWeekday, type MissedDay } from "@/lib/settings-effects";
import {
  copyToWorkdays,
  hoursProblem,
  isWorkday,
  withDay,
  type WeekdayIndex,
} from "@/lib/settings-edit";
import type { DayHours } from "@/lib/types";
import { DayStrip, StripKey, StripScale } from "./day-strip";
import { useDesk } from "./desk";
import { SectionPanel } from "./section-panel";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/** One line a day where there is room for it. Below that the times and the strip take a line each. */
const COLUMNS =
  "[--times:18.25rem] pointer-coarse:[--times:20.5rem] @3xl:grid @3xl:grid-cols-[8.75rem_var(--times)_1.75rem_minmax(0,1fr)_8.25rem] @3xl:gap-x-3";
const LINE = "flex flex-wrap items-center gap-x-3 gap-y-2.5 @3xl:contents";

export function HoursSection() {
  const { settings, month, change } = useDesk();
  const week = useMemo(() => missedByWeekday(month), [month]);

  const copy = (day: WeekdayIndex) => {
    const previous = settings.hours;
    change((current) => ({ ...current, hours: copyToWorkdays(current.hours, day) }));
    toast(`${DAY_NAMES[day]}’s hours copied to every weekday`, {
      undo: () => change((current) => ({ ...current, hours: previous })),
    });
  };

  return (
    <SectionPanel section="hours">
      <div className={cn("px-4 pt-3 @3xl:items-end", COLUMNS)}>
        <StripKey className="@3xl:col-span-3" />
        <StripScale className="hidden @3xl:block" />
      </div>
      <ul className="px-4 @3xl:pb-2">
        {week.map((missed) => (
          <DayRow
            key={missed.day}
            missed={missed}
            stored={settings.hours[missed.day]}
            onChange={(hours) =>
              change((current) => ({
                ...current,
                hours: withDay(current.hours, missed.day, hours),
              }))
            }
            onCopy={isWorkday(missed.day) ? () => copy(missed.day) : undefined}
          />
        ))}
      </ul>
      <HoursEffect />
    </SectionPanel>
  );
}

function DayRow({
  stored,
  missed,
  onChange,
  onCopy,
}: {
  stored: DayHours;
  missed: MissedDay;
  onChange: (hours: DayHours) => void;
  onCopy?: () => void;
}) {
  const name = DAY_NAMES[missed.day];
  /** Hours that cannot be saved yet, and the ones they were typed over. */
  const [draft, setDraft] = useState<{ hours: DayHours; over: DayHours } | null>(null);
  const hours = draft?.over === stored ? draft.hours : stored;
  const problem = hoursProblem(hours);

  const edit = (part: Partial<DayHours>) => {
    const next = { ...hours, ...part };
    if (hoursProblem(next)) setDraft({ hours: next, over: stored });
    else {
      setDraft(null);
      onChange(next);
    }
  };

  return (
    <li className="border-b border-line py-3 last:border-b-0 @3xl:py-1.5">
      <div className={cn("flex flex-col gap-y-2.5 @3xl:items-center", COLUMNS)}>
        <div className={LINE}>
          <Switch
            label={name}
            checked={hours.open}
            onChange={(open) => edit({ open })}
            className="grow items-center! @xl:w-35 @xl:grow-0 @3xl:w-auto"
          />
          {hours.open ? (
            <div
              role="group"
              aria-label={`${name} hours`}
              className="flex items-center gap-2 @max-xl:order-1 @max-xl:basis-full @xl:w-(--times)"
            >
              <TimeInput
                aria-label={`${name}, opens`}
                aria-invalid={problem ? true : undefined}
                value={hours.from}
                onChange={(from) => edit({ from })}
              />
              <span className="text-muted">to</span>
              <TimeInput
                aria-label={`${name}, closes`}
                aria-invalid={problem ? true : undefined}
                aria-describedby={problem ? `${name}-problem` : undefined}
                value={hours.to}
                onChange={(to) => edit({ to })}
              />
            </div>
          ) : (
            <p className="flex items-center text-muted @max-xl:order-1 @max-xl:basis-full @xl:min-h-10 @xl:w-(--times)">
              Closed all day
            </p>
          )}
          <div className="grid w-7 place-items-center">
            {hours.open && onCopy && !problem && (
              <IconButton
                label={`Copy ${name}’s hours to every weekday`}
                icon={CopyCheck}
                size="sm"
                onClick={onCopy}
              />
            )}
          </div>
        </div>
        <div className={LINE}>
          <DayStrip
            hours={stored}
            marks={missed.marks}
            className="min-w-0 basis-full @xl:grow @xl:basis-0"
          />
          <p className="text-sm whitespace-nowrap text-muted @xl:w-33 @xl:text-right">
            <MissedWords missed={missed} />
          </p>
        </div>
      </div>
      {problem && (
        <p id={`${name}-problem`} role="alert" className="mt-1.5 text-sm font-medium text-red-700">
          {problem === "closes_at_midnight"
            ? "Not saved yet. For closing at midnight, use 11:59 PM."
            : "Not saved yet. Closing has to come after opening on the same day."}
        </p>
      )}
    </li>
  );
}

function MissedWords({ missed: { missed, missedClosed } }: { missed: MissedDay }) {
  if (missed === 0) return "None missed";
  return (
    <>
      <span className="font-semibold text-ink tabular-nums">{missedClosed}</span> of {missed} while
      closed
    </>
  );
}

function HoursEffect() {
  const { month, monthBefore, changed } = useDesk();
  const now = useMemo(() => summarize(month), [month]);
  const isChanged = changed.includes("hours");
  const before = useMemo(
    () => (isChanged ? summarize(monthBefore("hours")) : null),
    [isChanged, monthBefore],
  );

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 rounded-b-md border-t border-line bg-steel-50 p-4">
      <div className="flex flex-wrap gap-x-10 gap-y-4">
        <Stat
          value={`${now.afterHours} of ${now.missed}`}
          label="missed calls in the last 30 days came in while you were closed"
          detail={
            before && before.afterHours !== now.afterHours
              ? `That is ${percent(now.afterHoursShare)}. It was ${before.afterHours} with the original hours.`
              : `That is ${percent(now.afterHoursShare)} of them.`
          }
        />
        <Stat
          value={money(now.afterHoursRevenue)}
          label="recovered from those calls"
          detail="Demo estimate"
        />
      </div>
      <ButtonLink
        href={callsHref({
          types: ["missed_after_hours", "voicemail"],
          afterHours: true,
          period: { days: 30 },
        })}
      >
        See these calls
      </ButtonLink>
    </div>
  );
}
