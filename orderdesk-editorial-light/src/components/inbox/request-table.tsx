"use client";

import clsx from "clsx";
import { memo, useMemo } from "react";
import { OrderLink } from "@/components/shell/order-link";
import { Checkbox, Quoted, Skeleton, Th } from "@/components/ui";
import { PERSON_BY_ID } from "@/data/company";
import { cameFrom, firstWords } from "@/lib/documents";
import { money, plural, receivedLabel } from "@/lib/format";
import { groupLabel, groupOf, type Group, type InboxRow } from "@/lib/inbox";
import { accountName, type InboxFilters } from "@/lib/inbox-filters";
import type { ListKeys } from "@/lib/list";
import { CHANNEL_ICON, Hurry, needLabel, StandingMark, Subject } from "./words";

/*
 * The list measures itself, not the window: beside the presenter's notes or on a
 * phone the same table folds into two or three lines per request.
 */
const ROW = clsx(
  // Going up, it stops under the heading that sticks to the top.
  "relative scroll-mt-9 transition-colors @max-[60rem]:scroll-mt-0",
  "@max-[60rem]:grid @max-[60rem]:gap-x-3 @max-[60rem]:gap-y-0.5 @max-[60rem]:border-b @max-[60rem]:border-line @max-[60rem]:px-2 @max-[60rem]:py-2.5",
  "@max-[60rem]:grid-cols-[1.75rem_minmax(0,1.5fr)_minmax(0,1fr)_8.5rem]",
  "@max-[38rem]:grid-cols-[1.75rem_minmax(0,1fr)_auto]",
  // The link inside has the focus; the whole row shows it.
  "has-[a:focus-visible,button:focus-visible]:outline-2 has-[a:focus-visible,button:focus-visible]:-outline-offset-2 has-[a:focus-visible,button:focus-visible]:outline-carbon",
);
const CELL = "h-14 border-b border-line px-3 align-middle @max-[68rem]:px-2 @max-[60rem]:block @max-[60rem]:h-auto @max-[60rem]:border-0 @max-[60rem]:p-0";
/** Where each cell goes when the row folds: into two lines, then into three. */
const AT = {
  check: "@max-[60rem]:row-span-2 @max-[38rem]:row-span-3",
  from: "@max-[60rem]:col-start-2 @max-[60rem]:row-start-1 @max-[38rem]:col-end-4 @max-[38rem]:pr-20",
  request: "@max-[60rem]:col-start-2 @max-[60rem]:row-start-2",
  need: "@max-[60rem]:col-start-3 @max-[60rem]:row-start-1 @max-[38rem]:col-start-2 @max-[38rem]:row-start-3",
  value: "@max-[60rem]:col-start-4 @max-[60rem]:row-start-1 @max-[38rem]:col-start-3 @max-[38rem]:row-start-2",
  stands: "@max-[60rem]:col-start-3 @max-[60rem]:row-start-2 @max-[38rem]:row-start-3 @max-[38rem]:justify-self-end",
  arrived: "@max-[60rem]:col-start-4 @max-[60rem]:row-start-2 @max-[38rem]:col-start-3 @max-[38rem]:row-start-1",
};

interface Section {
  group: Group | null;
  rows: InboxRow[];
}

const NEEDS_NOBODY: (Group | null)[] = ["waiting", "approved", "aside"];

/**
 * In its usual order the list comes in groups, due soonest first. Sorted by a
 * column it is one list, and so is a tab whose name already says it all.
 */
function sections(rows: InboxRow[], grouped: boolean, now: Date): Section[] {
  if (!grouped) return [{ group: null, rows }];
  const found: Section[] = [];
  for (const row of rows) {
    const group = groupOf(row, now);
    const last = found.at(-1);
    if (last?.group === group) last.rows.push(row);
    else found.push({ group, rows: [row] });
  }
  const [only] = found;
  return found.length === 1 && NEEDS_NOBODY.includes(only.group) ? [{ group: null, rows }] : found;
}

const worth = (rows: InboxRow[]) => rows.reduce((sum, { open }) => sum + (open?.order.totals.total ?? 0), 0);

