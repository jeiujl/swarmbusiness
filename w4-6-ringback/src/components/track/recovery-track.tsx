import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatTimeSeconds } from "@/lib/time";
import type { LocalIso, RecoveryOutcome, TrackStage } from "@/lib/types";
import { Lamp } from "../ui/lamp";
import { trackStations, trackSummary } from "./stations";

interface TrackState {
  /** Furthest lamp lit. Null when the call was answered or was spam, or has not started. */
  stage: TrackStage | null;
  /** Labels and lights the last lamp. Null while a run is still going. */
  outcome: RecoveryOutcome | null;
}

export interface RecoveryTrackRowProps extends TrackState {
  size: "row";
  className?: string;
}

export interface RecoveryTrackHeroProps extends TrackState {
  size?: "hero";
  /** When each lamp lit, on the shop's clock. */
  times?: Partial<Record<TrackStage, LocalIso>>;
  /** The station where something is happening right now. Its lamp pulses. */
  live?: TrackStage | null;
  /** A TrackClock, in its own cell at the end of the track. */
  aside?: ReactNode;
  className?: string;
}

export type RecoveryTrackProps = RecoveryTrackRowProps | RecoveryTrackHeroProps;

/**
 * Five wired lamps that light in order as a missed call becomes a booked job. `hero` runs the width of
 * the simulator on the console. `row` is five dots for a table row on paper.
 */
export function RecoveryTrack(props: RecoveryTrackProps) {
  return props.size === "row" ? <Row {...props} /> : <Hero {...props} />;
}

function Row({ stage, outcome, className }: RecoveryTrackRowProps) {
  if (stage === null) return <span className="sr-only">{trackSummary(stage, outcome)}</span>;
  return (
    <span
      role="img"
      aria-label={trackSummary(stage, outcome)}
      className={cn("inline-flex items-center gap-0.5", className)}
    >
      {trackStations(stage, outcome).map((station, index) => (
        <span key={station.stage} className="inline-flex items-center gap-0.5">
          {index > 0 && (
            <span
              className={cn("h-px w-2", station.tone === "off" ? "bg-edge" : "bg-lamp-green")}
            />
          )}
          <Lamp tone={station.tone} size="sm" />
        </span>
      ))}
    </span>
  );
}

function Hero({
  stage,
  outcome,
  times = {},
  live = null,
  aside,
  className,
}: RecoveryTrackHeroProps) {
  const stations = trackStations(stage, outcome);
  return (
    <section
      aria-label="Recovery track"
      className={cn("surface-console @container rounded-md border border-line", className)}
    >
      <div className="grid @track:grid-cols-[minmax(0,1fr)_auto]">
        <ol className="grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(3.5rem,auto)] px-3 pt-3.5 pb-3 @lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(7.25rem,auto)] @lg:px-4 @2xl:px-6 @2xl:pt-4.5 @2xl:pb-4">
          {stations.map((station, index) => {
            const time = times[station.stage];
            const next = stations[index + 1];
            const isLive = live === station.stage;
            return (
              <li
                key={station.stage}
                aria-current={isLive ? "step" : undefined}
                className="relative min-w-0"
              >
                <Lamp
                  tone={station.tone}
                  live={isLive}
                  size="lg"
                  className="block @max-2xl:size-4"
                />
                {next && <Wire lit={next.tone !== "off"} />}
                <span
                  className={cn(
                    "mt-2 block font-display text-md leading-none font-semibold whitespace-nowrap transition-colors duration-150 @max-xs:text-base @lg:text-lg @2xl:mt-3 @2xl:text-xl",
                    station.tone === "off" && !isLive && "text-muted",
                  )}
                >
                  <span className="@lg:hidden">{station.short}</span>
                  <span className="hidden @lg:inline">{station.label}</span>
                </span>
                {time ? (
                  <time
                    dateTime={time}
                    className="mt-1 block font-mono text-xs whitespace-nowrap text-muted @max-xs:tracking-tighter @2xl:mt-1.5"
                  >
                    {formatTimeSeconds(time).slice(0, -3)}
                    <span className="hidden @lg:inline">{formatTimeSeconds(time).slice(-3)}</span>
                  </time>
                ) : (
                  <span className="mt-1 block text-xs @2xl:mt-1.5">
                    {station.tone === "off" && (
                      <span className="sr-only">{unlitReason(station.stage, outcome)}</span>
                    )}
                    &nbsp;
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {aside && (
          <div className="border-line @max-track:order-first @max-track:border-b @track:border-l">
            {aside}
          </div>
        )}
      </div>
    </section>
  );
}

/** What a dark lamp means to someone who cannot see it. The outcome itself needs no explaining. */
function unlitReason(stage: TrackStage, outcome: RecoveryOutcome | null): string | null {
  if (outcome === null) return "Not yet";
  return stage === "resolved" ? null : "Never got this far";
}

/** The run of wire to the next station. Current flows left to right. */
function Wire({ lit }: { lit: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="absolute top-[7px] right-1.5 left-5.5 h-0.5 bg-edge @2xl:top-2 @2xl:right-2 @2xl:left-6.5"
    >
      <span
        className={cn(
          "block h-full origin-left bg-lamp-green transition-transform duration-300 ease-out",
          !lit && "scale-x-0",
        )}
      />
    </span>
  );
}

export interface TrackClockProps {
  /** Already formatted: "8.0 s". */
  figure: string;
  /** Finishes the sentence: "to text back. The shop opens in 12 h 18 m." */
  children: ReactNode;
}

/** The text-back time, in the cell at the end of the hero track. */
export function TrackClock({ figure, children }: TrackClockProps) {
  return (
    <div className="grid h-full grid-cols-[auto_1fr] items-center gap-3.5 px-3.5 py-2.5 @2xl:px-6 @track:w-70 @track:grid-cols-1 @track:content-center @track:gap-1.5 @track:py-3 @5xl:w-78">
      <p className="font-mono text-3xl leading-none font-medium tracking-[-0.04em] whitespace-nowrap [word-spacing:-0.28em] @track:text-[2.625rem]">
        {figure}
      </p>
      <p className="text-sm text-muted">{children}</p>
    </div>
  );
}
