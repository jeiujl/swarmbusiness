import { useId } from "react";
import { Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/toggles";
import { NO_FILTERS, type CallFilters } from "@/lib/call-filters";
import type { FilterGroup } from "@/lib/call-log";
import { cn } from "@/lib/cn";
import { count, plural } from "@/lib/format";
import type { DateRange, DayKey } from "@/lib/types";
import { PeriodPicker } from "./period-picker";

export interface FilterSheetProps {
  open: boolean;
  onClose: () => void;
  filters: CallFilters;
  onChange: (filters: CallFilters) => void;
  groups: readonly FilterGroup[];
  today: DayKey;
  log: DateRange;
  /** Calls left with these filters. */
  matches: number;
}

/** Every filter as a key to press. The list behind answers at once, and the button says with how many. */
export function FilterSheet({
  open,
  onClose,
  filters,
  onChange,
  groups,
  today,
  log,
  matches,
}: FilterSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Filters"
      footer={
        <>
          <Button onClick={() => onChange({ ...NO_FILTERS, query: filters.query })}>
            Clear filters
          </Button>
          <Button variant="primary" disabled={matches === 0} onClick={onClose}>
            {matches === 0 ? "No calls match" : `Show ${plural(matches, "call")}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5 px-4 py-4">
        <PeriodPicker
          period={filters.period}
          onChange={(period) => onChange({ ...filters, period })}
          today={today}
          log={log}
        />
        <Switch
          label="After hours only"
          checked={filters.afterHours === true}
          onChange={(on) => onChange({ ...filters, afterHours: on ? true : null })}
        />
        {groups.map((group) => (
          <KeyGroup key={group.id} group={group} onChange={onChange} />
        ))}
      </div>
    </BottomSheet>
  );
}

function KeyGroup({
  group,
  onChange,
}: {
  group: FilterGroup;
  onChange: (filters: CallFilters) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <h3 id={id} className="font-sans text-base font-medium">
        {group.label}
      </h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {group.options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.picked}
            onClick={() => onChange(option.pressed)}
            className={cn(
              "flex h-9 items-center gap-2 rounded-sm border px-3 whitespace-nowrap transition-colors duration-100 pointer-coarse:h-11",
              option.picked
                ? "border-ink bg-ink font-medium text-field"
                : "border-edge bg-field hover:bg-hover",
              option.count === 0 && !option.picked && "text-muted",
            )}
          >
            {option.label}
            <span className={cn("text-sm tabular-nums", !option.picked && "text-muted")}>
              {count(option.count)}
              <span className="sr-only">{option.count === 1 ? " call" : " calls"}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
