"use client";

import clsx from "clsx";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { duration, isoDay, money, plural } from "@/lib/format";
import type { InboxRow } from "@/lib/inbox";
import { workload, type FilterContext, type InboxFilters } from "@/lib/inbox-filters";
import { TOUR } from "@/lib/tour";
import type { Quote } from "@/lib/types";
import { Unread } from "./words";

/** Orders to look back on for how long one takes. */
const PACE_OVER = 20;

/** Middle value, so that one order left open over lunch does not count. */
const median = (values: number[]): number =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** "a, b and c" */
const listed = (parts: ReactNode[]) =>
  parts.map((part, i) => (
    <Fragment key={i}>
      {i === 0 ? null : i === parts.length - 1 ? " and " : ", "}
      {part}
    </Fragment>
  ));

/** Four lines of words, six on a phone, so the list below stands still when they come and as they change. */
export const ROOM = "min-h-22 max-sm:min-h-32";

/** Holds the place of the two sentences until every request is read. */
export const SummaryLoading = () => (
  <>
    <span className="block text-heading font-medium">
      <Unread>12 requests to do, 3 needed today.</Unread>
    </span>
    <span className="mt-1 block">
      <Unread>
        6 are ready to approve as they stand, 5 have fixes to accept, 4 have lines only you can settle and 2 have nothing
        to quote. 2 more wait on a manager. About 14 minutes of work at the pace of the last 20 orders.
      </Unread>
    </span>
    <span className="sr-only">Reading the requests</span>
  </>
);

/** What there is to do now, in two sentences. Every number in them opens the requests it counts. */
export function Summary({
  rows,
  ctx,
  quotes,
  onShow,
}: {
  rows: InboxRow[];
  ctx: FilterContext | null;
  quotes: Quote[];
  onShow: (filters: Partial<InboxFilters>) => void;
}) {
  const read = ctx !== null && rows.length > 0 && rows.every((row) => row.standing !== "todo" || row.open);
  const busy = !read || rows.some((row) => row.standing === "todo");
  return (
    <span data-tour={TOUR.triage} className={clsx("block", busy && ROOM)}>
      {read ? <Sentences rows={rows} ctx={ctx} quotes={quotes} onShow={onShow} /> : <SummaryLoading />}
    </span>
  );
}

function Sentences({
  rows,
  ctx,
  quotes,
  onShow,
}: {
  rows: InboxRow[];
  ctx: FilterContext;
  quotes: Quote[];
  onShow: (filters: Partial<InboxFilters>) => void;
}) {
  const { me, now } = ctx;
  const { todo, now: urgent, ready, partial, fixes, look, empty, waiting } = workload(rows, ctx);
  const manager = me.role === "manager";

  const show = (words: string, filters: Partial<InboxFilters>) => (
    <button
      type="button"
      onClick={() => onShow(filters)}
      className="rounded-tag text-carbon underline decoration-carbon-line underline-offset-3 hover:decoration-carbon"
    >
      {words}
    </button>
  );
  const requests = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  const parts = [
    ready > 0 && (
      <>
        {show(requests(ready, "is ready", "are ready"), { needs: "ready" })} to approve as{" "}
        {ready === 1 ? "it stands" : "they stand"}
      </>
    ),
    fixes > 0 && <>{show(requests(fixes, "has fixes", "have fixes"), { needs: "fixes" })} to accept</>,
    partial > 0 && (
      <>{show(requests(partial, "has something", "have something"), { needs: "partial" })} to source or ask about</>
    ),
    look > 0 && <>{show(requests(look, "has lines", "have lines"), { needs: "look" })} only you can settle</>,
    empty > 0 && show(requests(empty, "has nothing to quote", "have nothing to quote"), { needs: "empty" }),
  ].filter(Boolean);

  const pace = quotes.slice(0, PACE_OVER).map((quote) => quote.approval.seconds);
  const today = quotes.filter((quote) => isoDay(new Date(quote.createdAt)) === isoDay(now));
  const worth = today.reduce((sum, quote) => sum + quote.totals.total, 0);

  return (
    <>
      <span className="block text-heading font-medium text-ink">
        {todo === 0 ? (
          "Nothing left to do."
        ) : (
          <>
            {plural(todo, "request")} to do
            {urgent > 0 ? (
              <>, {show(urgent === todo ? "all of them needed today" : `${urgent} needed today`, { need: "now" })}</>
            ) : (
              ", none needed today"
            )}
            .
          </>
        )}
      </span>
      <span className="mt-1 block">
        {todo === 0 && today.length > 0
          ? `${plural(today.length, "quote")} approved today, worth ${money(worth)}. `
          : null}
        {parts.length > 0 ? <>{listed(parts)}. </> : null}
        {waiting === 0 ? null : manager ? (
          <>
            <Link
              href="/approvals"
              className="rounded-tag text-carbon underline decoration-carbon-line underline-offset-3 hover:decoration-carbon"
            >
              {waiting === 1 ? "1 order waits" : `${waiting} orders wait`}
            </Link>{" "}
            for your answer on a price.{" "}
          </>
        ) : (
          <>
            {show(waiting === 1 ? "1 more waits" : `${waiting} more wait`, { state: "waiting" })} on a manager.{" "}
          </>
        )}
        {todo > 0 && pace.length > 0
          ? `About ${duration(roughly(median(pace) * todo))} of work at the pace of the last ${pace.length} orders.`
          : null}
      </span>
    </>
  );
}

/** An estimate should not look exact: whole minutes above one, ten seconds below. */
const roughly = (seconds: number): number =>
  seconds < 60 ? Math.max(10, Math.round(seconds / 10) * 10) : Math.round(seconds / 60) * 60;