export function RequestTable({
  rows,
  filters,
  now,
  list,
  showOwner,
  onSort,
}: {
  rows: InboxRow[];
  filters: InboxFilters;
  now: Date;
  list: ListKeys;
  showOwner: boolean;
  onSort: (sort: string) => void;
}) {
  const groups = useMemo(() => sections(rows, filters.sort === "next", now), [rows, filters.sort, now]);
  const all = list.selected.length === rows.length;

  const selectAll = {
    label: "Select all shown",
    checked: all,
    indeterminate: list.selected.length > 0 && !all,
    onChange: all ? list.clear : list.selectAll,
  };

  /** The way the column reads best first, then the other way, then back to the usual order. */
  const by = (column: string, first: "" | "-") => {
    const [one, other] = [`${first}${column}`, `${first === "-" ? "" : "-"}${column}`];
    return {
      dir: filters.sort === column ? ("asc" as const) : filters.sort === `-${column}` ? ("desc" as const) : null,
      onSort: () => onSort(filters.sort === one ? other : filters.sort === other ? "next" : one),
    };
  };

  return (
    <table role="table" aria-label="Requests" className="w-full table-fixed border-separate border-spacing-0 @max-[60rem]:block">
      <thead role="rowgroup" className="@max-[60rem]:block">
        {/* Who it is from and where it stands are read whole. A subject may be cut, its message goes on below it. */}
        <tr role="row" className="@max-[60rem]:hidden [&>th]:sticky [&>th]:top-0 [&>th]:z-1 [&>th]:bg-paper @max-[68rem]:[&>th]:px-2">
          <th role="columnheader" scope="col" className="h-9 w-11 border-b border-line pl-2 text-left">
            <Checkbox {...selectAll} hideLabel className="align-middle" />
          </th>
          <Th role="columnheader" sort={by("account", "")} className="w-[21.9%] @max-[68rem]:w-[20.9%]">From</Th>
          <Th role="columnheader">Request</Th>
          <Th role="columnheader" sort={by("need", "")} className="w-[11.8%] @max-[68rem]:w-[11%]">Needed</Th>
          <Th role="columnheader" align="right" sort={by("value", "-")} className="w-26 @max-[68rem]:w-24">Value</Th>
          <Th role="columnheader" className="w-[20.4%] @max-[68rem]:w-[19.4%]">Where it stands</Th>
          <Th role="columnheader" align="right" sort={by("received", "-")} className="w-26 @max-[68rem]:w-24">Arrived</Th>
        </tr>
        {/* Folded, the columns are gone and sorting is in the menu above. */}
        <tr role="row" className="hidden border-b border-line px-2 py-1.5 @max-[60rem]:block">
          <th role="columnheader" scope="col" className="block text-left font-normal text-ink-2">
            <Checkbox {...selectAll} />
          </th>
          {["From", "Request", "Needed", "Value", "Where it stands", "Arrived"].map((name) => (
            <th key={name} role="columnheader" scope="col" className="sr-only">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      {groups.map(({ group, rows: inGroup }, i) => (
        <tbody key={group ?? "all"} role="rowgroup" className="@max-[60rem]:block">
          {group ? (
            <tr role="row" className="@max-[60rem]:block">
              <th
                role="rowheader"
                scope="rowgroup"
                colSpan={7}
                className={clsx(
                  "border-b border-line pr-3 pb-2 pl-2 text-left font-normal @max-[60rem]:block",
                  i === 0 ? "pt-4" : "pt-8",
                )}
              >
                <span className="flex items-baseline gap-3">
                  <span className="font-semibold">{groupLabel(group, inGroup, now)}</span>
                  <span className="text-small text-ink-3">
                    {plural(inGroup.length, "request")}
                    {worth(inGroup) > 0 ? `, ${money(worth(inGroup))}` : null}
                  </span>
                </span>
              </th>
            </tr>
          ) : null}
          {inGroup.map((row) => (
            <Request
              key={row.id}
              row={row}
              now={now}
              showOwner={showOwner}
              selected={list.isSelected(row.id)}
              here={list.at === row.id}
              itemProps={list.itemProps}
              onToggle={list.toggle}
            />
          ))}
        </tbody>
      ))}
    </table>
  );
}

const Request = memo(function Request({
  row,
  now,
  showOwner,
  selected,
  here,
  itemProps,
  onToggle,
}: {
  row: InboxRow;
  now: Date;
  showOwner: boolean;
  selected: boolean;
  /** The row the keyboard is on, or was on before the request was opened. */
  here: boolean;
  itemProps: ListKeys["itemProps"];
  onToggle: ListKeys["toggle"];
}) {
  const { id, doc, open } = row;
  const Channel = CHANNEL_ICON[doc.channel];
  const account = open?.order.customer;

  return (
    <tr role="row" className={clsx(ROW, selected ? "bg-carbon-wash" : here ? "bg-desk" : "hover:bg-desk")}>
      <td role="cell" className={clsx(CELL, AT.check, "pr-0 pl-2 select-none")}>
        <Checkbox
          hideLabel
          label={`Select ${doc.title}`}
          checked={selected}
          onChange={(event) => onToggle(id, event.nativeEvent as MouseEvent)}
          className="relative z-1 align-middle"
        />
      </td>
      <td role="cell" className={clsx(CELL, AT.from)}>
        <span title={accountName(row)} className={clsx("block truncate", account && "font-medium")}>{accountName(row)}</span>
        <span className="flex items-center gap-1.5 text-small text-ink-3 @max-[60rem]:hidden">
          <Channel aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">
            {account || !open ? (doc.from?.name ?? cameFrom(doc)) : "No account on file"}
          </span>
        </span>
      </td>
      <td role="cell" className={clsx(CELL, AT.request, "@max-[60rem]:truncate")}>
        <span title={doc.title} className="block truncate @max-[60rem]:inline">
          <OrderLink
            doc={doc}
            {...itemProps(id)}
            // Cut to a box of its own: a pasted one is a button, and a button that is too long gets no dots.
            className="inline-block max-w-full truncate align-bottom font-medium text-ink outline-none after:absolute after:inset-0 after:content-['']"
          >
            <Subject doc={doc} className="text-ink!" />
          </OrderLink>
        </span>{" "}
        <span className="block truncate @max-[60rem]:inline">
          <Quoted className="text-ink-3!">{firstWords(doc)}</Quoted>
        </span>
      </td>
      <td role="cell" className={clsx(CELL, AT.need, "@max-[60rem]:truncate")}>
        <Need row={row} now={now} />
      </td>
      <td role="cell" className={clsx(CELL, AT.value, "text-right")}>
        <Value row={row} />
      </td>
      <td role="cell" className={clsx(CELL, AT.stands)}>
        <StandingMark row={row} />
      </td>
      <td role="cell" className={clsx(CELL, AT.arrived, "text-right text-small whitespace-nowrap text-ink-2")}>
        {receivedLabel(doc.receivedAt, now)}
        {showOwner ? (
          <span className="block truncate text-ink-3 @max-[60rem]:hidden">
            {PERSON_BY_ID[row.owner]?.name.split(" ")[0]}
          </span>
        ) : null}
      </td>
    </tr>
  );
});

function Need({ row: { open }, now }: { row: InboxRow; now: Date }) {
  if (!open) return <Skeleton className="h-4 w-16" />;
  const need = needLabel(open, now);
  const { rush } = open.result.header;
  return (
    <>
      {need ? (
        <span className={clsx("mr-2", need.late && "font-medium text-stop")}>{need.words}</span>
      ) : rush ? null : (
        <span className="sr-only">No date</span>
      )}
      {rush ? (
        <span className={clsx("truncate text-small", need && "block @max-[60rem]:inline")}>
          <span className="sr-only">Rush: </span>
          <Hurry rush={rush} />
        </span>
      ) : null}
    </>
  );
}

function Value({ row: { open } }: { row: InboxRow }) {
  if (!open) return <Skeleton className="ml-auto h-4 w-16" />;
  const { lines, totals } = open.order;
  if (lines.length === 0) return <span className="sr-only">Nothing to price</span>;
  return (
    <span className="flex flex-col @max-[60rem]:flex-row-reverse @max-[60rem]:items-baseline @max-[60rem]:gap-2">
      <span>{money(totals.total)}</span>
      <span className="text-small whitespace-nowrap text-ink-3 @max-[38rem]:hidden">{plural(lines.length, "line")}</span>
    </span>
  );
}
