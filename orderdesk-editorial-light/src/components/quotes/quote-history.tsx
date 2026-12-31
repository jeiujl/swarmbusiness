import clsx from "clsx";
import Link from "next/link";
import { clockTime, dateLabel, money } from "@/lib/format";
import { historyOf, type HistoryStep } from "@/lib/quote-history";
import type { Quote } from "@/lib/types";
import { versionHref } from "@/lib/versions";

/** Opens the version an approval filed. The one on show keeps its link, so that the keyboard stays where it is. */
function Version({ quote, filing, shown }: { quote: Quote; filing: NonNullable<HistoryStep["filing"]>; shown: number }) {
  const { revision, total } = filing;
  const isShown = revision === shown;
  if (total === null) return null;
  return (
    <p className="text-small">
      <Link
        href={versionHref(quote, { revision })}
        aria-current={isShown ? "page" : undefined}
        className={clsx("font-medium hover:underline touch:inline-block touch:py-2", isShown ? "text-ink" : "text-carbon")}
      >
        Revision {revision}
      </Link>
      {isShown ? <span className="text-ink-3">, on show here</span> : null}
    </p>
  );
}

/** Everything that has happened to the quote, oldest first. Every approval has what it came to, and opens what it filed. */
export function QuoteHistory({ quote, versions, shown, now }: { quote: Quote; versions: Quote[]; shown: Quote; now: Date }) {
  return (
    <ol>
      {historyOf(versions).map(({ what, note, by, at, filing }, i, all) => (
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
            <p className="flex items-baseline justify-between gap-3 text-body font-medium">
              {what}
              {filing && filing.total !== null ? <span className="shrink-0 font-normal tabular-nums">{money(filing.total)}</span> : null}
            </p>
            {note ? <p className="text-small break-words text-ink-2">{note}</p> : null}
            <p className="text-small text-ink-3">
              {by ? `${by}, ` : ""}
              <time dateTime={at}>
                {dateLabel(at, now)}, {clockTime(at)}
              </time>
            </p>
            {filing && versions.length > 1 ? <Version quote={quote} filing={filing} shown={shown.revision} /> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
