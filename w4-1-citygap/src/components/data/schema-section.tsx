"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { Button, buttonClass, Segmented } from "@/components/ui";
import { jsonExample } from "@/lib/data/export";
import { describeColumn, SCHEMAS, type ColumnNote } from "@/lib/data/schema";
import * as format from "@/lib/format";
import { TABLE_IDS, type TableId } from "@/lib/types";
import { downloadTemplate } from "./downloads";
import { DataSection } from "./section";

const HEAD = "pt-1 pb-1.5 pr-6 text-left align-bottom text-caption font-medium text-ink-2";

/** Every column of the four tables, from the same definitions the importer reads by. */
export function SchemaSection() {
  const [table, setTable] = useState<TableId>("businesses");
  const { row, plural, maxRows, columns } = SCHEMAS[table];
  const notes = columns.map(describeColumn);
  const required = notes.filter((column) => column.required);
  const optional = notes.filter((column) => !column.required);
  return (
    <DataSection
      title="What a table holds"
      note="Case, spaces and punctuation in column names do not matter, and common other names are understood."
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <Segmented
          label="Table"
          value={table}
          onChange={setTable}
          size="sm"
          options={TABLE_IDS.map((id) => ({
            value: id,
            label: id === "vacancies" ? "Storefronts" : SCHEMAS[id].label,
          }))}
          className="max-sm:w-full"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            aria-label={`Download the template for ${plural}`}
            onClick={() => downloadTemplate(table)}
          >
            <Download size={13} aria-hidden="true" />
            Template
          </Button>
          <a
            href={`/samples/${table}.csv`}
            download
            aria-label={`Download the sample with ${plural}`}
            className={buttonClass({ size: "sm" })}
          >
            <Download size={13} aria-hidden="true" />
            Sample
          </a>
        </div>
      </div>

      <p className="mt-4 max-w-170 text-lead">
        Each row is {row.charAt(0).toLowerCase() + row.slice(1)} It needs{" "}
        {format.list(required.map(({ name }) => name))}.
      </p>
      <p className="mt-1 text-ink-2">Up to {format.plural(maxRows, plural, plural)}.</p>

      {/* On phones a row folds, which would cost the table its meaning without the roles. */}
      <table role="table" className="mt-4 w-full max-md:block">
        <thead role="rowgroup" className="max-md:sr-only">
          <tr role="row" className="border-b border-ink">
            <th role="columnheader" scope="col" className={`${HEAD} w-52`}>
              Column
            </th>
            <th role="columnheader" scope="col" className={HEAD}>
              What it holds
            </th>
            <th role="columnheader" scope="col" className={`${HEAD} w-48`}>
              Example
            </th>
            <th role="columnheader" scope="col" className={`${HEAD} w-56`}>
              When it is missing
            </th>
          </tr>
        </thead>
        <ColumnGroup title="Required" columns={required} />
        <ColumnGroup title="Optional" columns={optional} />
      </table>
      <JsonShape table={table} />
    </DataSection>
  );
}

const CELL = "py-2.5 pr-6 align-top max-md:block max-md:p-0";

function ColumnGroup({ title, columns }: { title: string; columns: ColumnNote[] }) {
  return (
    <tbody role="rowgroup" className="max-md:block">
      <tr role="row" className="max-md:block max-md:border-b max-md:border-ink">
        <th
          role="rowheader"
          scope="rowgroup"
          colSpan={4}
          className="pt-5 pb-1.5 text-left font-serif text-lead font-semibold max-md:block"
        >
          {title}
        </th>
      </tr>
      {columns.map(({ name, numeric, unit, example, description, accepts, missing, aliases }) => (
        <tr key={name} role="row" className="border-t max-md:block max-md:border-t-0 max-md:border-b max-md:py-3">
          <th role="rowheader" scope="row" className={`${CELL} text-left font-medium wrap-anywhere`}>
            {name}
          </th>
          <td role="cell" className={CELL}>
            <p>{[description, accepts].filter(Boolean).join(" ")}</p>
            {aliases.length > 0 ? (
              <p className="mt-0.5 text-caption text-ink-3">Also read as {format.list(aliases)}.</p>
            ) : null}
          </td>
          <td role="cell" className={`${CELL} wrap-anywhere max-md:mt-1.5`}>
            <span className="text-ink-2 md:hidden">Example: </span>
            <span className={numeric ? "figure" : undefined}>{example}</span>{" "}
            <span className="block text-caption text-ink-3 max-md:inline">{unit}</span>
          </td>
          <td role="cell" className={`${CELL} text-ink-2`}>
            <span className="md:hidden">When it is missing: </span>
            {missing}
          </td>
        </tr>
      ))}
    </tbody>
  );
}

/** The bundle format, shown with the table that is open. */
function JsonShape({ table }: { table: TableId }) {
  return (
    <div className="mt-8 grid gap-x-10 gap-y-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <div>
        <h3 className="text-title">The same in JSON</h3>
        <p className="mt-0.5 text-ink-2">
          One file can hold any of the four tables, each as a list of records with these column
          names. The name of the city is optional.{" "}
          <a
            href="/samples/citygap-hamilton.json"
            download
            className="underline decoration-rule-strong underline-offset-3 hover:text-ink hover:decoration-ink"
          >
            Download Hamilton as an example
          </a>
        </p>
      </div>
      <pre className="scroll-quiet relative overflow-x-auto border-l border-rule-strong py-1 pl-5 font-sans">
        {jsonExample(table)}
      </pre>
    </div>
  );
}
