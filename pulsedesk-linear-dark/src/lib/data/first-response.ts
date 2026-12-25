/**
 * What PulseDesk did between "the phone stopped ringing" and "the text went out",
 * so a contact's first response can be played back step by step.
 */

import { duration } from "@/lib/format";
import type { Lead, NewTimelineEvent } from "@/lib/types";
import type { Industry, Line } from "./author";

type Step = { label: string; detail: string; share: number };

/** What came in and how it was picked up. */
function caught(arrival: Line): Pick<Step, "label" | "detail"> {
  switch (arrival.do) {
    case "missed":
      return {
        label: "Caught the missed call",
        detail: `Rang for ${arrival.rang} seconds and nobody could pick up`,
      };
    case "voicemail":
      return {
        label: "Caught the missed call",
        detail: `They left a voicemail, ${duration(arrival.seconds * 1000)} long`,
      };
    case "form":
      return { label: "Got the form", detail: arrival.name };
    default:
      return { label: "Got the text", detail: "Sent to the business number" };
  }
}

/** Why one text back is allowed. It depends on how they got in touch, not on what they said later. */
function permission(arrival: Line, source: Lead["source"]): string {
  switch (arrival.do) {
    case "missed":
    case "voicemail":
      return "They called this number, so one text back is fine";
    case "form":
      return source === "chat"
        ? "They left their number in the chat"
        : "They ticked the box on the form";
    default:
      return "They texted first";
  }
}

export function firstResponseSteps(
  lead: Lead,
  arrival: Line,
  { config }: Industry,
): NewTimelineEvent[] {
  const total = lead.firstResponseMs ?? 0;
  const isKnown = lead.kind === "customer" || lead.duplicateOf !== undefined;
  const saidWhatTheyNeed = arrival.do !== "missed";
  const steps: Step[] = [
    { ...caught(arrival), share: 0.05 },
    {
      label: "Looked up the number",
      detail: isKnown ? `Already on file as a ${config.lexicon.customer}` : "Nobody on file with it yet",
      share: 0.18,
    },
    {
      label: "Checked it may text",
      detail: permission(arrival, lead.source),
      share: 0.27,
    },
    {
      label: "Read what they need",
      detail: saidWhatTheyNeed ? lead.need : "No message left, so ask what they need",
      share: 0.62,
    },
    {
      label: "Wrote the first text",
      detail:
        lead.language === "es"
          ? "In Spanish, because they wrote in Spanish"
          : lead.afterHours
            ? "The closed-hours version, with one question"
            : "One question, and how to stop the texts",
      share: 0.92,
    },
    { label: "Sent it", detail: `To ${lead.phone}`, share: 1 },
  ];
  return steps.map(({ label, detail, share }) => {
    const atMs = Math.round(total * share);
    return { kind: "ai_step", at: lead.createdAt + atMs, label, detail, atMs };
  });
}
