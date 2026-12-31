"use client";

import { useRef } from "react";
import { RepeatForm } from "@/components/inbox/run/repeat-form";
import { Dialog, KeyHint } from "@/components/ui";
import { closeDialog, repeatFrom } from "@/components/workbench/bench";
import { money, plural, quantity, weekdayDate } from "@/lib/format";
import { pastOrders, type PastOrder } from "@/lib/repeat";
import { useQuotes, type OpenOrder } from "@/lib/store";
import { repeatOrder } from "./actions";
import type { LineView } from "./line-view";

/** Enough of them to know the order again. */
const NAMED = 5;

function itemsOf({ items }: PastOrder): string {
  const named = items.slice(0, NAMED).map(({ sku, qty }) => `${quantity(qty)} ${sku.mpn}`);
  const rest = items.length - named.length;
  return rest > 0 ? `${named.join(", ")} and ${rest} more` : named.join(", ");
}

/** What the account had before, latest first. One click, or its number, opens it with the counts to change. */
export function PastOrders({ view, past }: { view: LineView; past: PastOrder[] }) {
  return (
    <ul className="-mx-2 flex flex-col">
      {past.map((order, i) => {
        const when = `${order.won ? "Ordered" : "Quoted"} ${weekdayDate(order.at)}`;
        return (
          <li key={order.quoteId}>
            <button
              type="button"
              aria-label={`Same as ${order.quoteId}, ${when}`}
              onClick={() => repeatFrom(view.line.id, order.quoteId)}
              className="flex w-full items-start gap-x-2.5 rounded-control px-2 py-2 text-left transition-colors hover:bg-well"
            >
              <KeyHint keys={String(i + 1)} />
              <span className="min-w-0 flex-1">
                <span className="block">
                  <span className="font-medium">{when}</span> <span className="text-ink-2">{order.quoteId}</span>
                </span>
                <span className="block text-small text-pretty text-ink-2">{itemsOf(order)}</span>
              </span>
              <span className="text-right whitespace-nowrap">
                <span className="block font-medium">{money(order.total)}</span>
                <span className="block text-small text-ink-2">{plural(order.items.length, "line")}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** One earlier order, to go on this one again. "But double the wire" has changed the counts already. */
export function RepeatDialog({ view, order, quoteId }: { view: LineView; order: OpenOrder; quoteId: string }) {
  const past = pastOrders(useQuotes(), order).find((before) => before.quoteId === quoteId);
  const isClosed = useRef(false);
  if (!past) return null;
  const close = () => {
    isClosed.current = true;
    closeDialog();
  };
  return (
    <Dialog
      open
      onClose={close}
      width="md"
      title={`Same as ${quoteId}, ${past.won ? "ordered" : "quoted"} ${weekdayDate(past.at)}`}
      description="Change the counts that are different this time. Empty a field to leave that item out."
    >
      <div className="@container">
        <RepeatForm
          view={view}
          open={order}
          past={past}
          onAdd={(items) => repeatOrder(view, past, items)}
          onBack={close}
          isCancelled={() => isClosed.current}
          footAt="-bottom-5"
        />
      </div>
    </Dialog>
  );
}
