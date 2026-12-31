import { CHANNEL_LABEL } from "@/lib/labels";
import { clockTime, duration, shortDate } from "@/lib/format";
import { isLiveRelease, turnaroundMinutes } from "@/lib/quotes";
import type { Quote, QuoteEvent, QuoteEventKind } from "@/lib/types";

const WHAT: Record<QuoteEventKind, string> = {
  approved: "Approved",
  revised: "Revised and approved again",
  sent: "Sent to the customer",
  won: "Won",
  lost: "Lost",
  released: "Written to the ERP",
};

interface Step {
  what: string;
  note?: string;
  by?: string;
  at: string;
}

/** "Email: panel order", unless the title already says how it came in. */
function request({ channel, sourceTitle }: Quote): string {
  const by = `${CHANNEL_LABEL[channel]}: `;
  return sourceTitle.startsWith(by) ? sourceTitle : by + sourceTitle;
}

function steps(quote: Quote): Step[] {
  const [first] = quote.events;
  const wait = turnaroundMinutes({ ...quote, createdAt: first.at });
  const told = (event: QuoteEvent): Step => {
    const { kind, note, by, at } = event;
    const saved = kind === "released" && !isLiveRelease(event);
    return {
      what: saved ? "ERP file saved" : WHAT[kind],
      // "Epicor Eclipse file": which layout it is in.
      note: event === first ? `${duration(wait * 60)} after it came in` : saved ? note?.replace(/ file$/, "") : note,
      by,
      at,
    };
  };
  return [
    { what: "Request received", note: request(quote), at: quote.receivedAt },
    ...quote.events.map(told),
  ];
}

/** Everything that has happened to the quote, oldest first. */
export function QuoteHistory({ quote }: { quote: Quote }) {
  return (
    <ol>
      {steps(quote).map(({ what, note, by, at }, i, all) => (
        <li key={`${at}-${what}`} className="relative flex gap-3 pb-4 last:pb-0">
          {i < all.length - 1 ? (
            <span aria-hidden="true" className="absolute top-3.5 bottom-[-6px] left-[3.5px] w-px bg-line-2" />
          ) : null}
          <span
            aria-hidden="true"
            className={
              i === all.length - 1
                ? "relative mt-1.5 size-2 shrink-0 rounded-full bg-ink"
                : "relative mt-1.5 size-2 shrink-0 rounded-full border border-edge bg-paper"
            }
          />
          <div className="min-w-0 flex-1">
            <p className="text-body font-medium">{what}</p>
            {note ? <p className="text-small break-words text-ink-2">{note}</p> : null}
            <p className="text-small text-ink-3">
              {by ? `${by}, ` : ""}
              <time dateTime={at}>
                {shortDate(at)}, {clockTime(at)}
              </time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
