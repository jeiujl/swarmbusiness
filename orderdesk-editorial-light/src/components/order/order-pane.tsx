"use client";

import { Button, ConfidenceBadge } from "@/components/ui";
import { money, percent } from "@/lib/format";
import { useDesk, useOrder } from "@/lib/store";

/** STARTER. Replaced by the workbench agent with the parsed order. */
export function OrderPane() {
  const open = useOrder();
  const skip = useDesk((s) => s.skip);
  const approveOrder = useDesk((s) => s.approveOrder);
  if (!open) return null;
  return (
    <div className="p-8">
      <button type="button" onClick={skip}>
        {open.order.customer?.name}
      </button>
      {open.order.lines.map((line) => (
        <div key={line.id} data-line-row={line.id} className="flex h-11 items-center gap-4 border-b border-line">
          <span className="font-medium">{line.sku?.mpn}</span>
          <ConfidenceBadge confidence={line.confidence} band={line.band} />
          <span>{line.qty}</span>
          <span>{money(line.unitPrice)}</span>
          <span>{percent(line.marginPct)}</span>
        </div>
      ))}
      <p className="mt-4 font-semibold">{money(open.order.totals.total)}</p>
      <Button onClick={() => approveOrder(open.doc.id)}>Approve order</Button>
    </div>
  );
}
