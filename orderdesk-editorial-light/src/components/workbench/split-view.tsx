"use client";

import clsx from "clsx";
import { useEffect, useRef, type CSSProperties } from "react";
import { ApproveBar } from "@/components/order/approve-bar";
import { Filed } from "@/components/order/filed";
import { OrderPane } from "@/components/order/order-pane";
import { Segmented, Skeleton } from "@/components/ui";
import { STAGES, useDesk, type OpenOrder } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import { clearBench, useBench, type Bench } from "./bench";
import { BenchCommands } from "./bench-commands";
import { Divider } from "./divider";
import { useReveal } from "./reveal";
import type { SheetDoc } from "./sheet";
import { RequestSteps, SourcePane } from "./source-pane";
import { useSplit } from "./split";
import { Thread } from "./thread";

const SIDES: { value: Bench["side"]; label: string }[] = [
  { value: "document", label: "Document" },
  { value: "order", label: "Order" },
];

/** Both sides do not fit a small window, so it shows one at a time. */
function SideSwitch({ docId }: { docId: string | null }) {
  const side = useBench((s) => s.side);
  return (
    <div className="flex items-center gap-3 border-b border-line bg-desk px-2 py-1.5 [grid-area:switch] lg:hidden print:hidden">
      <RequestSteps docId={docId} />
      <Segmented
        label="Show"
        options={SIDES}
        value={side}
        onChange={(to) => useBench.setState({ side: to })}
        className="ml-auto"
      />
    </div>
  );
}

/** The room an order takes, until the browser has worked it out. */
const OrderSkeleton = () => (
  <div aria-hidden="true" className="px-6 pt-5">
    <Skeleton className="h-5 w-64" />
    <Skeleton className="mt-3 h-3 w-80" />
    <Skeleton className="mt-7 h-3 w-full" />
  </div>
);

/** The contractor's document on the left, the order we made of it on the right, and the thread between them. */
export function Split({ sheet, open }: { sheet: SheetDoc; open: OpenOrder | null }) {
  const frame = useRef<HTMLDivElement>(null);
  const stage = useDesk((s) => s.stage);
  const side = useBench((s) => s.side);
  const split = useSplit();
  const revealing = stage < STAGES.length;
  useReveal(open);
  useEffect(() => clearBench, []);

  return (
    <div
      ref={frame}
      style={{ "--split": `${split}%` } as CSSProperties}
      className={clsx(
        "relative grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] [grid-template-areas:'switch'_'pane'_'bar']",
        // Only the two sides scroll. Clipped and not hidden, because what is hidden can still be scrolled to by a focus.
        "overflow-clip print:overflow-visible",
        "print:block print:h-auto lg:grid-cols-[minmax(20rem,var(--split))_minmax(27.5rem,1fr)] lg:grid-rows-[minmax(0,1fr)_auto] lg:[grid-template-areas:'source_order'_'source_bar']",
      )}
    >
      {open ? <BenchCommands open={open} stage={stage} /> : null}
      {/* The heading of the page is on the sheet, which a small window hides while it shows the order. */}
      {side === "order" ? <h1 className="sr-only lg:hidden">{sheet.title}</h1> : null}
      <SideSwitch docId={open?.doc.id ?? null} />
      <section
        aria-label="Document"
        data-tour={TOUR.source}
        className={clsx(
          "@container/source flex min-h-0 min-w-0 flex-col bg-desk [grid-area:pane] lg:[grid-area:source]",
          side === "order" && "max-lg:not-print:hidden",
        )}
      >
        <SourcePane sheet={sheet} open={open} stage={stage} />
      </section>
      <Divider />
      <section
        aria-label="Order"
        data-pane="order"
        className={clsx(
          // Placed, so that words for screen readers scroll with the lines they stand in.
          "relative min-h-0 min-w-0 overflow-y-auto bg-paper [grid-area:pane] lg:[grid-area:order]",
          // Clear of the headings above and the soft edge below, which both lie over the lines.
          "scroll-pt-9 scroll-pb-7",
          side === "document" && "max-lg:not-print:hidden",
        )}
      >
        {open ? <OrderPane open={open} stage={stage} /> : <OrderSkeleton />}
        <div aria-hidden="true" className="soft-edge" />
      </section>
      {/* A filed order has a taller one, so nothing holds its place until that is known. */}
      {open ? (
        <div className="page-foot min-w-0 [grid-area:bar]">
          {open.work.approved ? <Filed open={open} /> : <ApproveBar open={revealing ? null : open} />}
        </div>
      ) : null}
      {open ? <Thread frame={frame} /> : null}
    </div>
  );
}
