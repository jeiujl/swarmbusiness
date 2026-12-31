"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Segmented, Select } from "@/components/ui";
import { erpCells, erpFile, erpRows, type ErpLayout } from "@/lib/export/erp";
import { plural } from "@/lib/format";
import type { Quote } from "@/lib/types";

/** Rows enough to judge a layout by. */
const LINES = 4;

/** Goes around the preview and the columns: how much of the window the preview covers while it stays in view. */
export const BELOW_PREVIEW = "[@media(min-height:44rem)]:@min-[60rem]:[--preview:20rem]";

/** What the first rows of the file look like right now, as a spreadsheet and as the text an import reads. */
export function ErpPreview({
  layout,
  quotes,
  quote,
  active,
  onQuote,
}: {
  layout: ErpLayout;
  quotes: Quote[];
  quote: Quote | undefined;
  /** The column being worked on. */
  active: number | null;
  onQuote: (id: string) => void;
}) {
  const [as, setAs] = useState<"table" | "text">("table");
  const rows = quote ? erpRows([quote], layout) : [];
  const shown = rows.filter((row, i) => i < LINES || row.line === null);

  return (
    <section
      aria-labelledby="erp-preview"
      // On paper the columns below say the same, and all of them fit.
      // Stays in view while columns further down are changed, where there is room for both.
      className="z-2 min-w-0 print:hidden border-b border-line bg-paper pb-4 [@media(min-height:44rem)]:@min-[60rem]:sticky [@media(min-height:44rem)]:@min-[60rem]:top-0 [@media(min-height:44rem)]:@min-[60rem]:pt-4"
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id="erp-preview" className="text-lead font-semibold">
          First rows
        </h2>
        {quote ? (
          <Select
            aria-label="Quote to show"
            value={quote.id}
            onChange={(event) => onQuote(event.target.value)}
            className="w-72 max-w-full min-w-0"
          >
            {quotes.map(({ id, customer }) => (
              <option key={id} value={id}>
                {id}, {customer.name}
              </option>
            ))}
          </Select>
        ) : null}
        {quote ? (
          <Segmented
            label="Show the rows as"
            value={as}
            onChange={setAs}
            options={[
              { value: "table", label: "Table" },
              { value: "text", label: "Text" },
            ]}
            className="sm:ml-auto"
          />
        ) : null}
      </div>
      {!quote ? (
        <p className="rounded-panel border border-line px-4 py-6 text-ink-2">
          Approve an order and its lines show here. Until then, the columns below can still be set up.
        </p>
      ) : as === "table" ? (
        <RowsAsTable layout={layout} cells={erpCells(shown, layout)} active={active} />
      ) : (
        <pre className="overflow-x-auto rounded-panel border border-line px-4 py-3 font-typed text-small leading-5 [tab-size:12]">
          {erpFile([quote], layout)
            .text.split("\r\n")
            .slice(0, LINES + (layout.header ? 1 : 0))
            .join("\n") || " "}
        </pre>
      )}
      {rows.length > shown.length ? (
        <p className="mt-2 text-small text-ink-3">{plural(rows.length - shown.length, "more row")} in this quote.</p>
      ) : null}
    </section>
  );
}

function RowsAsTable({ layout, cells, active }: { layout: ErpLayout; cells: string[][]; active: number | null }) {
  const box = useRef<HTMLDivElement>(null);

  // Keeps the column someone is changing in view, without moving the page.
  useEffect(() => {
    const column = active === null ? null : box.current?.querySelector<HTMLElement>(`[data-column="${active}"]`);
    if (!column) return;
    const { scrollLeft, clientWidth } = box.current!;
    const [start, end] = [column.offsetLeft, column.offsetLeft + column.offsetWidth];
    if (start < scrollLeft || end > scrollLeft + clientWidth) {
      box.current!.scrollTo({ left: Math.max(0, start - clientWidth / 3) });
    }
  }, [active]);

  const lit = (i: number) => i === active && "bg-carbon-wash";
  return (
    // Focusable, so the arrow keys can scroll it.
    <div
      ref={box}
      tabIndex={0}
      role="region"
      aria-label="First rows of the file"
      className="relative overflow-x-auto rounded-panel border border-line"
    >
      <table className="border-separate border-spacing-0 text-small whitespace-nowrap">
        {layout.header ? (
          <thead>
            <tr>
              {layout.columns.map(({ header }, i) => (
                <th
                  key={i}
                  scope="col"
                  data-column={i}
                  className={clsx("h-9 border-r border-b border-line px-3 text-left font-medium last:border-r-0", lit(i) || "bg-desk")}
                >
                  {header.trim() || <span className="text-check">No name</span>}
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody className="[&>tr:last-child>td]:border-b-0">
          {cells.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td
                  key={j}
                  data-column={layout.header ? undefined : j}
                  title={cell}
                  className={clsx("h-8 max-w-56 truncate border-r border-b border-line px-3 last:border-r-0", lit(j))}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
