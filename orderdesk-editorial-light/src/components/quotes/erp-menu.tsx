"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Menu, Spinner, toast, type ButtonSize, type ButtonVariant } from "@/components/ui";
import { releaseToErp, useApiStatus } from "@/lib/api-client";
import { downloadErpFile } from "@/lib/export/downloads";
import { ERP_LAYOUTS } from "@/lib/export/erp";
import { useErpLayouts } from "@/lib/export/layouts";
import { plural } from "@/lib/format";
import { useDesk } from "@/lib/store";
import type { Quote } from "@/lib/types";

/** Hands quotes straight to the ERP, for a desk with a server behind it. */
async function sendToErp(quotes: Quote[]) {
  try {
    await releaseToErp(quotes);
    const { logQuote } = useDesk.getState();
    for (const { id } of quotes) logQuote(id, "released", "Sent to the ERP");
    toast({ title: `${plural(quotes.length, "order")} sent to the ERP` });
  } catch (error) {
    toast({
      title: "The ERP did not take the order",
      body: error instanceof Error ? error.message : "Try again, or save a file and import it.",
      tone: "check",
    });
  }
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
