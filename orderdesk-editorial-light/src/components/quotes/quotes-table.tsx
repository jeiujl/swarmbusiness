"use client";

import clsx from "clsx";
import Link from "next/link";
import { memo } from "react";
import { Checkbox, Th } from "@/components/ui";
import type { LedgerTotals } from "@/lib/export/ledger";
import { money, percent, plural, receivedLabel } from "@/lib/format";
import type { ListKeys } from "@/lib/list";
import type { Quote } from "@/lib/types";
import { StandingMark } from "./standing-mark";

/*
 * The list measures itself, not the window: beside the presenter's notes or on a
 * phone the same table folds into two or three lines per quote.
 */
const ROW = clsx(
  "relative transition-colors",
  "@max-[60rem]:grid @max-[60rem]:gap-x-3 @max-[60rem]:gap-y-0.5 @max-[60rem]:border-b @max-[60rem]:border-line @max-[60rem]:px-2 @max-[60rem]:py-2.5",
  "@max-[60rem]:grid-cols-[1.75rem_minmax(0,1.4fr)_minmax(0,1fr)_8rem]",
  "@max-[38rem]:grid-cols-[1.75rem_minmax(0,1fr)_auto]",
  // The link inside has the focus; the whole row shows it.
  "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-carbon",
);
const CELL =
  "h-14 border-b border-line px-3 align-middle @max-[60rem]:block @max-[60rem]:h-auto @max-[60rem]:border-0 @max-[60rem]:p-0";

/** Where each cell goes when the row folds: into two lines, then into three. */
const AT = {
  check: "@max-[60rem]:row-span-2 @max-[38rem]:row-span-3",
  number: "@max-[60rem]:col-start-2 @max-[60rem]:row-start-2",
  account: "@max-[60rem]:col-start-2 @max-[60rem]:row-start-1",
  stands: "@max-[60rem]:col-start-3 @max-[60rem]:row-start-1 @max-[38rem]:col-start-2 @max-[38rem]:row-start-3",
  approved:
    "@max-[60rem]:col-start-3 @max-[60rem]:row-start-2 @max-[38rem]:col-start-3 @max-[38rem]:row-start-3 @max-[38rem]:text-right",
  total: "@max-[60rem]:col-start-4 @max-[60rem]:row-start-1 @max-[38rem]:col-start-3",
  margin: "@max-[60rem]:col-start-4 @max-[60rem]:row-start-2 @max-[38rem]:col-start-3",
  kept: "@max-[60rem]:hidden",
};
const SECOND = "block text-small text-ink-3 @max-[60rem]:hidden";

export function QuotesTable({
  quotes,
  totals,
  sort,
  now,
  list,
  onSort,
}: {
  quotes: Quote[];
  totals: LedgerTotals;
  sort: string;
  now: Date;
  list: ListKeys;
  onSort: (sort: string) => void;
}) {
  const all = list.selected.length === quotes.length;

  /** The way the column reads best first, then the other way, then back to newest first. */
  const by = (column: string, first: "" | "-") => {
    const [one, other] = [`${first}${column}`, `${first === "-" ? "" : "-"}${column}`];
    return {
      dir: sort === column ? ("asc" as const) : sort === `-${column}` ? ("desc" as const) : null,
      onSort: () => onSort(sort === one ? other : sort === other ? "-approved" : one),
    };
  };

  return (
    <table
      role="table"
      aria-label="Quotes"
      className="w-full table-fixed border-separate border-spacing-0 @max-[60rem]:block"
    >
      <thead role="rowgroup" className="@max-[60rem]:sr-only">
        <tr role="row" className="[&>th]:sticky [&>th]:top-0 [&>th]:z-2 [&>th]:bg-paper">
          <th role="columnheader" scope="col" className="h-9 w-11 border-b border-line pl-2 text-left">
            <Checkbox
              hideLabel
              label="Select all shown"
              checked={all}
              indeterminate={list.selected.length > 0 && !all}
              onChange={all ? list.clear : list.selectAll}
              className="align-middle"
            />
          </th>
          <Th role="columnheader" sort={by("number", "-")} className="w-50">
            Quote
          </Th>
          <Th role="columnheader" sort={by("account", "")}>
            Account
          </Th>
          <Th role="columnheader" sort={by("status", "")} className="w-46">
            Status
          </Th>
          <Th role="columnheader" sort={by("approved", "-")} className="w-29">
            Approved
          </Th>
          <Th role="columnheader" align="right" sort={by("total", "-")} className="w-33">
            Total
          </Th>
          <Th role="columnheader" align="right" sort={by("margin", "")} className="w-29">
            Margin
          </Th>
          <Th role="columnheader" align="right" sort={by("kept", "-")} className="w-30">
            Margin kept
          </Th>
        </tr>
        <TotalsRow totals={totals} />
      </thead>
      <tbody role="rowgroup" className="@max-[60rem]:block">
        {quotes.map((quote) => (
          <QuoteRow
            key={quote.id}
            quote={quote}
            now={now}
            selected={list.isSelected(quote.id)}
            here={list.at === quote.id}
            itemProps={list.itemProps}
            onToggle={list.toggle}
          />
        ))}
      </tbody>
    </table>
  );
}

