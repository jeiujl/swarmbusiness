"use client";

import { useMemo, useRef } from "react";
import { RecoveryTrack, TrackClock } from "@/components/track/recovery-track";
import { ButtonLink } from "@/components/ui/button";
import { scenariosFor } from "@/data/scenarios";
import { callsHref } from "@/lib/call-filters";
import { cn } from "@/lib/cn";
import { headline as hookFor } from "@/lib/engine";
import { callsInRange, isRecoveredBooking, lastDays, summarize } from "@/lib/metrics";
import { TRACK_STAGES, type RecoveryOutcome, type Shop, type SimRun } from "@/lib/types";
import {
  useActiveShop,
  useCalls,
  useDemoDay,
  useDemoNow,
  useHydrated,
  useJobs,
  useSettings,
} from "@/store";
import { BoardColumn } from "./board-column";
import { bringIntoView } from "./bring-into-view";
import { CallPanel, CallRow, type CallPickerProps } from "./call-picker";
import { CallerPhone } from "./caller-phone";
import { clockReading } from "./clock-words";
import { closing } from "./closing";
import { BySentence, keepTimes } from "./line-breaks";
import { startRun, usePlayback, usePlaybackFrame } from "./playback";
import { RunControls } from "./run-controls";
import { SimulatorSkeleton } from "./simulator-skeleton";
import { Stage } from "./stage";
import { useJustEnded } from "./use-just-ended";
import { usePickedCall } from "./use-picked-call";
import { WorkOrderPanel } from "./work-order-panel";

/** The month on this screen, the same one the revenue dashboard opens on. */
const MONTH_DAYS = 30;

export function SimulatorScreen() {
  return useHydrated() ? <Simulator /> : <SimulatorSkeleton />;
}

function Simulator() {
  const shop = useActiveShop();
  const settings = useSettings();
  const calls = useCalls();
  const jobs = useJobs();
  const today = useDemoDay();

  const scenarios = useMemo(() => scenariosFor(shop, today), [shop, today]);
  const { scenario, pick } = usePickedCall(scenarios);
  const run = usePlayback((state) => state.run);
  const over = usePlaybackFrame((frame) => frame?.finished) ?? false;
  const hit = useJustEnded();

  const month = useMemo(
    () => summarize(callsInRange(calls, lastDays(MONTH_DAYS, today))),
    [calls, today],
  );

  const controls = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);

  if (!scenario) return null;

  const call = over && run ? (calls.find(({ id }) => id === run.call.id) ?? null) : null;
  const ending =
    over && run
      ? closing({ run, call, month, shop, ownerName: settings.escalation.ownerName })
      : null;
  const hook = hookFor(scenario, shop, settings);

  const start = () => {
    if (!startRun(scenario.id)) return;
    requestAnimationFrame(() => {
      const bar = controls.current;
      if (!bar || !track.current || !phone.current) return;
      const stuck = getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0;
      bringIntoView(track.current, phone.current, stuck);
    });
  };

  const picker: CallPickerProps = { scenarios, picked: scenario, onPick: pick, settings, today };

  return (
    <>
      <Stage
        headline={
          <>
            {/* The pitch keeps its place, so the page stays put when the result is shorter. */}
            <span
              aria-hidden={ending ? true : undefined}
              className={cn("col-start-1 row-start-1", ending && "invisible")}
            >
              {keepTimes(hook.headline)}
            </span>
            {ending && (
              <span className="col-start-1 row-start-1 self-end">
                <BySentence>{ending.headline}</BySentence>
              </span>
            )}
          </>
        }
        sub={ending ? keepTimes(ending.sub) : <Commentary pitch={hook.sub} />}
        callRow={<CallRow {...picker} />}
        controls={<RunControls onStart={start} />}
        keepControls={run !== null}
        track={
          <Track
            shop={shop}
            usualSec={month.medianTextBackSec}
            outcome={run && over ? (call?.outcome ?? outcomeLeft(run)) : null}
          />
        }
        calls={<CallPanel {...picker} className="flex-1" />}
        phone={<CallerPhone scenario={scenario} shop={shop} />}
        order={
          <WorkOrderPanel
            scenario={scenario}
            shop={shop}
            settings={settings}
            jobs={jobs}
            today={today}
            hit={hit}
            className="flex-1"
          />
        }
        board={
          <>
            <Board
              jobs={jobs}
              today={today}
              landedJobId={call?.job?.id ?? null}
              hit={hit}
              month={month}
              added={call && isRecoveredBooking(call) ? (call.value ?? 0) : 0}
              className="flex-1"
            />
            {call?.job && (
              <ButtonLink href={callsHref({}, call.id)} className="lg:hidden">
                Read the call in the log
              </ButtonLink>
            )}
          </>
        }
        controlsRef={controls}
        trackRef={track}
        phoneRef={phone}
      />
      <Announcer ending={ending?.headline ?? null} />
    </>
  );
}

/** How the conversation ended, for a call that has since left the log. */
function outcomeLeft({ job, call }: SimRun): RecoveryOutcome {
  return job?.status ?? (call.result === "job" ? "needs_callback" : call.result);
}

/** What is going on right now, for anybody who looked away. At rest it is the pitch. */
function Commentary({ pitch }: { pitch: string }) {
  const events = usePlaybackFrame((frame) => frame?.events);
  return keepTimes(events?.at(-1)?.summary ?? pitch);
}

/** The lamps and the big clock. The only part of the page that hears about every tenth of a second. */
function Track({
  shop,
  usualSec,
  outcome,
}: {
  shop: Shop;
  usualSec: number | null;
  outcome: RecoveryOutcome | null;
}) {
  const run = usePlayback((state) => state.run);
  const frame = usePlaybackFrame();
  const reached = TRACK_STAGES.findLastIndex((stage) => frame?.lamps[stage] !== undefined);
  const { figure, words } = clockReading({ run, frame, usualSec, shop });

  return (
    <RecoveryTrack
      stage={TRACK_STAGES[reached] ?? null}
      outcome={outcome}
      times={frame?.lamps}
      live={frame && !frame.finished ? (TRACK_STAGES[reached + 1] ?? null) : null}
      aside={<TrackClock figure={figure}>{keepTimes(words)}</TrackClock>}
    />
  );
}

/** Keeps the seconds on the demo clock from drawing the whole page again. */
function Board(props: Omit<Parameters<typeof BoardColumn>[0], "now">) {
  return <BoardColumn now={useDemoNow()} {...props} />;
}

/**
 * Reads out what happens around the conversation: the ringing, the flag, the times on offer, the
 * result. The texts are left out because the thread announces those itself.
 */
function Announcer({ ending }: { ending: string | null }) {
  const events = usePlaybackFrame((frame) => frame?.events);
  const latest = events?.findLast(({ message }) => !message || message.from === "system");
  return (
    <p role="status" className="sr-only">
      {ending ?? latest?.summary}
    </p>
  );
}
