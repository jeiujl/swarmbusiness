"use client";

import { useEffect, useRef } from "react";
import { OrderLink } from "@/components/shell/order-link";
import { Sheet } from "@/components/workbench/sheet";
import { buttonClass } from "@/components/ui";
import { clockTime, receivedLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useDesk, type OpenOrder } from "@/lib/store";

/** "7:42 AM" today, "Yesterday, 2:20 PM" before that. */
function arrived(at: string, now: Date): string {
  const day = receivedLabel(at, now);
  return day === clockTime(at) ? day : `${day}, ${clockTime(at)}`;
}

/**
 * The contractor's own message with the line in question lit. Clicking another
 * line in it goes to that line's question.
 */
export function Message({
  open,
  lineId,
  onLine,
}: {
  open: OpenOrder;
  lineId: string | null;
  onLine: (docId: string, lineId: string) => void;
}) {
  const now = useNow();
  const { doc, result } = open;
  const setActiveLine = useDesk((s) => s.setActiveLine);

  // Not markOf: on a narrow window the message can be on the page twice, once in a drawer.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (lineId) box.current?.querySelector(`[data-line-mark="${lineId}"]`)?.scrollIntoView({ block: "center" });
  }, [doc.id, lineId]);

  return (
    <div
      ref={box}
      className="@container/source"
      onPointerLeave={() => setActiveLine(lineId)}
      onClick={(event) => {
        const mark = (event.target as Element).closest("[data-line-mark], [data-line-mark-more]");
        const id = mark?.getAttribute("data-line-mark") ?? mark?.getAttribute("data-line-mark-more");
        if (id) onLine(doc.id, id);
      }}
    >
      <div className="flex h-12 items-center justify-between gap-4 text-small text-ink-2">
        <p className="truncate">{doc.origin === "rfq" ? doc.id : "Pasted here"}</p>
        <OrderLink doc={doc} className={buttonClass("quiet", "sm", "-mr-2.5")}>
          Open the order
        </OrderLink>
      </div>
      <Sheet doc={doc} received={now ? arrived(doc.receivedAt, now) : null} result={result} heading="h2" />
    </div>
  );
}
