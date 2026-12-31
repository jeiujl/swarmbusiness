"use client";

import { Files, FileSpreadsheet, Send, X } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui";
import type { Command } from "@/lib/commands";
import { downloadErpFile, downloadQuotesZip } from "@/lib/export/downloads";
import { ledgerTotals } from "@/lib/export/ledger";
import { money, plural } from "@/lib/format";
import { quoteStatus } from "@/lib/quotes";
import { useDesk } from "@/lib/store";
import type { Brand, Quote } from "@/lib/types";
import { markSent } from "./actions";
import { ErpMenu } from "./erp-menu";

const unsentOf = (quotes: Quote[], now: Date) => quotes.filter((quote) => quoteStatus(quote, now) === "open");

/** The same for the command palette, because the bar is many Tab presses away from a row. */
export function selectionCommands(quotes: Quote[], now: Date, brand: Brand, onClear: () => void): Command[] {
  const group = "Selected quotes";
  const all = plural(quotes.length, "quote");
  const unsent = unsentOf(quotes, now);
  const send: Command = {
    id: "quotes.sent",
    label: `Mark ${plural(unsent.length, "quote")} as sent`,
    group,
    icon: Send,
    run: () => {
      markSent(unsent);
      onClear();
    },
  };
  return [
    ...(unsent.length > 0 ? [send] : []),
    {
      id: "quotes.pdfs",
      label: `Download the ${quotes.length === 1 ? "PDF" : "PDFs"} of ${all}`,
      group,
      icon: Files,
      run: () => void downloadQuotesZip(quotes, brand),
    },
    {
      id: "quotes.erp",
      label: `Save the ERP file of ${all}`,
      group,
      icon: FileSpreadsheet,
      keywords: ["csv", "import", "export"],
      run: () => void downloadErpFile(quotes),
    },
  ];
}

/** What can be done with the quotes that are ticked. Floats over the end of the list. */
export function QuotesSelection({ quotes, now, onClear }: { quotes: Quote[]; now: Date; onClear: () => void }) {
  const brand = useDesk((s) => s.brand);
  const [busy, setBusy] = useState(false);
  const unsent = unsentOf(quotes, now);

  return (
    <div className="pointer-events-none sticky bottom-5 z-3 mt-4 flex justify-center">
      <div
        role="group"
        aria-label="Selected quotes"
        className="pointer-events-auto flex max-w-full animate-pop flex-wrap items-center gap-1.5 rounded-panel bg-paper py-1.5 pr-1.5 pl-4 shadow-pop"
      >
        <p role="status" className="mr-3">
          <span className="font-medium">{quotes.length} selected</span>
          <span className="text-ink-2">, {money(ledgerTotals(quotes).total)}</span>
        </p>
        <Button
          size="sm"
          icon={<Send className="size-3.5" />}
          disabled={unsent.length === 0}
          onClick={() => {
            markSent(unsent);
            onClear();
          }}
        >
          {unsent.length > 0 && unsent.length < quotes.length ? `Mark ${unsent.length} as sent` : "Mark as sent"}
        </Button>
        <Button
          size="sm"
          icon={<Files className="size-3.5" />}
          busy={busy}
          onClick={async () => {
            setBusy(true);
            await downloadQuotesZip(quotes, brand);
            setBusy(false);
          }}
        >
          {quotes.length === 1 ? "PDF" : "PDFs"}
        </Button>
        <ErpMenu quotes={quotes} size="sm" />
        <IconButton label="Clear" keys="escape" icon={<X className="size-4" />} onClick={onClear} />
      </div>
    </div>
  );
}
