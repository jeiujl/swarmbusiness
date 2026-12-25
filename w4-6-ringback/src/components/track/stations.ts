import { OUTCOME_LABEL, OUTCOME_LAMP, TRACK_LABEL, type LampTone } from "@/lib/labels";
import { TRACK_STAGES, type RecoveryOutcome, type TrackStage } from "@/lib/types";

export interface Station {
  stage: TrackStage;
  label: string;
  /** For phones, where five labels share 330 pixels. */
  short: string;
  /** "off" until the call gets this far. */
  tone: LampTone;
}

const SHORT_STAGE: Partial<Record<TrackStage, string>> = { texted: "Texted" };
const SHORT_OUTCOME: Partial<Record<RecoveryOutcome, string>> = {
  needs_callback: "Callback",
  wrong_number: "Wrong no.",
  screened: "Screened",
  answered: "Answered",
};

/**
 * The five stations as they stand. The first four light up to `stage`. The last belongs to the
 * outcome: green for booked, blue for a quote, amber for a callback, dark for everything else.
 */
export function trackStations(
  stage: TrackStage | null,
  outcome: RecoveryOutcome | null,
): Station[] {
  const reached = stage === null ? -1 : TRACK_STAGES.indexOf(stage);
  return TRACK_STAGES.map((current, index): Station => {
    if (current === "resolved") {
      const label = outcome ? OUTCOME_LABEL[outcome] : TRACK_LABEL.resolved;
      return {
        stage: current,
        label,
        short: (outcome && SHORT_OUTCOME[outcome]) ?? label,
        tone: outcome ? OUTCOME_LAMP[outcome] : "off",
      };
    }
    const label = TRACK_LABEL[current];
    return {
      stage: current,
      label,
      short: SHORT_STAGE[current] ?? label,
      tone: index > reached ? "off" : current === "missed" ? "red" : "green",
    };
  });
}

/**
 * The same thing in words: "Missed, texted back, replied, qualified, booked." When the last lamp
 * stays dark the ending is its own sentence: "Missed, texted back. No reply."
 */
export function trackSummary(stage: TrackStage | null, outcome: RecoveryOutcome | null): string {
  if (stage === null) return "Not a missed call.";
  const lit = trackStations(stage, outcome).filter((station) => station.tone !== "off");
  const words = lit.map(({ label }, index) => (index === 0 ? label : label.toLowerCase()));
  const path = `${words.join(", ")}.`;
  const ending = outcome !== null && lit.at(-1)?.stage !== "resolved";
  return ending ? `${path} ${OUTCOME_LABEL[outcome]}.` : path;
}
