"use client";

import { ChevronsUpDown } from "lucide-react";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { BottomSheet } from "@/components/ui/dialog";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { PickList, type PickListOption } from "@/components/ui/pick-list";
import { UrgencyFlag } from "@/components/ui/urgency-flag";
import { cn } from "@/lib/cn";
import { isAfterHours } from "@/lib/hours";
import { at, formatTime } from "@/lib/time";
import type { DayKey, Scenario, ShopSettings } from "@/lib/types";
import { scrollWithin } from "./scroll-within";

export interface CallPickerProps {
  scenarios: readonly Scenario[];
  /** The call on the stand. */
  picked: Scenario;
  onPick: (id: string) => void;
  settings: ShopSettings;
  today: DayKey;
  className?: string;
}

/** "7:42 PM, after hours". Which of the two it is depends on the business hours in Settings. */
function whenIt(rings: Scenario, today: DayKey, settings: ShopSettings): string {
  const moment = at(today, rings.missedAt);
  const why = isAfterHours(moment, settings.hours) ? "after hours" : "crew on a job";
  return `${formatTime(moment)}, ${why}`;
}

function useOptions({ scenarios, today, settings }: CallPickerProps): PickListOption<string>[] {
  return useMemo(
    () =>
      scenarios.map((scenario) => ({
        value: scenario.id,
        title: scenario.title,
        detail: whenIt(scenario, today, settings),
        mark: <UrgencyFlag urgency={scenario.expectedUrgency} variant="icon" />,
      })),
    [scenarios, today, settings],
  );
}

/** The calls down the left-hand side, where there is room for them. */
export function CallPanel(props: CallPickerProps) {
  const { picked, onPick, className } = props;
  const headingId = useId();
  const options = useOptions(props);
  const scroller = useRef<HTMLDivElement>(null);

  // A link can pick a call further down than the list shows.
  useLayoutEffect(() => {
    const row = scroller.current?.querySelector("input:checked")?.closest("label");
    if (scroller.current && row) scrollWithin(scroller.current, row);
  }, [picked.id]);

  return (
    <Panel aria-labelledby={headingId} className={cn("min-h-0", className)}>
      <PanelHeader id={headingId} title="Pick a call" />
      <div ref={scroller} className="scroll-thin relative min-h-0 flex-1 overflow-y-auto">
        <PickList label="Calls to play" value={picked.id} options={options} onChange={onPick} />
      </div>
    </Panel>
  );
}

/** The same choice where there is not: one row that names the call and opens the list. */
export function CallRow(props: CallPickerProps) {
  const { picked, onPick, settings, today, className } = props;
  const options = useOptions(props);
  const [open, setOpen] = useState(false);

  // Pressing a row is a choice. Arrow keys only move through the list, so they leave it open.
  const chosen = (event: MouseEvent) => {
    if (event.detail > 0 && (event.target as Element).closest("label")) setOpen(false);
  };

  return (
    <div className={className}>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex min-h-14 w-full items-center gap-3 rounded-md border border-edge bg-navy-900 px-4 py-2 text-left hover:bg-hover"
      >
        <span className="sr-only">Pick a call. Now: </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{picked.title}</span>
          <span className="mt-0.5 block text-sm text-muted">{whenIt(picked, today, settings)}</span>
        </span>
        <ChevronsUpDown aria-hidden="true" className="size-5 shrink-0 text-muted" />
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Pick a call">
        <div className="surface-paper" onClick={chosen}>
          <PickList
            label="Calls to play"
            value={picked.id}
            options={options}
            onChange={onPick}
            className="pb-[env(safe-area-inset-bottom)]"
          />
        </div>
      </BottomSheet>
    </div>
  );
}
