"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Menu, Spinner, toast, type ButtonSize, type ButtonVariant } from "@/components/ui";
import { ApiError, releaseToErp, useApiStatus } from "@/lib/api-client";
import { downloadErpFile } from "@/lib/export/downloads";
import { ERP_LAYOUTS } from "@/lib/export/erp";
import { useErpLayouts } from "@/lib/export/layouts";
import { plural } from "@/lib/format";
import { useDesk } from "@/lib/store";
import type { Quote } from "@/lib/types";
import { contactOf, giveNumber, isWithCustomer, lookInErp, needsItAgain } from "./actions";
import { EmailDialog } from "./email-dialog";

/** Quotes that got another number here, with the one the customer knows them by. */
type Renumbered = Map<Quote, string>;

/** For customers who have a quote under a number that is no longer its own. */
const stillHas = (renumbered: Renumbered): string[] =>
  [...renumbered].map(([quote, known]) => `${contactOf(quote)} still has it as ${known}. It is ${quote.id} now.`);

/**
 * Hands quotes straight to the ERP, for a desk with a server behind it. They go
 * one at a time, so each one that arrived is on record whatever the next does.
 * emailAgain is for a quote its customer has under a number it had before.
 */
async function sendToErp(quotes: Quote[], emailAgain: (quote: Quote) => void, renumbered: Renumbered = new Map()) {
  const { logQuote } = useDesk.getState();
  const left = new Map(quotes.map((quote) => [quote, ""]));
  /** Quotes whose number somebody else has, with the next free one. */
  const taken = new Map<Quote, string>();
  const warnings = new Map<string, string[]>();
  for (const quote of quotes) {
    try {
      await releaseToErp(quote, (said) => warnings.set(quote.id, said));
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
  lookInErp(warnings);
  const sent = quotes.length - left.size;
  if (left.size === 0) {
    const [first] = renumbered.keys();
    toast({
      title: `${plural(sent, "order")} sent to the ERP`,
      ...(first && {
        body: stillHas(renumbered).join(" "),
        action: { label: `Email it again as ${first.id}`, run: () => emailAgain(first) },
      }),
    });
    return;
  }
  const reasons = [...left.values()].filter(Boolean);
  const more = left.size - Math.min(reasons.length, 2);
  const known = [...taken.keys()].filter(isWithCustomer);
  toast({
    title: sent > 0 ? `${sent} of ${quotes.length} orders sent to the ERP` : "Nothing was sent to the ERP",
    body: [
      ...reasons.slice(0, 2),
      more > 0 && `${plural(more, "more order")} did not go either.`,
      ...known.map((quote) => needsItAgain(quote, renumbered.get(quote))),
      ...stillHas(new Map([...renumbered].filter(([quote]) => !taken.has(quote)))),
    ]
      .filter(Boolean)
      .join(" "),
    tone: "check",
    action: {
      label: known.length > 0 ? "Renumber and send to the ERP" : taken.size > 0 ? "Renumber and send" : "Try again",
      run: () => {
        const moved = new Map(renumbered);
        const again = [...left.keys()].map((quote) => {
          if (!taken.has(quote)) return quote;
          const now = giveNumber(quote, taken.get(quote)!);
          moved.delete(quote);
          if (isWithCustomer(quote)) moved.set(now, renumbered.get(quote) ?? quote.id);
          return now;
        });
        void sendToErp(again, emailAgain, moved);
      },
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
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [emailing, setEmailing] = useState<Quote | null>(null);
  /** On the quote's own page it opens right there. In the list the quote opens first. */
  const emailAgain = (quote: Quote) => {
    const href = `/quotes/${quote.id}`;
    if (window.location.pathname === href) setEmailing(quote);
    else router.push(href);
  };

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    await work();
    setBusy(false);
  };

  return (
    <>
      <Menu
        label="ERP file"
        variant={variant}
        size={size}
        className={className}
        items={[
          ...(connected
            ? [{ label: "Send to the ERP", hint: "Through your connection", onSelect: () => void run(() => sendToErp(quotes, emailAgain)) }]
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
      {emailing ? <EmailDialog quote={emailing} open onClose={() => setEmailing(null)} /> : null}
    </>
  );
}
