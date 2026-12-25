import { CONSENT } from "@/components/lead";
import type { Lead, TimelineEvent } from "@/lib/types";

interface Reach {
  canText: boolean;
  label: string;
  reason: string;
}

/** What the sample data and the team mark someone with who said they do not text. */
const CALLS_ONLY = "Calls only";

/** Whether a text gets to this person, which decides if someone types or picks up the phone. */
export function reachOf(
  lead: Pick<Lead, "textConsent" | "tags">,
  events: readonly TimelineEvent[],
): Reach {
  const { allowed, label, reason } = CONSENT[lead.textConsent];
  if (!allowed) return { canText: false, label, reason };
  if (lead.tags.includes(CALLS_ONLY)) {
    return { canText: false, label: "Call, do not text", reason: "They said they do not text" };
  }
  const lastText = events.findLast(
    (event) => event.kind === "message" && event.channel === "sms" && event.direction === "out",
  );
  if (lastText?.kind === "message" && lastText.failedReason) {
    return { canText: false, label: "Texts do not arrive", reason: lastText.failedReason };
  }
  return { canText: true, label, reason };
}
