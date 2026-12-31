"use client";

import clsx from "clsx";
import { FileDown } from "lucide-react";
import { useMemo, useState } from "react";
import { Landing, Step, StepBody } from "@/components/shell/task";
import { Button, Checkbox, EmptyState, KeyHint, Notice, Select, Tabs, Th } from "@/components/ui";
import { CATEGORIES, CATEGORY_BY_ID } from "@/data/categories";
import { useCommands, type Command } from "@/lib/commands";
import { toCsv, UTF8_BOM, type Column } from "@/lib/csv";
import { download } from "@/lib/download";
import { count, isoDay, longDate, percent, plural, unitMoney } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useListKeys } from "@/lib/list";
import { BIG_MOVE, costsHoldFrom, type PriceChange, type PriceRow, type PriceTable } from "@/lib/price-file";
import { useMe } from "@/lib/store";
import type { CategoryId } from "@/lib/types";
import { LONG_CELL, LONG_HEAD, LONG_HEAD_HEIGHT, LONG_ROW, LongTable } from "../long-table";
import { ManagersButton } from "../managers-button";
import { useVisibleRows } from "../use-visible-rows";
import { asksCategory, canGoIn, chooseCategory, COLUMNS, FILE, go, goesIn, mayPutToUse, putToUse, tick, useImport } from "./session";
import { holdWords } from "./words";

type View = "look" | "changed" | "new" | "same" | "rejected";

const VIEW_LABEL: Record<View, string> = {
  look: "Look at these first",
  changed: "Changed",
  new: "New",
  same: "Unchanged",
  rejected: "Left out",
};

const IN_VIEW: Record<View, (row: PriceRow) => boolean> = {
  look: (row) => asksCategory(row) || (canGoIn(row) && row.notes.length > 0),
  changed: (row) => row.kind === "changed",
  new: (row) => row.kind === "new",
  same: (row) => row.kind === "same",
  rejected: (row) => row.kind === "rejected",
};

const NOTHING: Record<View, string> = {
  look: "Nothing in this file looks out of place",
  changed: "No item changes",
  new: "No new items in this file",
  same: "Every row changes something",
  rejected: "Every row could be read",
};

const OTHER: Record<Exclude<PriceChange, "cost">, string> = { list: "list price", lead: "lead time", stock: "stock" };

/** What changes besides the cost: "Also list price and lead time". */
function otherChanges({ changes }: PriceRow): string | null {
  const said = changes.flatMap((change) => (change === "cost" ? [] : [OTHER[change]]));
  if (said.length === 0) return null;
  const list = said.length === 1 ? said[0] : `${said.slice(0, -1).join(", ")} and ${said.at(-1)}`;
  return changes.includes("cost") ? `Also ${list}` : `Only ${list}`;
}

const signed = (move: number) => `${move > 0 ? "+" : ""}${percent(move)}`;

/** What waits for a person stands above everything, and then the biggest change. */
const stays = (row: PriceRow) => Number(row.hold || asksCategory(row));
const bySurprise = (a: PriceRow, b: PriceRow) =>
  stays(b) - stays(a) || Math.abs(b.move ?? 0) - Math.abs(a.move ?? 0) || a.row - b.row;

function downloadLeftOut(rows: PriceRow[], { header, rows: written }: PriceTable, name: string) {
  const cells = new Map(written.map((row) => [row.row, row.cells]));
  const columns: Column<PriceRow>[] = [
    { header: "Row", value: ({ row }) => row },
    { header: "Why it was left out", value: ({ notes }) => notes.join(" ") },
    ...header.map((title, i) => ({ header: title, value: ({ row }: PriceRow) => cells.get(row)?.[i] ?? "" })),
  ];
  download(`left-out-of-${name.replace(/\.\w+$/, "").replace(/[^\w-]+/g, "-")}.csv`, UTF8_BOM + toCsv(rows, columns), "text/csv");
}

const ROW = clsx(
  LONG_ROW,
  "@max-[60rem]:grid-cols-[2rem_minmax(0,1fr)_auto]",
  "has-[input:focus-visible]:bg-desk",
);
const FIGURE = clsx(LONG_CELL, "text-right");

