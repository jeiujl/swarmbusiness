"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useBench } from "@/components/workbench/bench";
import { STAGES, type OpenOrder } from "@/lib/store";
import { AlsoSaid } from "./also-said";
import { AskDialog } from "./ask-dialog";
import { LineList } from "./line-list";
import { linesOf } from "./line-view";
import { NoLines } from "./no-lines";
import { OrderHeader } from "./order-header";
import { RepeatDialog } from "./past-orders";
import { ReplyDialog } from "./reply-dialog";
import { SourceDialog } from "./source-dialog";
import { StageStrip } from "./stage-strip";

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
  const adding = useBench((s) => s.adding !== null);
  const dialog = useBench((s) => s.dialog);
  const about = lines.find(({ line }) => line.id === dialog?.lineId);

  return (
    <div ref={pane} className="@container/order">
      <OrderHeader open={open} revealing={revealing} locked={locked} />
      <StageStrip result={open.result} stage={stage} />
      {lines.length > 0 || adding ? (
        <LineList open={open} lines={lines} stage={stage} revealing={revealing} locked={locked} />
      ) : revealing ? null : (
        <NoLines open={open} />
      )}
      {revealing ? null : <AlsoSaid open={open} />}
      {about && dialog?.kind === "ask" ? (
        <AskDialog view={about} order={open} price={dialog.price} />
      ) : null}
      {about && dialog?.kind === "source" ? <SourceDialog view={about} order={open} /> : null}
      {about && dialog?.kind === "repeat" ? (
        <RepeatDialog view={about} order={open} quoteId={dialog.quoteId} />
      ) : null}
      {dialog?.kind === "reply" ? <ReplyDialog open={open} lines={lines} asked={dialog.asked} answer={dialog.answer} /> : null}
    </div>
  );
}
