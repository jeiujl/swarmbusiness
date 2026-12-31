"use client";

import clsx from "clsx";
import { useId, useMemo } from "react";
import { Landing, Step, StepBody } from "@/components/shell/task";
import { Button, Field, KeyHint, Select, TextInput } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { allOf, count, plural } from "@/lib/format";
import { canCheck, PRICE_FIELDS, type ColumnMap, type PriceFieldInfo, type PriceRow, type PriceTable } from "@/lib/price-file";
import { useBook } from "@/lib/store";
import { CHECK, FILE, go, setBrand, setColumn } from "./session";

const DELIMITER: Record<string, string> = { ",": "commas", ";": "semicolons", "\t": "tabs", "|": "bars" };

/** The first few different values in a column. */
function sampleOf(table: PriceTable, column: number): string[] {
  const seen = new Set<string>();
  for (const { cells } of table.rows) {
    const value = cells[column]?.trim();
    if (value) seen.add(value);
    if (seen.size === 3) break;
  }
  return [...seen];
}

function FieldRow({ field, table, columns }: { field: PriceFieldInfo; table: PriceTable; columns: ColumnMap }) {
  const id = useId();
  const column = columns[field.id];
  const found = column !== undefined;
  const sample = found ? sampleOf(table, column).join(", ") || "Empty" : undefined;
  return (
    <li className="grid items-center gap-x-6 gap-y-2 border-b border-line py-3 @min-[48rem]:grid-cols-[minmax(0,22rem)_14rem_minmax(0,1fr)]">
      <div>
        <label htmlFor={id} className="font-medium">
          {field.label}
        </label>
        {field.need === "always" ? <span className="text-ink-2">, needed</span> : null}
        {field.need === "new" ? <span className="text-ink-3">, needed for new items</span> : null}
        <p id={`${id}-note`} className="text-small text-pretty text-ink-2">
          {field.note}
        </p>
      </div>
      <Select
        id={id}
        aria-describedby={`${id}-note`}
        value={column ?? ""}
        onChange={(event) => setColumn(field.id, event.target.value === "" ? null : Number(event.target.value))}
        className={clsx(!found && "[&_select]:text-ink-3")}
      >
        <option value="">Not in the file</option>
        {table.header.map((name, i) => (
          <option key={i} value={i}>
            {name}
          </option>
        ))}
      </Select>
      <p title={sample} className={clsx("truncate text-ink-2", !found && "@max-[48rem]:hidden")}>
        {sample}
      </p>
    </li>
  );
}

/** The file as it came, with what each column is taken for. */
function FirstRows({ table, columns }: { table: PriceTable; columns: ColumnMap }) {
  const taken = new Map(PRICE_FIELDS.flatMap(({ id, label }) => (columns[id] === undefined ? [] : [[columns[id], label] as const])));
  return (
    <section className="mt-12">
      <h3 className="font-semibold">The first rows of the file</h3>
      <div className="mt-2 overflow-x-auto border-y border-line" tabIndex={0} role="group" aria-label="The first rows of the file">
        <table className="w-full border-separate border-spacing-0 text-small whitespace-nowrap">
          <thead>
            <tr>
              {table.header.map((name, i) => (
                <th key={i} scope="col" className="h-12 max-w-72 border-b border-line pr-6 text-left align-middle font-normal">
                  <span className={clsx("block truncate", taken.has(i) ? "font-medium text-ink" : "text-ink-3")}>
                    {taken.get(i) ?? "Not used"}
                  </span>
                  <span title={name} className="block truncate text-ink-3">
                    {name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.slice(0, 5).map(({ row, cells }) => (
              <tr key={row}>
                {table.header.map((_, i) => (
                  <td
                    key={i}
                    title={cells[i]}
                    className={clsx("max-w-72 truncate py-1.5 pr-6", !taken.has(i) && "text-ink-3")}
                  >
                    {cells[i]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** What the columns come to: how much of the file we recognize. */
function recognized(rows: PriceRow[], columns: ColumnMap): string {
  if (columns.part === undefined) return "Choose the column with the part numbers.";
  if (!canCheck(columns)) return "Choose the cost, or another column to update.";
  const known = rows.filter(({ before }) => before !== null).length;
  if (known === 0) return "None of these part numbers is in the catalog. Is this the right column?";
  return `We carry ${known === rows.length ? (known === 1 ? "the one part number" : allOf(known, "part numbers")) : `${count(known)} of the ${plural(rows.length, "part number")}`} in it.`;
}

export function ColumnsStep({
  file: { name, table },
  columns,
  brand,
  rows,
}: {
  file: { name: string; table: PriceTable };
  columns: ColumnMap;
  brand: string;
  rows: PriceRow[];
}) {
  const book = useBook();
  const ready = canCheck(columns);
  const makers = useMemo(() => [...new Set(book.skus.map((sku) => sku.brand))].sort(), [book]);
  const label = `Check ${plural(rows.length, "row")}`;

  useCommands(
    useMemo(
      (): Command[] => [
        {
          id: "import.next-step",
          label,
          group: "Price file",
          keys: "mod+enter",
          whileTyping: true,
          disabled: ready ? undefined : "The part number and the cost have no column yet",
          run: () => go(CHECK),
        },
      ],
      [label, ready],
    ),
  );

  return (
    <Step
      status={<p role="status">{recognized(rows, columns)}</p>}
      actions={
        <>
          <Button variant="quiet" onClick={() => go(FILE)}>
            Another file
          </Button>
          <Button variant="primary" disabled={!ready} onClick={() => go(CHECK)}>
            {label}
            <KeyHint keys="mod+enter" onInk />
          </Button>
        </>
      }
    >
      <StepBody>
        <Landing>What is in each column</Landing>
        <p className="mt-1.5 max-w-[68ch] text-pretty text-ink-2">
          {plural(table.rows.length, "row")} in {name}
          {DELIMITER[table.delimiter] ? `, split by ${DELIMITER[table.delimiter]}` : ""}
          {table.skipped > 0 ? `, below ${plural(table.skipped, "title line")}` : ""}
          {table.hasHeader ? "" : ", with no headings"}. We matched the columns by{" "}
          {table.hasHeader ? "their names and by the part numbers in them" : "what is in them"}.
        </p>
        <ul aria-label="Columns" className="mt-7 border-t border-line">
          {PRICE_FIELDS.map((field) => (
            <FieldRow key={field.id} field={field} table={table} columns={columns} />
          ))}
        </ul>
        {columns.brand === undefined ? (
          <Field
            label="Who makes the new items"
            hint="The file does not name a maker, so items we do not carry yet get this one."
            className="mt-6 max-w-sm"
          >
            {(id, aria) => (
              <>
                <TextInput id={id} {...aria} list={`${id}-makers`} value={brand} onChange={(event) => setBrand(event.target.value)} />
                <datalist id={`${id}-makers`}>
                  {makers.map((maker) => (
                    <option key={maker} value={maker} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
        ) : null}
        <FirstRows table={table} columns={columns} />
      </StepBody>
    </Step>
  );
}
