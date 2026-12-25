import { money, number, percent, plural, slotLabel } from "@/lib/format";
import type { Sequence, SequenceChannel, SequenceEnrollment } from "@/lib/types";
import { nextTouchAt } from "./touch-times";

/** What a step is, as its heading. */
export const CHANNEL_LABELS: Record<SequenceChannel, string> = {
  sms: "Text",
  email: "Email",
  call_task: "Call by your team",
};

/** What a step is, inside a sentence. */
const CHANNEL_WORDS: Record<SequenceChannel, string> = {
  sms: "text",
  email: "email",
  call_task: "call for your team",
};

/** "today at 2:00 PM", "Mon, Dec 28 at 10:00 AM": a moment inside a sentence. */
export function whenInSentence(at: number, now: number): string {
  return slotLabel(at, now).replace(/^(Today|Tomorrow|Yesterday)/, (day) => day.toLowerCase());
}

/** Where someone is in a sequence and what happens to them next. */
export function standing(
  { steps, active }: Pick<Sequence, "steps" | "active">,
  enrolled: SequenceEnrollment,
  now: number,
): string {
  const { status, stepIndex } = enrolled;
  const all = plural(steps.length, "step");
  const isThrough = stepIndex >= steps.length;
  if (status === "replied") return "Stopped when they replied.";
  if (status === "finished" && !isThrough) return `Ended after step ${stepIndex} of ${steps.length}.`;
  const at = nextTouchAt(steps, enrolled, now);
  if (status === "finished" || at === null) return `All ${all} went out. No reply.`;

  const place = `Step ${stepIndex + 1} of ${steps.length}`;
  if (status === "paused") return `${place} is on hold until you resume it.`;
  if (!active) return `${place} is on hold. This sequence is turned off.`;
  return `${place}: ${CHANNEL_WORDS[steps[stepIndex].channel]}, ${whenInSentence(at, now)}.`;
}

/**
 * What came of it, as a sentence. Some sequences are not there to book anything, so
 * "0 booked" would only make a good one look bad.
 */
export function results({ enrolled, replied, booked, revenue }: Sequence["stats"]): string {
  if (enrolled === 0) return "Nobody went through it.";
  const went = `${plural(enrolled, "person", "people")} went in.`;
  const answered = `${number(replied)} replied (${percent((replied / enrolled) * 100)})`;
  if (booked === 0) return `${went} ${answered}.`;
  const worth = revenue > 0 ? `, worth ${money(revenue)}` : "";
  return `${went} ${answered} and ${number(booked)} booked${worth}.`;
}

/** Tokens that are not among the ones we can fill in, as typed: "{frist}". */
export function unknownTokens(text: string, known: readonly string[]): string[] {
  const typed = text.match(/\{[^{}\s]*\}/g) ?? [];
  return [...new Set(typed)].filter((token) => !known.includes(token.slice(1, -1)));
}
