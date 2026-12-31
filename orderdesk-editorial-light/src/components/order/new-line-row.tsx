"use client";

import clsx from "clsx";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Field, NumberInput, Quoted } from "@/components/ui";
import {
  focusAddLine,
  keepInView,
  NEW_LINE,
  startLine,
  stopLine,
  withoutRow,
} from "@/components/workbench/bench";
import { contextsOf, workingLine } from "@/lib/order";
import { useDesk, type OpenOrder } from "@/lib/store";
import { useTyped } from "@/lib/typed";
import { addItem } from "./actions";
import { GUTTER, Unfold } from "./issue-frame";
import { ItemSearch } from "./item-search";
import { blankLine, type Picked } from "./new-line";

const BLANK = blankLine();

/** For what the reading missed, and for what they ask for on the phone. */
export const AddLine = () => (
  <div className={clsx("line-indent py-2", GUTTER)}>
    <Button
      data-add-line=""
      size="sm"
      variant="quiet"
      icon={<Plus className="size-3.5" />}
      onClick={() => startLine()}
      className="col-start-2 -ml-2.5 justify-self-start"
    >
      Add a line
    </Button>
  </div>
);

/** How many of what. Picking the item puts the line on the order. */
export function NewLineRow({ open, picked }: { open: OpenOrder; picked: Picked | null }) {
  const { doc, result, work } = open;
  // It gets what the lines there are have left.
  const ctx = contextsOf(result, work.decisions, open.ctx)(result.lines.length + 1);
  const row = useRef<HTMLLIElement>(null);
  const [qty, setQty] = useState<number | null>(picked?.qty ?? 1);
  const [stuck, setStuck] = useState(false);
  useTyped({
    save: () => {
      const item = row.current!.querySelector<HTMLInputElement>("[role=combobox]")!;
      if (!picked && qty === 1 && !item.value.trim()) return true;
      setStuck(true);
      item.focus();
      return false;
    },
  });
  const cancel = () => {
    // Words are picked in the document, so there is no button to go back to.
    if (picked) return withoutRow(NEW_LINE, stopLine);
    stopLine();
    requestAnimationFrame(focusAddLine);
  };
  const focusOn = (input: HTMLInputElement | null) => {
    input?.focus({ preventScroll: true });
    input?.select();
  };

  useEffect(() => {
    // Their words say how many, so the item is next. Otherwise it starts with how many.
    focusOn(row.current!.querySelector(picked ? "[role=combobox]" : "[role=spinbutton]"));
    return keepInView(row.current!);
  }, [picked]);

  return (
    <li
      ref={row}
      data-line-row={NEW_LINE}
      aria-label="New line"
      onPointerMove={(event) => {
        if (event.movementX || event.movementY) useDesk.getState().setActiveLine(NEW_LINE);
      }}
      onFocus={() => useDesk.getState().setActiveLine(NEW_LINE)}
      onInput={() => setStuck(false)}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        cancel();
      }}
      className="scroll-my-16 border-b border-line bg-desk"
    >
      <Unfold>
        <div className={clsx("line-indent py-4", GUTTER)}>
          <Plus aria-hidden="true" className="mt-0.5 size-4 justify-self-end text-ink-2" />
          <div className="min-w-0">
            {picked ? (
              <p className="mb-3">
                <Quoted className="-ml-1 rounded-[1px] bg-canary-2 box-decoration-clone px-1 text-ink">
                  {doc.text.slice(picked.span.start, picked.span.end)}
                </Quoted>
              </p>
            ) : null}
            <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
              <Field label="Quantity" className="w-24">
                {(id, aria) => <NumberInput id={id} {...aria} value={qty} onChange={setQty} min={0.01} max={99_999} maxDecimals={2} />}
              </Field>
              <div className="flex min-w-72 flex-1 flex-col gap-1.5">
                <span aria-hidden="true" className="text-small font-medium">
                  Item
                </span>
                <ItemSearch
                  label="Item"
                  book={ctx.book}
                  words={picked?.words}
                  likely={picked?.likely}
                  asLine={(skuId) => workingLine(BLANK, { skuId, qty: qty ?? 1 }, ctx)}
                  onPick={(sku) => {
                    if (qty === null) focusOn(row.current!.querySelector("[role=spinbutton]"));
                    else addItem(doc.id, sku.id, qty, picked?.span);
                  }}
                />
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <Button size="sm" variant="quiet" className="-ml-2.5" onClick={cancel}>
                Cancel
              </Button>
              {stuck ? (
                <p role="alert" className="text-small font-medium text-stop">
                  Pick an item or cancel this line, then approve the order.
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </Unfold>
    </li>
  );
}