/** Which category prices a new item, asked where the file did not say. */
function CategoryQuestion({ row, tabbable }: { row: PriceRow; tabbable: boolean }) {
  const { category, after, part, notes } = row;
  const answered = category === "chosen" && after !== null;
  const guess = category === "guessed" ? `${CATEGORY_BY_ID[after!.category].label}?` : "Choose a category";
  // Beside the guess only what else there is to know: the question itself says where it stands.
  const other = notes.filter((note) => !/categor/i.test(note)).join(" ");
  return (
    <div className="flex items-center gap-3 @max-[60rem]:mt-1">
      <Select
        aria-label={`Category of ${part}`}
        value={answered ? after.category : ""}
        onChange={(event) => chooseCategory(row, event.target.value as CategoryId)}
        tabIndex={tabbable ? 0 : -1}
        className="w-52 shrink-0 text-small"
      >
        {answered ? null : (
          <option value="" disabled>
            {guess}
          </option>
        )}
        {CATEGORIES.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </Select>
      {other ? <span title={other} className="line-clamp-2 text-ink-2">{other}</span> : null}
    </div>
  );
}

function CheckRow({
  row,
  index,
  on,
  tabbable,
  asks,
  itemProps,
}: {
  row: PriceRow;
  index: number;
  on: boolean;
  tabbable: boolean;
  /** Ask here which category it belongs to. */
  asks: boolean;
  itemProps: ReturnType<typeof useListKeys>["itemProps"];
}) {
  const { part, before, after, move, notes, said } = row;
  const item = after ?? before;
  const id = String(row.row);
  const note = notes.join(" ") || otherChanges(row);
  const odd = row.kind === "rejected" || Math.abs(move ?? 0) >= BIG_MOVE;
  return (
    <tr role="row" aria-rowindex={index + 2} className={clsx(ROW, canGoIn(row) && !on && "text-ink-3")}>
      <td role="cell" className={clsx(LONG_CELL, "pl-2! @max-[60rem]:row-start-1")}>
        {canGoIn(row) ? (
          <Checkbox
            hideLabel
            label={`Row ${count(row.row)}, ${part}`}
            checked={on}
            onChange={() => tick([row], !on)}
            tabIndex={tabbable ? 0 : -1}
            className="align-middle"
            {...itemProps(id)}
          />
        ) : null}
      </td>
      <td role="cell" className={clsx(LONG_CELL, "@max-[60rem]:contents")}>
        <span title={item ? `${item.mpn} ${item.brand}` : undefined} className="block truncate">
          <span className="font-semibold">{item?.mpn ?? (part || "No part number")}</span>{" "}
          <span className="text-ink-2">{item?.brand}</span>
        </span>
        <span
          title={item?.description ?? said}
          className="block truncate text-micro text-ink-2 @max-[60rem]:col-span-2 @max-[60rem]:col-start-2 @max-[60rem]:row-start-2"
        >
          {item?.description ?? said}
        </span>
      </td>
      <td role="cell" className={clsx(FIGURE, "text-ink-2 @max-[60rem]:hidden")}>
        {before ? unitMoney(before.cost) : null}
      </td>
      <td role="cell" className={clsx(FIGURE, "@max-[60rem]:col-start-3 @max-[60rem]:row-start-1")}>
        {after && after.cost !== before?.cost ? (
          <span className="font-medium">{unitMoney(after.cost)}</span>
        ) : before ? (
          // The column with today's cost has no room here.
          <span className="hidden text-ink-2 @max-[60rem]:inline">{unitMoney(before.cost)}</span>
        ) : null}
        {move === null ? null : (
          <span className="ml-1.5 hidden text-small text-ink-2 @max-[60rem]:inline">{signed(move)}</span>
        )}
      </td>
      <td role="cell" className={clsx(FIGURE, "@max-[60rem]:hidden")}>
        {move === null ? null : signed(move)}
      </td>
      <td
        role="cell"
        className={clsx(LONG_CELL, "text-small @max-[60rem]:col-span-2 @max-[60rem]:col-start-2 @max-[60rem]:row-start-3", !note && "@max-[60rem]:hidden")}
      >
        {asks ? (
          <CategoryQuestion row={row} tabbable={tabbable} />
        ) : (
          <span className={clsx("line-clamp-2 text-pretty", odd ? "text-check" : "text-ink-2")} title={note ?? undefined}>
            {note}
          </span>
        )}
      </td>
      <td role="cell" className={clsx(FIGURE, "pr-3! text-small text-ink-3 @max-[60rem]:hidden")}>
        {count(row.row)}
      </td>
    </tr>
  );
}

function Rows({ rows, view }: { rows: PriceRow[]; view: View }) {
  const flipped = useImport((s) => s.flipped);
  const visible = useVisibleRows(rows.length, LONG_HEAD_HEIGHT);
  const ids = useMemo(() => rows.map(({ row }) => String(row)), [rows]);
  const list = useListKeys({ ids, noun: "rows", selectable: false, reveal: visible.reveal });
  if (rows.length === 0) return <EmptyState title={NOTHING[view]} className="px-0!" />;

  const tickable = rows.filter(canGoIn);
  const on = tickable.filter((row) => goesIn(row, flipped)).length;
  const drawn = rows.slice(visible.from, visible.to);
  // Tab goes into the list once, to the place the keyboard was at.
  const way = drawn.some(({ row }) => String(row) === list.at) ? list.at : String(drawn.find(canGoIn)?.row);
  const noted = view === "look" || view === "rejected";
  return (
    <LongTable
      label={VIEW_LABEL[view]}
      rows={rows.length}
      columns={7}
      visible={visible}
      className={clsx("[--row:3.25rem]", noted ? "@max-[60rem]:[--row:6.25rem]" : "@max-[60rem]:[--row:4.75rem]")}
      folded={["Goes in", "Item", "New cost", "Note"]}
      heads={
        <>
          <th role="columnheader" scope="col" className={clsx(LONG_HEAD, "h-9 w-12 border-b border-line pl-2 text-left")}>
            {tickable.length > 0 ? (
              <Checkbox
                hideLabel
                label="All of these go in"
                checked={on === tickable.length}
                indeterminate={on > 0 && on < tickable.length}
                onChange={() => tick(tickable, on < tickable.length)}
                className="align-middle"
              />
            ) : (
              <span className="sr-only">Goes in</span>
            )}
          </th>
          <Th role="columnheader" className={LONG_HEAD}>Item</Th>
          <Th role="columnheader" align="right" className={clsx(LONG_HEAD, "w-28")}>Cost now</Th>
          <Th role="columnheader" align="right" className={clsx(LONG_HEAD, "w-28")}>New cost</Th>
          <Th role="columnheader" align="right" className={clsx(LONG_HEAD, "w-24")}>Change</Th>
          <Th role="columnheader" className={clsx(LONG_HEAD, "w-[34%]")}>{view === "rejected" ? "Why" : "Note"}</Th>
          <Th role="columnheader" align="right" className={clsx(LONG_HEAD, "w-16 pr-3!")}>Row</Th>
        </>
      }
    >
      {drawn.map((row, i) => (
        <CheckRow
          key={row.row}
          row={row}
          index={visible.from + i}
          on={goesIn(row, flipped)}
          tabbable={String(row.row) === way}
          asks={view === "look" && asksCategory(row)}
          itemProps={list.itemProps}
        />
      ))}
    </LongTable>
  );
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** "62 costs change, up 5.9% on average." */
function costWords(going: PriceRow[]): string {
  const moves = going.flatMap(({ move }) => (move === null ? [] : [move]));
  if (moves.length === 0) {
    const added = going.filter(({ kind }) => kind === "new").length;
    if (added > 0) return `${plural(added, "new item")}, and no cost we have changes.`;
    return going.length > 0 ? "No cost changes. List prices, lead times or stock do." : "Nothing changes.";
  }
  const mean = average(moves);
  const way = Math.abs(mean) < 0.0005 ? "level" : `${mean > 0 ? "up" : "down"} ${percent(Math.abs(mean))}`;
  return `${plural(moves.length, "cost")} ${moves.length === 1 ? "changes" : "change"}, ${way} on average.`;
}

/** For a file in which no row can change anything: what became of its rows. */
function sameWords(same: number, leftOut: number): string {
  const said = [
    same > 0 ? `The catalog already has ${same === 1 ? "the one item" : `these ${count(same)} items`} the way the file gives ${same === 1 ? "it" : "them"}.` : null,
    leftOut > 0 ? `${plural(leftOut, "row")} could not be used, for the reason beside ${leftOut === 1 ? "it" : "each"}.` : null,
  ];
  return said.filter(Boolean).join(" ");
}

/** The vendor's new costs often hold from a later day, and here they count at once. */
function NotYet({ file: { table } }: { file: { table: PriceTable } }) {
  const now = useNow();
  const columns = useImport((s) => s.columns);
  const holds = useMemo(() => costsHoldFrom(table, columns), [table, columns]);
  if (!holds || !now || holds.last <= isoDay(now)) return null;
  return (
    <Notice tone="check" className="mt-5 max-w-[48rem]" title={`The file says its costs hold ${holdWords(holds)}`}>
      Here they count as soon as you put them to use. To wait, bring the file back on {longDate(holds.last)}.
    </Notice>
  );
}

/** Every row and what it would do, the odd ones first. */
export function CheckStep({ file, rows }: { file: { name: string; table: PriceTable }; rows: PriceRow[] }) {
  const flipped = useImport((s) => s.flipped);
  const me = useMe();
  const views = useMemo(() => {
    const split = (view: View) => rows.filter(IN_VIEW[view]);
    return {
      look: split("look").sort(bySurprise),
      changed: split("changed").sort(bySurprise),
      new: split("new"),
      same: split("same"),
      rejected: split("rejected"),
    };
  }, [rows]);
  const [chosen, setView] = useState<View | null>(null);
  const view = chosen ?? (Object.keys(VIEW_LABEL) as View[]).find((each) => views[each].length > 0) ?? "rejected";
  const usable = views.changed.length + views.new.length > 0 || views.look.some(asksCategory);

  const going = useMemo(() => rows.filter((row) => goesIn(row, flipped)), [rows, flipped]);
  const added = going.filter(({ kind }) => kind === "new").length;
  const changed = going.length - added;
  const heldBack = views.look.filter((row) => row.hold && !goesIn(row, flipped)).length;
  const unplaced = views.look.filter(({ category }) => category === "guessed" || category === "unknown").length;
  const allowed = mayPutToUse(going, me);
  const label = !usable
    ? "Another file"
    : changed > 0 && added > 0
      ? `Update ${count(changed)} and add ${count(added)}`
      : added > 0
        ? `Add ${plural(added, "item")}`
        : changed > 0
          ? `Update ${plural(changed, "item")}`
          : "Update";
  const problem = going.length === 0 ? "No row is ticked" : allowed ? undefined : "Only a manager can change costs";
  const next = useMemo(() => (usable ? () => putToUse(rows) : () => go(FILE)), [usable, rows]);

  useCommands(
    useMemo(
      (): Command[] => [
        {
          id: "import.next-step",
          label,
          group: "Price file",
          keys: "mod+enter",
          disabled: usable ? problem : undefined,
          run: next,
        },
      ],
      [label, usable, problem, next],
    ),
  );

  return (
    <Step
      status={
        <p className="text-pretty max-sm:text-small">
          {!usable
            ? "The catalog stays as it is."
            : going.length === 0
              ? "Nothing goes in yet."
              : allowed
                ? "The new costs stay in this browser. You can undo the import afterwards."
                : "Only a manager can change costs, because the margin floors move with them."}
        </p>
      }
      actions={
        <>
          <Button variant="quiet" onClick={() => go(COLUMNS)} className="max-sm:hidden">
            Back
          </Button>
          {usable ? (
            <ManagersButton allowed={allowed} disabled={going.length === 0} onClick={next}>
              {label}
            </ManagersButton>
          ) : (
            <Button variant="primary" onClick={next}>
              {label}
              <KeyHint keys="mod+enter" onInk />
            </Button>
          )}
        </>
      }
    >
      <StepBody wide>
        <Landing>{usable ? "See what changes" : "This file changes nothing"}</Landing>
        <p role="status" className="mt-1.5 max-w-[72ch] text-pretty text-ink-2">
          {usable ? costWords(going) : sameWords(views.same.length, views.rejected.length)}{" "}
          {heldBack > 0
            ? `${heldBack === 1 ? "One is" : `${count(heldBack)} are`} so far off that ${heldBack === 1 ? "it is" : "they are"} not ticked. `
            : null}
          {unplaced > 0
            ? `${plural(unplaced, "new item")} ${unplaced === 1 ? "waits" : "wait"} for you to say the category, which sets the floor.`
            : null}
        </p>
        {going.some(({ changes }) => changes.includes("cost")) ? <NotYet file={file} /> : null}
        <Tabs
          label="Rows"
          className="mt-6"
          value={view}
          onChange={setView}
          tabs={(Object.keys(VIEW_LABEL) as View[]).map((value) => ({
            value,
            label: VIEW_LABEL[value],
            count: views[value].length,
          }))}
        >
          {(shown) => (
            <div className="-mt-3">
              <Rows key={shown} rows={views[shown]} view={shown} />
              {shown === "rejected" && views.rejected.length > 0 ? (
                <Button
                  size="sm"
                  icon={<FileDown className="size-3.5" />}
                  className="mt-4"
                  onClick={() => downloadLeftOut(views.rejected, file.table, file.name)}
                >
                  Download these rows to fix them
                </Button>
              ) : null}
            </div>
          )}
        </Tabs>
      </StepBody>
    </Step>
  );
}