/** What is shown, added up, each figure at the head of its own column. */
function TotalsRow({ totals }: { totals: LedgerTotals }) {
  const cell = "h-14 border-b border-line-2 bg-desk px-3 text-right align-middle";
  const second = "block text-small font-normal text-ink-2";
  return (
    <tr role="row" className="font-medium [&>*]:sticky [&>*]:top-9 [&>*]:z-2">
      <th role="rowheader" scope="row" colSpan={5} className={cell}>
        <span className="flex items-end justify-between gap-6 text-left font-medium">
          <span className="pl-11">
            {plural(totals.quotes, "quote")} shown
            <span className={second}>{plural(totals.lines, "line")}</span>
          </span>
          <span className={second}>before freight and tax</span>
        </span>
      </th>
      <td role="cell" className={cell}>
        {money(totals.total)}
        <span className={second}>{money(totals.subtotal)}</span>
      </td>
      <td role="cell" className={cell}>
        {percent(totals.marginPct)}
        <span className={second}>{money(totals.margin)}</span>
      </td>
      <td role="cell" className={cell}>
        {money(totals.kept)}
        <span className={second}>{plural(totals.exceptions, "exception")}</span>
      </td>
    </tr>
  );
}

const QuoteRow = memo(function QuoteRow({
  quote,
  now,
  selected,
  here,
  itemProps,
  onToggle,
}: {
  quote: Quote;
  now: Date;
  selected: boolean;
  /** The row the keyboard is on, or was on before the quote was opened. */
  here: boolean;
  itemProps: ListKeys["itemProps"];
  onToggle: ListKeys["toggle"];
}) {
  const { id, customer, totals } = quote;
  const exceptions = quote.lines.filter((line) => line.exception).length;
  const about = [quote.rush && "Rush", quote.job ?? (quote.po && `PO ${quote.po}`)].filter(Boolean).join(", ");
  const [rep] = quote.approval.by.split(" ");

  return (
    <tr role="row" className={clsx(ROW, selected ? "bg-carbon-wash" : here ? "bg-desk" : "hover:bg-desk")}>
      <td role="cell" className={clsx(CELL, AT.check, "pr-0 pl-2 select-none")}>
        <Checkbox
          hideLabel
          label={`Select quote ${id}`}
          checked={selected}
          onChange={(event) => onToggle(id, event.nativeEvent as MouseEvent)}
          className="relative z-1 align-middle"
        />
      </td>
      <td role="cell" className={clsx(CELL, AT.number, "@max-[60rem]:truncate @max-[60rem]:text-small @max-[60rem]:text-ink-2")}>
        <Link
          href={`/quotes/${id}`}
          {...itemProps(id)}
          className="font-medium outline-none after:absolute after:inset-0 after:content-[''] @max-[60rem]:font-normal"
        >
          {id}
        </Link>
        {quote.revision > 1 ? <span className="text-ink-2">, revision {quote.revision}</span> : null}
        {about ? (
          <span className="block truncate text-small text-ink-3 @max-[60rem]:inline">
            <span className="hidden @max-[60rem]:inline">, </span>
            {about}
          </span>
        ) : null}
      </td>
      <td role="cell" className={clsx(CELL, AT.account)}>
        <span className="block truncate font-medium">{customer.name}</span>
        <span className={clsx(SECOND, "truncate")}>{quote.contact}</span>
      </td>
      <td role="cell" className={clsx(CELL, AT.stands)}>
        <StandingMark quote={quote} now={now} />
      </td>
      <td role="cell" className={clsx(CELL, AT.approved, "@max-[60rem]:text-small @max-[60rem]:text-ink-3")}>
        <time dateTime={quote.createdAt} className="whitespace-nowrap">
          {receivedLabel(quote.createdAt, now)}
        </time>
        <span className="block truncate text-small text-ink-3 @max-[60rem]:inline @max-[38rem]:hidden">
          <span className="hidden @max-[60rem]:inline">, </span>
          {rep}
        </span>
      </td>
      <td role="cell" className={clsx(CELL, AT.total, "text-right")}>
        {money(totals.total)}
        <span className={SECOND}>{plural(quote.lines.length, "line")}</span>
      </td>
      <td role="cell" className={clsx(CELL, AT.margin, "text-right @max-[60rem]:text-small @max-[60rem]:text-ink-3")}>
        {percent(totals.marginPct)}
        <span className="hidden @max-[60rem]:inline"> margin</span>
        <span className={SECOND}>{money(totals.subtotal - totals.cost)}</span>
      </td>
      <td role="cell" className={clsx(CELL, AT.kept, "text-right")}>
        {totals.recovered > 0 ? money(totals.recovered) : null}
        {exceptions > 0 ? <span className={SECOND}>{plural(exceptions, "exception")}</span> : null}
      </td>
    </tr>
  );
});
