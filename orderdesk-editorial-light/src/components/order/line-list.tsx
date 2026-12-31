"use client";

import clsx from "clsx";
import { Fragment } from "react";
import { Quoted } from "@/components/ui";
import { useBench } from "@/components/workbench/bench";
import { isAdded } from "@/lib/added-lines";
import { lastingKey } from "@/lib/decisions";
import { plural } from "@/lib/format";
import { headingsOver } from "@/lib/headings";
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

/** "Release 2, about 2 weeks out", as they wrote it over the lines below, or ours over the lines after those. */
function GroupHeading({ words, isTheirs }: { words: string; isTheirs: boolean }) {
  return (
    <li className={clsx("line-grid grid-rows-none border-b border-line bg-desk py-1.5", GUTTER)}>
      <h3 className="col-start-2 col-end-[-1] text-small text-pretty text-ink-2">{isTheirs ? <Quoted>{words}</Quoted> : words}</h3>
    </li>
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
  const headings = headingsOver(lines.map(({ read }) => read));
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
            {headings[i] ? <GroupHeading words={headings[i]} isTheirs={headings[i] === view.read.under} /> : null}
            <LineRow view={view} stage={stage} locked={locked} />
          </Fragment>
        ))}
        {at === lines.length ? newLine : null}
      </ol>
      {revealing || locked || adding ? null : <AddLine />}
    </div>
  );
}
