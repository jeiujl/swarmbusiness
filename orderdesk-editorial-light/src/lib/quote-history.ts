import { waited } from "@/lib/format";
import { CHANNEL_LABEL } from "@/lib/labels";
import { isLiveRelease } from "@/lib/quotes";
import type { Quote, QuoteEvent, QuoteEventKind } from "@/lib/types";
import { filedBy, sumOf } from "@/lib/versions";

const WHAT: Record<QuoteEventKind, string> = {
  approved: "Approved",
  revised: "Revised and approved again",
  sent: "Sent to the customer",
  won: "Won",
  lost: "Lost",
  released: "Written to the ERP",
};

export interface HistoryStep {
  what: string;
  note?: string;
  by?: string;
  at: string;
  /** The version an approval filed, and what it came to. No sum where that version was not kept. */
  filing?: { revision: number; total: number | null };
}

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** "Email: panel order", unless the title already says how it came in. */
function requestOf({ channel, sourceTitle }: Quote): string {
  const by = `${CHANNEL_LABEL[channel]}: `;
  return sourceTitle.startsWith(by) ? sourceTitle : by + sourceTitle;
}

/** Everything that has happened to a quote and to the request before it, oldest first. The newest version comes last. */
export function historyOf(versions: Quote[]): HistoryStep[] {
  const quote = versions[versions.length - 1];
  const [first] = quote.events;
  const wait = Math.max(0, (Date.parse(first.at) - Date.parse(quote.receivedAt)) / 60_000);
  const told = (event: QuoteEvent): HistoryStep => {
    const { kind, note, by, at } = event;
    const isSaved = kind === "released" && !isLiveRelease(event);
    const revision = filedBy(event, quote);
    const total = sumOf(event, versions);
    // "Epicor Eclipse file": which layout it is in.
    const about = event === first ? capital(`${waited(wait)} after it came in`) : isSaved ? note?.replace(/ file$/, "") : note;
    const lost = revision !== null && total === null ? `Revision ${revision} was not kept.` : undefined;
    return {
      what: isSaved ? "ERP file saved" : WHAT[kind],
      note: [about, lost].filter(Boolean).join(". ") || undefined,
      by,
      at,
      filing: revision === null ? undefined : { revision, total },
    };
  };
  return [{ what: "Request received", note: requestOf(quote), at: quote.receivedAt }, ...quote.events.map(told)];
}
