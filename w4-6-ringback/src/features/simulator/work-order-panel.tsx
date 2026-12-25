"use client";

import { useId, useLayoutEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { Lamp } from "@/components/ui/lamp";
import { Panel, PanelHeader, PanelNumber } from "@/components/ui/panel";
import { Stamp } from "@/components/ui/stamp";
import { UrgencyFlag } from "@/components/ui/urgency-flag";
import { SlotChoices, WorkOrderField, WorkOrderSheet } from "@/components/ui/work-order";
import { cn } from "@/lib/cn";
import { buildRun, frameAt } from "@/lib/engine";
import { money } from "@/lib/format";
import { JOB_STATUS_LABEL, JOB_STATUS_LAMP } from "@/lib/labels";
import type {
  DayKey,
  ResolvedJob,
  Scenario,
  Shop,
  ShopSettings,
  SimEvent,
  SimRun,
  WorkOrder,
} from "@/lib/types";
import { keepTimes } from "./line-breaks";
import { usePlayback, usePlaybackFrame } from "./playback";
import { scrollWithin } from "./scroll-within";
import { slotDays, stampWords } from "./sheet-words";

export interface WorkOrderPanelProps {
  scenario: Scenario;
  shop: Shop;
  settings: ShopSettings;
  jobs: readonly ResolvedJob[];
  today: DayKey;
  /** The call ended in front of the viewer, so the stamp comes down. */
  hit: boolean;
  className?: string;
}

const BLANK: Partial<WorkOrder> = {};
const NO_EVENTS: SimEvent[] = [];

/** Only a handle for finding the line that was filled in last. It has no style. */
const NEWEST = "newest-line";

/** Room for a flag beside a two-line reason, or a row of times. Keeps the lines below from moving. */
const TALL_LINE = "min-h-[4.375rem]";

/** The form RingBack fills in while it talks. At rest every line this call will need is printed. */
export function WorkOrderPanel(props: WorkOrderPanelProps) {
  const { shop, hit, className } = props;
  const headingId = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const run = usePlayback((state) => state.run);
  const sheet = usePlaybackFrame((frame) => frame?.workOrder) ?? BLANK;
  const events = usePlaybackFrame((frame) => frame?.events) ?? NO_EVENTS;
  const finished = usePlaybackFrame((frame) => frame?.finished) ?? false;
  const questions = useQuestions(props, run);
  const stamp = finished && run ? stampWords(run, shop) : null;

  const justFilled = finished
    ? BLANK
    : (events.findLast(({ fills }) => Object.keys(fills).length > 0)?.fills ?? BLANK);
  const isFresh = (...keys: (keyof WorkOrder)[]) => keys.some((key) => key in justFilled);

  // On a short screen the form is longer than its panel, so it follows the pen.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    if (finished) element.scrollTop = element.scrollHeight;
    else if (events.length === 0) element.scrollTop = 0;
    else {
      const newest = [...element.querySelectorAll<HTMLElement>(`.${NEWEST}`)].at(-1);
      if (newest) scrollWithin(element, newest);
    }
  }, [events, finished]);

  const row = (keys: (keyof WorkOrder)[], extra?: string) => {
    const fresh = isFresh(...keys);
    return { fresh, className: cn(extra, fresh && NEWEST) };
  };

  return (
    <Panel aria-labelledby={headingId} className={cn("min-h-0", className)}>
      <PanelHeader id={headingId} title="Work order">
        {sheet.jobId && <PanelNumber>{sheet.jobId}</PanelNumber>}
      </PanelHeader>
      <div
        ref={scroller}
        role="group"
        aria-label="What has been filled in"
        tabIndex={0}
        className="scroll-thin relative flex min-h-0 flex-1 flex-col overflow-y-auto scroll-smooth focus-visible:-outline-offset-4"
      >
        <WorkOrderSheet className="flex-none">
          <WorkOrderField label="Caller" {...row(["caller"])}>
            {sheet.caller}
          </WorkOrderField>
          <WorkOrderField label="Number" {...row(["maskedNumber"])}>
            {sheet.maskedNumber && (
              <span className="font-mono text-sm font-medium">{sheet.maskedNumber}</span>
            )}
          </WorkOrderField>
          <WorkOrderField label="Problem" {...row(["problem"])}>
            {sheet.problem}
          </WorkOrderField>
          <WorkOrderField label="Demo estimate" {...row(["value"])}>
            {typeof sheet.value === "number" && money(sheet.value)}
          </WorkOrderField>
          <WorkOrderField wide label="Urgency" {...row(["urgency", "urgencyReason"], TALL_LINE)}>
            {sheet.urgency && (
              <span className="flex items-center gap-3 pt-0.5">
                <UrgencyFlag urgency={sheet.urgency} variant="block" className="shrink-0" />
                <span className="text-sm leading-snug font-normal text-muted">
                  {sheet.urgencyReason}
                </span>
              </span>
            )}
          </WorkOrderField>
          <WorkOrderField wide label="Address" {...row(["address", "area", "inArea"], "relative")}>
            {(sheet.address || sheet.area) && (
              <>
                {[sheet.address, sheet.area].filter(Boolean).join(", ")}
                {sheet.inArea !== undefined && (
                  <Qualifier className={sheet.inArea ? "text-green-700" : "text-red-700"}>
                    {sheet.inArea ? "In the service area" : "Outside the service area"}
                  </Qualifier>
                )}
              </>
            )}
          </WorkOrderField>
          {questions.map(({ id, label }, index) => (
            <WorkOrderField
              key={id}
              label={label}
              // An odd one out runs the full width instead of leaving a hole beside it.
              wide={questions.length % 2 === 1 && index === questions.length - 1}
              {...(sheet.details?.at(-1)?.id === id && row(["details"]))}
            >
              {sheet.details?.find((detail) => detail.id === id)?.value}
            </WorkOrderField>
          ))}
          <WorkOrderField
            wide
            label="Slots offered"
            {...row(["slotsOffered", "slotPicked"], `${TALL_LINE} relative`)}
          >
            {sheet.slotsOffered && run && (
              <>
                <SlotChoices slots={sheet.slotsOffered} picked={sheet.slotPicked ?? null} />
                <Qualifier className="text-muted">
                  {slotDays(sheet.slotsOffered, run.missedAt)}
                </Qualifier>
              </>
            )}
          </WorkOrderField>
        </WorkOrderSheet>
        {/* The stamp comes down beside the last line where the sheet is wide enough, else under it. */}
        <div className="flex flex-1 flex-wrap items-start justify-end gap-x-4 px-4 pb-4 max-md:min-h-36">
          <dl className={cn("min-w-0 flex-1", stamp ? "basis-34" : "basis-full")}>
            {/* Not followed by the scrolling: it is alerted in the same breath as the flag goes up. */}
            <WorkOrderField label="Owner alert" fresh={isFresh("ownerAlert")}>
              {ownerAlert(sheet.ownerAlert)}
            </WorkOrderField>
          </dl>
          {stamp ? (
            <div className="self-end">
              <Stamp hit={hit} detail={stamp.detail}>
                {stamp.text}
              </Stamp>
            </div>
          ) : (
            finished && <NoVisit {...sheet} />
          )}
        </div>
      </div>
    </Panel>
  );
}

