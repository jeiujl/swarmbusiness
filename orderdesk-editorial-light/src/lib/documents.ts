import { RFQS } from "@/data/rfqs";
import type { Rfq, SourceDoc } from "@/lib/types";

const rfqById = new Map(RFQS.map((rfq) => [rfq.id, rfq]));

export const findRfq = (id: string | null | undefined): Rfq | null =>
  (id ? rfqById.get(id) : null) ?? null;

export const isWeekend = (day: Date): boolean => day.getDay() % 6 === 0;

function workingDaysBefore(day: Date, count: number): Date {
  const at = new Date(day);
  for (let left = count; left > 0; ) {
    at.setDate(at.getDate() - 1);
    if (!isWeekend(at)) left--;
  }
  return at;
}

/** Working days from a Tuesday back to 0, 1, ... 6 days before it. A weekend counts as the Friday. */
const WORKING_DAYS_BEFORE_TUESDAY = [0, 1, 2, 2, 2, 3, 4];

/**
 * When a seed request came in, counted back from this session. The set is laid
 * out for a Tuesday, and any other day gets the same run of working days, so
 * history keeps its order and its pace and nobody seems to have worked a Sunday.
 */
export function receivedAt(rfq: Pick<Rfq, "daysAgo" | "time">, now: Date): Date {
  const [hours, minutes] = rfq.time.split(":").map(Number);
  const back = Math.floor(rfq.daysAgo / 7) * 5 + WORKING_DAYS_BEFORE_TUESDAY[rfq.daysAgo % 7];
  const on = (daysBack: number): Date => {
    const at = workingDaysBefore(now, daysBack);
    at.setHours(hours, minutes, 0, 0);
    return at;
  };
  const at = on(back);
  // Opening the demo at 6 AM should not show mail from 9 AM.
  return at > now ? on(back + 1) : at;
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

const MAIL_HEADER = /^\s*(?:from|to|cc|sent|date|subject|reply-to):.*$/gim;

/** The start of what was in it, on one line, without the mail headers pasted along with it. */
export const firstWords = ({ text }: Pick<SourceDoc, "text">): string => {
  const start = text.slice(0, 600);
  const words = start.replace(MAIL_HEADER, "").replace(/\s+/g, " ").trim();
  return (words || start.replace(/\s+/g, " ").trim()).slice(0, 240);
};

/** What we call a paste that came without a subject. */
const PASTED = "Pasted request";

/** The title is the sender's own subject line. If not it is a file's name, or the one we gave it. */
export const isTheirTitle = ({ origin, title, from }: Pick<SourceDoc, "origin" | "title" | "from">): boolean =>
  origin === "rfq" || (origin === "paste" ? title !== PASTED : from !== null && title !== "No subject");

/** Where a document came from when nobody signed it, or its number in the inbox. */
export const cameFrom = ({ id, origin }: Pick<SourceDoc, "id" | "origin">): string =>
  ({ rfq: id, paste: "Pasted here", file: "From a file" })[origin];

export function pastedDoc(text: string, now: Date): SourceDoc {
  return {
    id: `paste-${now.getTime()}`,
    origin: "paste",
    channel: "text",
    title: PASTED,
    from: null,
    receivedAt: now.toISOString(),
    text,
  };
}
