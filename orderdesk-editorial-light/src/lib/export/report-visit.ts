import { wantKey } from "@/lib/export/asked-for";
import { sumMoney } from "@/lib/export/ledger";
import { lostBecause } from "@/lib/export/lost";
import { listed, NAMED, quoteList, sentence } from "@/lib/export/report-model";
import { stopsOn } from "@/lib/export/report-margin";
import { wantsIn } from "@/lib/export/report-not-carried";
import { grouped, type Scope } from "@/lib/export/report-records";
import { fillings } from "@/lib/export/report-short";
import { count, daysBetween, longDate, money, plural } from "@/lib/format";
import { quoteStatus } from "@/lib/quotes";
import type { Quote } from "@/lib/types";

/** What to bring up on a visit: whatever is waiting for an answer, went wrong, or keeps being asked for. */

/** With no answer for this long, or this close to its last day, a quote is worth a question. */
const QUIET_DAYS = 5;
const CLOSING_DAYS = 7;
const shortDay = (moment: string, now: Date) =>
  longDate(moment).replace(new RegExp(`, ${now.getFullYear()}$`), "");

const named = (quote: Quote) => `${quote.id}, ${money(quote.totals.total)} for ${quote.job ?? `"${quote.sourceTitle}"`}`;

function waiting(open: Quote[], now: Date): string[] {
  const sentAt = ({ events, createdAt }: Quote) => events.findLast(({ kind }) => kind === "sent")?.at ?? createdAt;
  return open
    .filter((quote) => quoteStatus(quote, now) === "sent")
    .filter((quote) => daysBetween(sentAt(quote), now) >= QUIET_DAYS || daysBetween(now, quote.validUntil) <= CLOSING_DAYS)
    .sort((a, b) => b.totals.total - a.totals.total)
    .slice(0, 2)
    .map((quote) => {
      const days = daysBetween(sentAt(quote), now);
      const since = days === 0 ? "went out today" : `went out ${plural(days, "day")} ago`;
      return `${named(quote)}, ${since}. It is good through ${shortDay(quote.validUntil, now)}.`;
    });
}

function notSent(open: Quote[], now: Date): string[] {
  const ids = open.filter((quote) => quoteStatus(quote, now) === "open").map(({ id }) => id);
  if (ids.length === 0) return [];
  const one = ids.length === 1;
  return [`${ids.length > NAMED + 1 ? quoteList(ids).text : listed(ids)} ${one ? "is" : "are"} approved but ${one ? "has" : "have"} not been sent.`];
}

const lost = (quotes: Quote[], now: Date): string[] =>
  quotes
    .filter((quote) => quoteStatus(quote, now) === "lost")
    .sort((a, b) => b.totals.total - a.totals.total)
    .slice(0, 2)
    .map((quote) => {
      const { reason, words } = lostBecause(quote.events.findLast(({ kind }) => kind === "lost")?.note);
      return `We lost ${named(quote)}. ${sentence(words || reason)}`;
    });

function missing(quotes: Quote[]): string[] {
  const [most] = grouped(wantsIn(quotes).filter(({ special }) => !special), ({ text }) => wantKey(text)).sort(
    ([, a], [, b]) => b.length - a.length || b[0].at.localeCompare(a[0].at),
  );
  if (!most) return [];
  const [, asked] = most;
  return asked.length === 1
    ? [`They asked for "${asked[0].text}", which we do not carry.`]
    : [`They asked ${count(asked.length)} times for "${asked[0].text}", which we do not carry. Ask how much of it they use.`];
}

function ranShort(quotes: Quote[]): string[] {
  const items = new Set(
    fillings(quotes).flatMap(({ line, filling }) => (filling.how === "short" ? [`${line.brand} ${line.mpn}`] : [])),
  );
  if (items.size === 0) return [];
  const some = [...items].slice(0, 2);
  const rest = items.size - some.length;
  return [
    `We were short of ${rest > 0 ? `${some.join(", ")} and ${plural(rest, "other item")}` : listed(some)}. Check stock before you go.`,
  ];
}

function floors(quotes: Quote[]): string[] {
  const stops = stopsOn(quotes);
  if (stops.length === 0) return [];
  const allowed = stops.filter((stop) => stop.allowed).length;
  const kept = sumMoney(stops.map(({ line }) => line.recovered));
  const held = stops.length - allowed;
  return [
    [
      `${plural(stops.length, "price")} of theirs ${stops.length === 1 ? "was" : "were"} under the floor.`,
      held > 0 && `Holding ${held === stops.length ? (held === 1 ? "it" : "them") : count(held)} kept ${money(kept)}.`,
      allowed > 0 && `A manager let ${allowed === stops.length ? (allowed === 1 ? "it" : "them") : count(allowed)} through.`,
    ]
      .filter(Boolean)
      .join(" "),
  ];
}

/** In the order they matter. For the desk's own copy only: it names lost reasons and floors. */
export function toBringUp(scope: Scope, open: Quote[]): string[] {
  const { quotes, now } = scope;
  return [
    ...waiting(open, now),
    ...notSent(open, now),
    ...lost(quotes, now),
    ...missing(quotes),
    ...ranShort(quotes),
    ...floors(quotes),
  ];
}
