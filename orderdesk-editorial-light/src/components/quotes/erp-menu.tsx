"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Menu, Spinner, toast, type ButtonSize, type ButtonVariant } from "@/components/ui";
import { ApiError, releaseToErp, useApiStatus } from "@/lib/api-client";
import { downloadErpFile } from "@/lib/export/downloads";
import { ERP_LAYOUTS } from "@/lib/export/erp";
import { useErpLayouts } from "@/lib/export/layouts";
import { plural } from "@/lib/format";
import { useDesk } from "@/lib/store";
import type { Quote } from "@/lib/types";
import { giveNumber } from "./actions";

/**
 * Hands quotes straight to the ERP, for a desk with a server behind it. They go
 * one at a time, so each one that arrived is on record whatever the next does.
 */
async function sendToErp(quotes: Quote[]) {
  const { logQuote } = useDesk.getState();
  const left = new Map(quotes.map((quote) => [quote, ""]));
  /** Quotes whose number somebody else has, with the next free one. */
  const taken = new Map<Quote, string>();
  for (const quote of quotes) {
    try {
      await releaseToErp([quote]);
      logQuote(quote.id, "released", "Sent to the ERP");
      left.delete(quote);
    } catch (error) {
      const why = error instanceof Error ? error.message : "The ERP did not answer.";
      left.set(quote, why.startsWith(quote.id) ? why : `${quote.id}: ${why}`);
      if (error instanceof ApiError && error.nextId) taken.set(quote, error.nextId);
      // The key no longer opens the server, for this quote or any other.
      if (error instanceof ApiError && error.status === 401) break;
    }
  }
  const sent = quotes.length - left.size;
  if (left.size === 0) {
    toast({ title: `${plural(sent, "order")} sent to the ERP` });
    return;
  }
  const reasons = [...left.values()].filter(Boolean);
  const more = left.size - Math.min(reasons.length, 2);
  toast({
    title: sent > 0 ? `${sent} of ${quotes.length} orders sent to the ERP` : "Nothing was sent to the ERP",
    body: [...reasons.slice(0, 2), more > 0 && `${plural(more, "more order")} did not go either.`].filter(Boolean).join(" "),
    tone: "check",
    action: {
      label: taken.size > 0 ? "Renumber and send" : "Try again",
      run: () =>
        void sendToErp(
          [...left.keys()].map((quote) => (taken.has(quote) ? giveNumber(quote, taken.get(quote)!) : quote)),
        ),
    },
  });
}

/** Saves an import file in one of the layouts. The one used last is marked. */
export function ErpMenu({
  quotes,
  variant,
  size,
  className,
}: {
  quotes: Quote[];
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  const saved = useErpLayouts((s) => s.saved);
  const lastUsed = useErpLayouts((s) => s.lastUsed);
  const { erp: connected } = useApiStatus().features;
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    await work();
    setBusy(false);
  };

  return (
    <Menu
      label="ERP file"
      variant={variant}
      size={size}
      className={className}
      items={[
        ...(connected
          ? [{ label: "Send to the ERP", hint: "Through your connection", onSelect: () => void run(() => sendToErp(quotes)) }]
          : []),
        ...[...ERP_LAYOUTS, ...saved].map((layout, i) => ({
          label: layout.label,
          checked: layout.id === lastUsed,
          divided: i === 0 ? connected : i === ERP_LAYOUTS.length,
          onSelect: () => void run(() => downloadErpFile(quotes, layout.id)),
        })),
        {
          label: "Change the columns",
          hint: "Match your ERP before the first import",
          divided: true,
          href: `/quotes/erp-file?quote=${quotes[0]?.id ?? ""}`,
        },
      ]}
    >
      {busy ? <Spinner /> : null}
      ERP file
      <ChevronDown aria-hidden="true" className="-mr-1 size-4 text-current opacity-70" />
    </Menu>
  );
}
