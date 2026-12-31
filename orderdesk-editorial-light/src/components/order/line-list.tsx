"use client";

import clsx from "clsx";
import { Fragment } from "react";
import { useBench } from "@/components/workbench/bench";
import { isAdded } from "@/lib/added-lines";
import { lastingKey } from "@/lib/decisions";
import { plural } from "@/lib/format";
import type { OpenOrder } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import { figureColumns } from "./figure-columns";
import { GUTTER } from "./issue-frame";
import { LineRow } from "./line-row";
import type { LineView } from "./line-view";
import { AddLine, NewLineRow } from "./new-line-row";
import { readIn } from "./stage-strip";

/** "8 lines, read in 4 ms", or "9 lines, 8 read in 4 ms" when someone added one. */
function countLabel(lines: LineView[], ms: number): string {
  const all = plural(lines.length, "line");
  const read = lines.filter(({ read }) => !isAdded(read)).length;
  if (read === 0) return all;
  return `${all}, ${read < lines.length ? `${read} ` : ""}${readIn(ms)}`;
}

function Headings({ count }: { count: string }) {
  return (
    <div
      aria-hidden="true"
      data-lines-head=""
      className={clsx("line-head sticky top-0 z-1 border-b border-line bg-paper py-1.5 text-small text-ink-3", GUTTER)}
    >
      {/* The gutter has no heading, which leaves the room for this. */}
      <span className="col-start-1 row-start-1 [grid-column-end:words-end]">{count}</span>
      <span className="text-right [grid-area:qty]">Qty</span>
      <span className="[grid-area:stock]">Stock</span>
      <span className="text-right [grid-area:price]">Price</span>
      <span className="text-right [grid-area:amount]">Total</span>
    </div>
  );
}

/** Every line of the order, and the way to put on one that is missing. */
export function LineList({
  open,
  lines,
  stage,
  revealing,
  locked,
}: {
  open: OpenOrder;
  lines: LineView[];
  stage: number;
  revealing: boolean;
  locked: boolean;
}) {
  const adding = useBench((s) => (locked ? null : s.adding));
  const start = adding?.picked?.span.start ?? Infinity;
  // It opens where it will end up: beside the lines its words stand between, or at the end.
  const at = adding ? lines.filter(({ read }) => read.source.start <= start).length : -1;
  const newLine = adding ? (
    <NewLineRow key={`new-${start}`} open={open} picked={adding.picked} />
  ) : null;

  return (
    <div style={figureColumns(open.order.lines)}>
      {lines.length > 0 ? (
        <Headings count={revealing ? plural(lines.length, "line") : countLabel(lines, open.result.ms)} />
      ) : null}
      <ol data-tour={TOUR.lines} aria-label="Order lines" className="line-list">
        {lines.map((view, i) => (
          // By its words, so what is being typed on one never turns up on another when they are counted anew.
          <Fragment key={lastingKey(view.read)}>
            {i === at ? newLine : null}
            <LineRow view={view} stage={stage} locked={locked} />
          </Fragment>
        ))}
        {at === lines.length ? newLine : null}
      </ol>
      {revealing || locked || adding ? null : <AddLine />}
    </div>
  );
}
