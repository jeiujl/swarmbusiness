"use client";

import { useEffect } from "react";
import { Intake } from "@/components/order/intake";
import { OrderPane } from "@/components/order/order-pane";
import { rfqDoc } from "@/lib/desk";
import { useNow } from "@/lib/hooks";
import { docOf, useDesk } from "@/lib/store";

/** STARTER. Replaced by the workbench agent with the split-screen workbench. */
export function Workbench({ rfqId }: { rfqId?: string }) {
  const now = useNow();
  const docId = useDesk((s) => s.docId);
  const docs = useDesk((s) => s.docs);

  useEffect(() => {
    if (!rfqId || !now) return;
    const { docId: onBench, open } = useDesk.getState();
    if (onBench !== rfqId) open(rfqDoc(rfqId)!);
  }, [rfqId, now]);

  const doc = docId && now ? docOf({ docs }, docId) : null;
  const showing = rfqId ? docId === rfqId : doc != null && doc.origin !== "rfq";
  if (!showing || !doc) return rfqId ? null : <Intake />;
  return (
    <div className="grid h-full lg:grid-cols-[42fr_58fr]">
      <pre className="overflow-auto bg-desk p-8 font-serif text-lead whitespace-pre-wrap">{doc.text}</pre>
      <OrderPane />
    </div>
  );
}
