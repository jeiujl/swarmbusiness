"use client";

import clsx from "clsx";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useBench } from "@/components/workbench/bench";
import { plural } from "@/lib/format";
import { STAGES, type OpenOrder } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import { AskDialog } from "./ask-dialog";
import { GUTTER } from "./issue-frame";
import { LineRow } from "./line-row";
import { linesOf } from "./line-view";
import { NoLines } from "./no-lines";
import { OrderHeader } from "./order-header";
import { SourceDialog } from "./source-dialog";
import { readIn, StageStrip } from "./stage-strip";

/** Lets things move into place when they appear from now on, but not what is there when the page loads. */
function useLiveAfterLoad(revealing: boolean) {
  const pane = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const goLive = () => (pane.current!.dataset.live = "");
    if (revealing) return void goLive();
    // Two frames: one to draw what is there, one to be sure it was drawn.
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(goLive)));
    return () => cancelAnimationFrame(frame);
    // Only how the pane started counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return pane;
}

/** The order we made of the document. Key it by document, so each one starts fresh. */
export function OrderPane({ open, stage }: { open: OpenOrder; stage: number }) {
  const revealing = stage < STAGES.length;
  const locked = open.work.approved;
  const pane = useLiveAfterLoad(revealing);
  const lines = useMemo(() => linesOf(open), [open]);
  const dialog = useBench((s) => s.dialog);
  const about = lines.find(({ line }) => line.id === dialog?.lineId);

  return (
    <div ref={pane} className="@container/order">
      <OrderHeader open={open} revealing={revealing} locked={locked} />
      <StageStrip result={open.result} stage={stage} />
      {lines.length === 0 && !revealing ? <NoLines open={open} /> : null}
      {lines.length > 0 ? (
        <>
          <div
            aria-hidden="true"
            data-lines-head=""
            className={clsx("line-head sticky top-0 z-1 border-b border-line bg-paper py-1.5 text-small text-ink-3", GUTTER)}
          >
            <span className="[grid-area:words]">
              {plural(lines.length, "line")}
              {revealing ? null : `, ${readIn(open.result.ms)}`}
            </span>
            <span className="text-right [grid-area:qty]">Qty</span>
            <span className="[grid-area:stock]">Stock</span>
            <span className="text-right [grid-area:price]">Price</span>
            <span className="text-right [grid-area:amount]">Total</span>
          </div>
          <ol data-tour={TOUR.lines} aria-label="Order lines">
            {lines.map((view) => (
              <LineRow key={view.line.id} view={view} stage={stage} locked={locked} />
            ))}
          </ol>
        </>
      ) : null}
      {about && dialog?.kind === "ask" ? (
        <AskDialog view={about} order={open} price={dialog.price} />
      ) : null}
      {about && dialog?.kind === "source" ? <SourceDialog view={about} order={open} /> : null}
    </div>
  );
}