/** What a filled-in line needs said about it, at the end of its label so the line keeps its height. */
function Qualifier({ children, className }: { children: ReactNode; className: string }) {
  return (
    <span className={cn("absolute top-2 right-0 text-xs font-medium", className)}>{children}</span>
  );
}

/** "Dave alerted at 7:42 PM", with the reason under it. */
function ownerAlert(text: string | null | undefined): ReactNode {
  if (text === undefined) return null;
  if (text === null) {
    return <span className="font-normal text-muted">No alert for this call</span>;
  }
  const [alerted = text, ...reasons] = text.split(". ");
  // One reason is a note on a form. Two are sentences, and keep their full stops.
  const why = reasons.length === 1 ? reasons[0]?.replace(/\.$/, "") : reasons.join(". ");
  return (
    <>
      {keepTimes(alerted)}
      {why && (
        <span className="block text-sm leading-snug font-normal text-muted">{keepTimes(why)}</span>
      )}
    </>
  );
}

/** Where the stamp would be: the lane the job went to, or that there is no job. */
function NoVisit({ status, closing }: Partial<WorkOrder>) {
  if (!status) return <p className="mt-3 self-end text-right font-semibold">{closing}</p>;
  return (
    <p className="mt-3 flex items-center gap-2.5 self-end font-display text-xl leading-none font-semibold">
      <Lamp tone={JOB_STATUS_LAMP[status]} size="md" />
      {JOB_STATUS_LABEL[status]}
    </p>
  );
}

/** The intake questions this call gets answered, in the order they are asked. */
function useQuestions(
  { scenario, shop, settings, jobs, today }: WorkOrderPanelProps,
  loaded: SimRun | null,
): { id: string; label: string }[] {
  return useMemo(() => {
    // Nothing is loaded at rest, so the call is worked out in advance to see what it will ask.
    const run = loaded ?? buildRun({ scenario, shop, settings, demoDay: today, jobs: [...jobs] });
    return frameAt(run, run.totalMs).workOrder.details ?? [];
  }, [loaded, scenario, shop, settings, jobs, today]);
}
