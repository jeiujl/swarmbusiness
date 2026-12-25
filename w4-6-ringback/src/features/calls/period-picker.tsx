import { useDraft } from "@/features/settings/use-draft";
import { TextInput } from "@/components/ui/inputs";
import { Segmented } from "@/components/ui/toggles";
import { periodRange, type CallPeriod } from "@/lib/call-filters";
import { moveDate, periodLabel } from "@/lib/call-log";
import { cn } from "@/lib/cn";
import type { DateRange, DayKey } from "@/lib/types";

const ALL = "all";
const DATES = "dates";
const USUAL = [7, 30];

export interface PeriodPickerProps {
  period: CallPeriod | null;
  onChange: (period: CallPeriod | null) => void;
  today: DayKey;
  /** The days the log covers. */
  log: DateRange;
  className?: string;
}

/** All of the log, the last days, or from one date to another. */
export function PeriodPicker({ period, onChange, today, log, className }: PeriodPickerProps) {
  const days = period && "days" in period ? period.days : null;
  const range = period && !("days" in period) ? period : null;
  // A link may ask for any number of days. It gets a place of its own among the usual ones.
  const offered =
    days === null || USUAL.includes(days) ? USUAL : [...USUAL, days].sort((a, b) => a - b);

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Segmented
        label="Period"
        value={range ? DATES : days === null ? ALL : String(days)}
        options={[
          { value: ALL, label: "All" },
          ...offered.map((each) => ({
            value: String(each),
            label: each === 1 ? periodLabel({ days: 1 }) : `${each} days`,
          })),
          { value: DATES, label: "Dates" },
        ]}
        onChange={(picked) => {
          if (picked === ALL) onChange(null);
          // Starts from the days on screen, so nothing changes until a date does.
          else if (picked === DATES) onChange(periodRange(period, today) ?? log);
          else onChange({ days: Number(picked) });
        }}
        className="max-md:w-full"
      />
      {range && (
        <div className="flex items-center gap-2 max-md:w-full">
          <DateBox label="From" end="from" range={range} log={log} onChange={onChange} />
          <span aria-hidden="true" className="text-muted">
            to
          </span>
          <DateBox label="To" end="to" range={range} log={log} onChange={onChange} />
        </div>
      )}
    </div>
  );
}

function DateBox({
  label,
  end,
  range,
  log,
  onChange,
}: {
  label: string;
  end: keyof DateRange;
  range: DateRange;
  log: DateRange;
  onChange: (range: DateRange) => void;
}) {
  // Typing a year passes through the years 2, 20 and 202. Only a day the log covers counts.
  const { bind } = useDraft({
    stored: range[end],
    store: (day) => onChange(moveDate(range, end, day)),
    read: (day) => (day >= log.from && day <= log.to ? day : null),
  });
  return (
    <TextInput
      {...bind}
      type="date"
      aria-label={label}
      min={log.from}
      max={log.to}
      className="w-auto min-w-0 font-mono max-md:flex-1"
    />
  );
}
