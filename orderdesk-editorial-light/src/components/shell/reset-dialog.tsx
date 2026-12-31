"use client";

import { useRouter } from "next/navigation";
import { forgetFloorDraft } from "@/components/catalog/rules/draft";
import { forgetRecent } from "@/components/command/recent";
import { resetCalculator } from "@/components/roi/roi-state";
import { Button, Dialog, toast } from "@/components/ui";
import { keepTyped } from "@/components/workbench/use-intake";
import { isDefaultBrand } from "@/data/company";
import { DEMO_BOOK } from "@/lib/book";
import { forgetLayouts, useErpLayouts } from "@/lib/export/layouts";
import { plural } from "@/lib/format";
import { forgetShown } from "@/lib/inbox";
import { forgetPrices } from "@/lib/price-list";
import { useDesk, type DeskState } from "@/lib/store";
import { closeOverlay, useOverlay } from "./overlay";

/** What a reset takes away, in the words of someone who might want to keep it. */
export function whatIsLost({ quotes, work, docs, floors, book, brand, views }: DeskState, layouts: number): string[] {
  const filed = new Set(quotes.map((quote) => quote.id));
  const started = Object.values(work).filter(
    ({ quoteId, touches }) => touches > 0 && !(quoteId && filed.has(quoteId)),
  );
  const lost: [count: number, one: string, many?: string][] = [
    [quotes.length, "quote approved in this browser", "quotes approved in this browser"],
    [started.length, "order with decisions on it", "orders with decisions on them"],
    [docs.length, "pasted or dropped request"],
    [views.length, "saved inbox view"],
    [layouts, "layout saved for the ERP file", "layouts saved for the ERP file"],
  ];
  return [
    ...lost.filter(([count]) => count > 0).map(([count, one, many]) => plural(count, one, many)),
    ...(Object.keys(floors).length > 0 ? ["Changes to the margin floors"] : []),
    ...(book.version === DEMO_BOOK.version ? [] : ["The imported price file"]),
    ...(isDefaultBrand(brand) ? [] : ["Changes to the branding on quotes"]),
    "The numbers in the ROI calculator",
  ];
}

export function ResetDialog() {
  const open = useOverlay((s) => s.open === "reset");
  return (
    <Dialog
      open={open}
      onClose={closeOverlay}
      title="Reset the demo?"
      description="Everything goes back to the way it was when the demo was first opened. These are lost for good:"
      footer={
        <>
          <Button onClick={closeOverlay}>Keep everything</Button>
          <ResetButton />
        </>
      }
    >
      {open ? <LostList /> : null}
    </Dialog>
  );
}

function LostList() {
  const desk = useDesk();
  const layouts = useErpLayouts((s) => s.saved.length);
  return (
    <ul className="list-disc space-y-1 pl-5 marker:text-ink-3">
      {whatIsLost(desk, layouts).map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function ResetButton() {
  const router = useRouter();
  return (
    <Button
      variant="danger"
      onClick={() => {
        useDesk.getState().resetDemo();
        forgetPrices();
        keepTyped("");
        resetCalculator();
        forgetRecent();
        forgetShown();
        forgetFloorDraft();
        forgetLayouts();
        closeOverlay();
        router.push("/");
        toast({ title: "The demo is back to the start" });
      }}
    >
      Reset the demo
    </Button>
  );
}
