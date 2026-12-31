"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { copyQuoteForEmail, downloadQuoteHtml, downloadQuotePdf, printQuote } from "@/lib/export/downloads";
import { useDesk } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import type { Quote } from "@/lib/types";
import { ErpMenu } from "./erp-menu";

/** The quote in every form it can leave in. A version that was replaced has no ERP file, or the order would go out with it. */
export function QuoteFiles({ quote, erp }: { quote: Quote; erp: "first" | "last" | null }) {
  const brand = useDesk((s) => s.brand);
  const [busy, setBusy] = useState<string | null>(null);

  const button = (label: string, make: typeof downloadQuotePdf) => (
    <Button
      busy={busy === label}
      onClick={async () => {
        setBusy(label);
        await make(quote, brand);
        setBusy(null);
      }}
    >
      {label}
    </Button>
  );

  return (
    <div data-tour={TOUR.exports} className="grid grid-cols-2 gap-2">
      {button("Download PDF", downloadQuotePdf)}
      {button("Download HTML", downloadQuoteHtml)}
      {button("Copy for email", copyQuoteForEmail)}
      {button("Print", printQuote)}
      {erp ? <ErpMenu quotes={[quote]} variant={erp === "first" ? "primary" : "secondary"} className="col-span-2" /> : null}
    </div>
  );
}
