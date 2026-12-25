import { RFQS } from "@/data/rfqs";
import type { Rfq, SourceDoc } from "@/lib/types";

const rfqById = new Map(RFQS.map((rfq) => [rfq.id, rfq]));

export const findRfq = (id: string | null | undefined): Rfq | null =>
  (id ? rfqById.get(id) : null) ?? null;

/** Resolves a seed request's relative timestamp against the current session. */
export function receivedAt(rfq: Pick<Rfq, "daysAgo" | "time">, now: Date): Date {
  const [hours, minutes] = rfq.time.split(":").map(Number);
  const at = new Date(now);
  at.setDate(at.getDate() - rfq.daysAgo);
  at.setHours(hours, minutes, 0, 0);
  // Opening the demo at 6 AM should not show mail from 9 AM.
  if (at > now) at.setDate(at.getDate() - 1);
  return at;
}

export function rfqToDoc(rfq: Rfq, now: Date): SourceDoc {
  return {
    id: rfq.id,
    origin: "rfq",
    channel: rfq.channel,
    title: rfq.subject,
    from: rfq.from,
    receivedAt: receivedAt(rfq, now).toISOString(),
    text: rfq.body,
    attachment: rfq.attachment,
  };
}

export function pastedDoc(text: string, now: Date): SourceDoc {
  return {
    id: `paste-${now.getTime()}`,
    origin: "paste",
    channel: "text",
    title: "Pasted request",
    from: null,
    receivedAt: now.toISOString(),
    text,
  };
}
