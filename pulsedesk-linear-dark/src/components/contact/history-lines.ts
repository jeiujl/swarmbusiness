import { CONSENT } from "@/components/lead";
import { duration, latency, plural, startOfDay } from "@/lib/format";
import type { StageKey, TimelineEvent } from "@/lib/types";
import { groupBy } from "./group-by";

type AiStep = Extract<TimelineEvent, { kind: "ai_step" }>;
type CallEvent = Extract<TimelineEvent, { kind: "call" }>;

export type HistoryIcon =
  | "text-in"
  | "text-out"
  | "email"
  | "failed"
  | "call-in"
  | "call-missed"
  | "call-out"
  | "voicemail"
  | "form"
  | "stage"
  | "booking"
  | "quote"
  | "consent"
  | "note"
  | "ai";

export interface HistoryLine {
  id: string;
  at: number;
  icon: HistoryIcon;
  /** One sentence without a full stop: "Riley, AI, texted". */
  what: string;
  /** Their words, or a detail. */
  detail?: string;
  /** What the AI did before its first reply. */
  steps?: { label: string; detail: string; atMs: number }[];
}

interface HistoryDay {
  /** Midnight, local time. */
  day: number;
  lines: HistoryLine[];
}

export interface HistoryWords {
  name: string;
  agentName: string;
  stageLabels: Record<StageKey, string>;
  /** Puts the business and the person into the words. */
  fill: (template: string) => string;
}

/** The same words as in the conversation, so one call never reads like two. */
function callWords({ direction, outcome, durationSec }: CallEvent): Pick<HistoryLine, "icon" | "what"> {
  const lasted = durationSec ? `, ${duration(durationSec * 1000)}` : "";
  if (direction === "out") {
    const what = outcome === "answered" ? `Called them${lasted}` : "Called them, no answer";
    return { icon: "call-out", what };
  }
  if (outcome === "answered") return { icon: "call-in", what: `Answered call${lasted}` };
  if (outcome === "voicemail") return { icon: "voicemail", what: `Missed call, voicemail${lasted}` };
  return {
    icon: "call-missed",
    what: durationSec ? `Missed call, rang for ${plural(durationSec, "second")}` : "Missed call",
  };
}

function lineFor(
  event: Exclude<TimelineEvent, AiStep>,
  { name, agentName, stageLabels, fill }: HistoryWords,
): Omit<HistoryLine, "id" | "at"> {
  switch (event.kind) {
    case "message": {
      const verb = event.channel === "sms" ? "texted" : "emailed";
      const who = { customer: name, ai: `${agentName}, AI,`, human: "Your team" }[event.author];
      if (event.failedReason) {
        return {
          icon: "failed",
          what: `${event.channel === "sms" ? "Text" : "Email"} not delivered: ${event.failedReason}`,
          detail: fill(event.body),
        };
      }
      const icon = event.channel === "email" ? "email" : event.direction === "in" ? "text-in" : "text-out";
      return { icon, what: `${who} ${verb}`, detail: fill(event.subject ?? event.body) };
    }
    case "call":
      return { ...callWords(event), detail: event.note && fill(event.note) };
    case "form":
      return {
        icon: "form",
        what: `Web form: ${event.formName}`,
        detail: event.fields.map(({ label, value }) => `${label}: ${fill(value)}`).join("\n"),
      };
    case "stage": {
      const who = event.by === "ai" ? `${agentName}, AI,` : "Your team";
      return {
        icon: "stage",
        what:
          event.from === null
            ? `Added to the board under ${stageLabels[event.to]}`
            : `${who} moved this from ${stageLabels[event.from]} to ${stageLabels[event.to]}`,
      };
    }
    case "booking":
      return { icon: "booking", what: `Booked: ${fill(event.label)}` };
    case "quote":
      return { icon: "quote", what: fill(event.label) };
    case "consent":
      return { icon: "consent", what: CONSENT[event.to].label, detail: fill(event.note) };
    case "note":
      return {
        icon: "note",
        what: `Note from ${event.author === "You" ? "you" : fill(event.author)}`,
        detail: fill(event.body),
      };
  }
}

/**
 * The whole history, newest first and by day. The AI's steps before its first reply
 * become one line, placed where the reply went out.
 */
export function historyDays(events: readonly TimelineEvent[], words: HistoryWords): HistoryDay[] {
  const steps = events.filter((event): event is AiStep => event.kind === "ai_step");
  const lines = events.flatMap((event): HistoryLine[] =>
    event.kind === "ai_step"
      ? []
      : [{ id: event.id, at: event.at, ...lineFor(event, words) }],
  );
  const last = steps.at(-1);
  if (last) {
    const sentAt = lines.findIndex(({ at }) => at >= last.at);
    lines.splice(sentAt === -1 ? lines.length : sentAt, 0, {
      id: last.id,
      at: last.at,
      icon: "ai",
      what: `${words.agentName}, AI, got a first reply ready in ${latency(last.atMs)}`,
      steps: steps.map(({ label, detail, atMs }) => ({ label, detail: words.fill(detail), atMs })),
    });
  }
  const days = groupBy(lines.reverse(), ({ at }) => startOfDay(at));
  return [...days].map(([day, dayLines]) => ({ day, lines: dayLines }));
}
