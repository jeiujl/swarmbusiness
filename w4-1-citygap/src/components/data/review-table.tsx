import { cn } from "@/components/ui";
import type { ImportReview } from "@/lib/data/import";
import { groupDefaults, rowsInShort } from "@/lib/data/import/summary";
import { isNumeric, SCHEMAS } from "@/lib/data/schema";
import * as format from "@/lib/format";
import { ProblemList } from "./problem-list";

type ReviewedTable = ImportReview["tables"][number];

/** One recognized table: what is wrong with it, what was filled in, and its first rows. */
export function ReviewTable({
  review,
  severalFiles,
}: {
  review: ReviewedTable;
  severalFiles: boolean;
}) {
  const { table, problems, defaults, ignored } = review;
  const { label } = SCHEMAS[table];
  return (
    <section aria-label={label}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-ink pb-1.5">
        <h3 className="text-title">{label}</h3>
        <p className="text-ink-2">{rowsInShort([review])}</p>
      </div>

      {problems.length > 0 ? (
        <ProblemList problems={problems} severalFiles={severalFiles} />
      ) : null}

      <FirstRows review={review} />

      {ignored.length > 0 ? (
        <p className="mt-4 max-w-160 wrap-anywhere">
          <span className="font-medium">Not used:</span>{" "}
          <span className="text-ink-2">
            {format.list(ignored.map((header) => `“${header}”`))}. CityGap has no column for{" "}
            {ignored.length === 1 ? "it" : "them"}.
          </span>
        </p>
      ) : null}

      {defaults.length > 0 ? <FilledIn defaults={defaults} usable={review.usable} /> : null}
    </section>
  );
}

/** The top of the table as it stands in the file, under the names CityGap reads it by. */
function FirstRows({ review: { table, columns, preview } }: { review: ReviewedTable }) {
  const numbers = new Set(SCHEMAS[table].columns.filter(isNumeric).map(({ key }) => key));
  const cells = columns.map((column) => ({
    ...column,
    renamed: column.header.trim().toLowerCase() !== column.key,
    numeric: numbers.has(column.key),
  }));
  const renamed = cells.some((cell) => cell.renamed);
  return (
    <div className="mt-4">
      <h4 className="font-medium">
        {preview.length === 1 ? "The first row" : `The first ${format.integer(preview.length)} rows`}
      </h4>
      <p className="text-ink-2">
        {format.plural(columns.length, "column was", "columns were")} recognized.
        {renamed ? " Where your name differs, the name CityGap uses stands below it." : ""}
      </p>
      <div
        role="region"
        aria-label={`First rows of ${SCHEMAS[table].label.toLowerCase()}`}
        tabIndex={0}
        className="scroll-quiet relative mt-2 overflow-x-auto pb-1.5"
      >
        <table className="min-w-full text-caption">
          <thead>
            <tr className="border-b border-rule-strong align-top">
              <th scope="col" className="py-1.5 pr-4 text-left font-medium text-ink-3">
                Row
              </th>
              {cells.map(({ key, header, renamed: differs, numeric }) => (
                <th
                  key={key}
                  scope="col"
                  className={cn("max-w-56 py-1.5 pr-5 font-medium", numeric ? "text-right" : "text-left")}
                >
                  <span className="block truncate" title={header}>
                    {header}
                  </span>
                  {differs ? <span className="block font-normal text-ink-3">{key}</span> : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {preview.map(({ row, values }) => (
              <tr key={row} className="border-b border-rule-soft">
                <th scope="row" className="figure py-1.5 pr-4 text-left font-normal text-ink-3">
                  {format.integer(row)}
                </th>
                {cells.map(({ key, numeric }, i) => (
                  <td
                    key={key}
                    title={values[i]}
                    className={cn("max-w-56 truncate py-1.5 pr-5", numeric && "figure text-right")}
                  >
                    {values[i]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** What stands in for missing cells, with the number of rows that needed it. */
function FilledIn({
  defaults,
  usable,
}: {
  defaults: ReviewedTable["defaults"];
  usable: number;
}) {
  return (
    <div className="mt-5">
      <h4 className="font-medium">Filled in where your file says nothing</h4>
      <dl className="mt-1.5">
        {groupDefaults(defaults).map(({ columns, text, count }) => (
          <div
            key={columns.join()}
            className="grid gap-x-8 border-b border-rule-soft py-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_7rem]"
          >
            <dt className="wrap-anywhere">{format.list(columns)}</dt>
            <dd className="text-ink-2">{text}</dd>
            <dd className="text-ink-2 sm:text-right">
              {count === usable ? "in every row" : `in ${format.plural(count, "row")}`}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
