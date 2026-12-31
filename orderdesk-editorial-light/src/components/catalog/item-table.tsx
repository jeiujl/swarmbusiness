"use client";

import clsx from "clsx";
import { memo, type MouseEvent } from "react";
import { Th } from "@/components/ui";
import { TIER_LABEL } from "@/data/categories";
import { branchName, type CatalogRow, type Lens } from "@/lib/catalog";
import { count, percent, plural, unitMoney } from "@/lib/format";
import type { ListKeys } from "@/lib/list";
import { LONG_CELL, LONG_HEAD, LONG_ROW, LongTable } from "./long-table";
import type { VisibleRows } from "./use-visible-rows";

/** The keyboard's place shows on the whole row. */
const ROW = clsx(
  LONG_ROW,
  "@max-[60rem]:grid-cols-[minmax(0,1fr)_auto]",
  "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-carbon",
);
const FIGURE = clsx(LONG_CELL, "text-right @max-[60rem]:hidden");
/** Folded, the parts of the first cell take places of their own in the row. */
const FOLDED = "hidden text-small text-ink-2 @max-[60rem]:block";

export const itemHref = (skuId: string) => `/catalog?item=${encodeURIComponent(skuId)}`;

/** Whether a click on a link is for the browser: a new tab, a new window. */
export const forBrowser = (event: MouseEvent) =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;

function OnHand({ row: { here, elsewhere } }: { row: CatalogRow }) {
  if (here > 0) return <>{count(here)}</>;
  if (elsewhere > 0) return <span className="text-ink-3">None</span>;
  return <span className="text-check">Out</span>;
}

function Elsewhere({ row: { here, elsewhere, sku } }: { row: CatalogRow }) {
  if (elsewhere > 0) return <>{count(elsewhere)}</>;
  return <span className="text-ink-3">{here > 0 ? "None" : plural(sku.leadDays, "day")}</span>;
}

/** The same in words, for where there are no columns to line it up in. */
function stockWords({ here, elsewhere, sku }: CatalogRow, lens: Lens): string {
  if (here + elsewhere === 0) return `Out, ${plural(sku.leadDays, "day")} from the maker`;
  const branch = branchName(lens.branch);
  if (here === 0) return `None in ${branch}, ${count(elsewhere)} elsewhere`;
  return `${count(here)} in ${branch}${elsewhere > 0 ? `, ${count(elsewhere)} elsewhere` : ""}`;
}

const Item = memo(function Item({
  row,
  index,
  lens,
  here,
  itemProps,
  onOpen,
}: {
  row: CatalogRow;
  index: number;
  lens: Lens;
  here: boolean;
  itemProps: ListKeys["itemProps"];
  onOpen: (skuId: string) => void;
}) {
  const { sku, via, price, marginPct } = row;
  return (
    <tr role="row" aria-rowindex={index + 2} className={clsx(ROW, here ? "bg-desk" : "hover:bg-desk")}>
      <td role="cell" className={clsx(LONG_CELL, "pl-2 @max-[60rem]:contents")}>
        <span className="block truncate">
          <a
            href={itemHref(sku.id)}
            {...itemProps(sku.id)}
            onClick={(event) => {
              if (forBrowser(event)) return;
              event.preventDefault();
              onOpen(sku.id);
            }}
            className="scroll-mt-12 font-semibold outline-none after:absolute after:inset-0 after:content-['']"
          >
            {sku.mpn}
          </a>{" "}
          <span className="text-ink-2">{sku.brand}</span>
          {via ? <span className="text-ink-3">, found as {via}</span> : null}
        </span>
        <span className="block truncate text-micro text-ink-2 @max-[60rem]:col-span-2 @max-[60rem]:row-start-2">
          {sku.description}
        </span>
        <span className={clsx(FOLDED, "truncate @max-[60rem]:row-start-3")}>{stockWords(row, lens)}</span>
      </td>
      <td role="cell" className={FIGURE}>
        <OnHand row={row} />
      </td>
      <td role="cell" className={FIGURE}>
        <Elsewhere row={row} />
      </td>
      <td role="cell" className={FIGURE}>
        {unitMoney(sku.cost)}
      </td>
      <td role="cell" className={clsx(LONG_CELL, "text-right @max-[60rem]:col-start-2 @max-[60rem]:row-start-1")}>
        <span className="font-medium">{unitMoney(price)}</span>
        <span className="hidden text-small text-ink-3 @max-[60rem]:inline"> {sku.uom}</span>
      </td>
      <td role="cell" className={clsx(LONG_CELL, "text-small text-ink-3 @max-[60rem]:hidden")}>
        {sku.uom}
      </td>
      <td
        role="cell"
        className={clsx(LONG_CELL, "text-right @max-[60rem]:col-start-2 @max-[60rem]:row-start-3 @max-[60rem]:text-small @max-[60rem]:text-ink-2")}
      >
        {percent(marginPct)}
        <span className="hidden @max-[60rem]:inline"> margin</span>
      </td>
    </tr>
  );
});

export function ItemTable({
  rows,
  lens,
  sort,
  list,
  visible,
  onSort,
  onOpen,
}: {
  rows: CatalogRow[];
  lens: Lens;
  sort: string;
  list: ListKeys;
  visible: VisibleRows;
  onSort: (sort: string) => void;
  onOpen: (skuId: string) => void;
}) {
  /** The way the column reads best first, then the other way, then back to the usual order. */
  const by = (column: string, first: "" | "-") => {
    const [one, other] = [`${first}${column}`, `${first === "-" ? "" : "-"}${column}`];
    return {
      dir: sort === column ? ("asc" as const) : sort === `-${column}` ? ("desc" as const) : null,
      onSort: () => onSort(sort === one ? other : sort === other ? "" : one),
    };
  };
  return (
    <LongTable
      label="Items"
      rows={rows.length}
      columns={7}
      visible={visible}
      className="[--row:3.25rem] @max-[60rem]:[--row:5.25rem]"
      folded={["Item", "Price"]}
      heads={
        <>
          <Th role="columnheader" sort={by("part", "")} className={clsx(LONG_HEAD, "pl-2!")}>Item</Th>
          <Th role="columnheader" align="right" sort={by("here", "-")} className={clsx(LONG_HEAD, "w-32")}>
            In {branchName(lens.branch)}
          </Th>
          <Th role="columnheader" align="right" className={clsx(LONG_HEAD, "w-28")}>Elsewhere</Th>
          <Th role="columnheader" align="right" sort={by("cost", "")} className={clsx(LONG_HEAD, "w-28")}>Cost</Th>
          <Th role="columnheader" align="right" sort={by("price", "")} className={clsx(LONG_HEAD, "w-40")}>
            {TIER_LABEL[lens.tier]} price
          </Th>
          <Th role="columnheader" className={clsx(LONG_HEAD, "w-14")}>
            <span className="sr-only">Sold by</span>
          </Th>
          <Th role="columnheader" align="right" sort={by("margin", "")} className={clsx(LONG_HEAD, "w-26 pr-3!")}>Margin</Th>
        </>
      }
    >
      {rows.slice(visible.from, visible.to).map((row, i) => (
        <Item
          key={row.sku.id}
          row={row}
          index={visible.from + i}
          lens={lens}
          here={list.at === row.sku.id}
          itemProps={list.itemProps}
          onOpen={onOpen}
        />
      ))}
    </LongTable>
  );
}
