import { startOfDay } from "@/lib/format";
import { type Language, detectLanguage } from "@/lib/sim/understand/language";
import type { TimelineEvent } from "@/lib/types";

export type MessageEvent = Extract<TimelineEvent, { kind: "message" }>;
/** Everything that is not a message and still belongs in the conversation. */
export type QuietEvent = Exclude<TimelineEvent, { kind: "message" | "ai_step" }>;

export type ThreadItem =
  | { type: "day"; key: string; at: number }
  | {
      type: "message";
      key: string;
      event: MessageEvent;
      language: Language;
      /** First of a run by the same person, so their name is shown. */
      starts: boolean;
      /** Last of the run, so the time is shown. */
      ends: boolean;
    }
  | { type: "quiet"; key: string; event: QuietEvent };

/** After this long a second text from the same person reads as a new thought. */
const RUN_GAP_MS = 10 * 60_000;
/** A stage change this soon after a booking or a quote only repeats it. */
const ECHO_MS = 5_000;

/** Leaves out the AI's inner steps, "added to the board", and "moved to Booked" right after the booking. */
function isShown(event: TimelineEvent, previous: TimelineEvent | undefined): boolean {
  if (event.kind === "ai_step") return false;
  if (event.kind !== "stage") return true;
  if (event.from === null) return false;
  const isEcho =
    (event.to === "booked" && previous?.kind === "booking") ||
    (event.to === "quoted" && previous?.kind === "quote") ||
    (event.to === "won" && previous?.kind === "quote" && previous.action === "accepted");
  return !(isEcho && previous && event.at - previous.at <= ECHO_MS);
}

function sameRun(a: TimelineEvent | undefined, b: TimelineEvent | undefined): boolean {
  return (
    a?.kind === "message" &&
    b?.kind === "message" &&
    a.author === b.author &&
    a.channel === b.channel &&
    b.at - a.at < RUN_GAP_MS &&
    startOfDay(a.at) === startOfDay(b.at) &&
    detectLanguage(a.body) === detectLanguage(b.body)
  );
}

/** Turns a lead's history into what the thread shows: day dividers, runs of messages, quiet lines. */
export function threadItems(events: TimelineEvent[]): ThreadItem[] {
  const shown = events.filter((event, i) => isShown(event, events[i - 1]));
  return shown.flatMap((event, i): ThreadItem[] => {
    const previous = shown[i - 1];
    const newDay = !previous || startOfDay(previous.at) !== startOfDay(event.at);
    const item: ThreadItem =
      event.kind === "message"
        ? {
            type: "message",
            key: event.id,
            event,
            language: detectLanguage(event.body),
            starts: !sameRun(previous, event),
            ends: !sameRun(event, shown[i + 1]),
          }
        : { type: "quiet", key: event.id, event: event as QuietEvent };
    return newDay ? [{ type: "day", key: `day-${event.id}`, at: event.at }, item] : [item];
  });
}
