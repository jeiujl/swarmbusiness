"use client";

import clsx from "clsx";
import { PencilLine } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { announce, Button, Field, NumberInput, toast } from "@/components/ui";
import {
  askAbout,
  closeEditor,
  editLine,
  editSoon,
  findSource,
  keepInView,
  rowOf,
  useBench,
  type EditField,
} from "@/components/workbench/bench";
import { useOpenRequest } from "@/components/quotes/actions";
import { isDecided } from "@/lib/decisions";
import { money, percent, quantity, unitMoney } from "@/lib/format";
import { docOf, useDesk, useMe } from "@/lib/store";
import { useTyped } from "@/lib/typed";
import type { LineDecision } from "@/lib/types";
import { leaveOff, moveOrderOn, notCarried, pickItem, resetLine } from "./actions";
import { PRICE_FIELD, qtyField } from "./fields";
import { GUTTER, Unfold } from "./issue-frame";
import { ItemName } from "./item-name";
import { ItemSearch } from "./item-search";
import { hasWords, itemWords, whatIf, type LineView } from "./line-view";
import { MarginScale } from "./margin-scale";
import { NotOurs } from "./not-ours";
import { useMovedOn } from "./use-moved-on";

/** Quantity, price and item of one line, changed in place under the line itself. */
export function LineEditor({ view, field }: { view: LineView; field: EditField }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const input = box.current!.querySelector<HTMLInputElement>("[data-autofocus]");
    input?.focus({ preventScroll: true });
    input?.select();
    return keepInView(box.current!);
  }, [field]);

  const done = () => {
    closeEditor();
    rowOf(view.line.id)?.focus({ preventScroll: true });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const approves = event.key === "Enter" && (event.metaKey || event.ctrlKey);
    if (event.key !== "Escape" && !approves) return;
    event.preventDefault();
    if (approves) moveOrderOn(view.docId);
    else done();
  };

  return (
    <Unfold>
      <div
        ref={box}
        role="group"
        aria-label={`Edit line ${view.n}`}
        onKeyDown={onKeyDown}
        className={clsx("line-indent border-t border-line bg-desk py-4", GUTTER)}
      >
        <PencilLine aria-hidden="true" className="mt-0.5 size-4 justify-self-end text-ink-2" />
        {field === "item" || !view.line.sku ? (
          <div className="min-w-0">
            <ItemSearch
              label={`Item for line ${view.n}`}
              book={view.ctx.book}
              words={itemWords(view.read)}
              currentId={view.line.sku?.id}
              asLine={(skuId) => whatIf(view, { skuId })}
              onPick={(sku) => {
                pickItem(view, sku.id);
                done();
              }}
            />
            <div className="mt-2 -ml-2.5 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="quiet" onClick={done}>
                Cancel
              </Button>
              {hasWords(view) ? (
                <NotOurs
                  n={view.n}
                  quiet
                  onSource={() => {
                    closeEditor();
                    findSource(view.line.id);
                  }}
                  onNotCarried={() => {
                    notCarried(view);
                    done();
                  }}
                />
              ) : null}
            </div>
          </div>
        ) : (
          <Figures view={view} field={field} onDone={done} />
        )}
      </div>
    </Unfold>
  );
}

function Figures({ view, field, onDone }: { view: LineView; field: EditField; onDone: () => void }) {
  const { line, docId, n } = view;
  const me = useMe();
  const decide = useDesk((s) => s.decide);
  const work = useDesk((s) => s.work[docId]);
  const openRequest = useOpenRequest();
  const form = useRef<HTMLFormElement>(null);
  const settled = useRef(false);
  const [stuck, setStuck] = useState<string | null>(null);
  const [qty, setQty] = useState<number | null>(line.qty);
  // Undefined until someone types a price, so it can go on following the quantity.
  const [typed, setTyped] = useState<number | null>();

  const ofQty = whatIf(view, { qty: qty ?? line.qty });
  const unitPrice = typed === undefined ? ofQty.unitPrice : typed;
  const check = ofQty.price!;
  const under = unitPrice !== null && unitPrice < check.floorPrice;
  const total = unitPrice === null ? null : unitPrice * (qty ?? 0);
  const margin = unitPrice ? (unitPrice - check.cost) / unitPrice : null;

  const change: LineDecision = {};
  if (qty !== null && qty !== line.qty) change.qty = qty;
  if (typed != null && typed !== line.unitPrice && !under) {
    change.price = typed;
    change.exception = undefined;
  }
  const changed = Object.keys(change).length > 0;
  const asks = under && typed != null && typed !== line.unitPrice;

  /** The field that cannot be saved the way it is, and why. */
  const problem = (): { at: EditField; why: string } | null => {
    if (qty === null) return { at: "qty", why: "Enter a quantity or cancel" };
    if (unitPrice === null) return { at: "price", why: "Enter a price or cancel" };
    if (!asks) return null;
    const way = me.role === "manager" ? "Approve it here" : "Ask for approval";
    return { at: "price", why: `This price is under the floor. ${way} or cancel` };
  };
  /** Takes the figures over, once, unless somebody goes on typing. */
  const keep = () => {
    if (settled.current || problem()) return;
    settled.current = true;
    if (changed) decide(docId, line.id, change);
  };
  const leave = () => {
    settled.current = true;
    onDone();
  };

  const save = () => {
    if (qty === null || unitPrice === null) return;
    if (changed) {
      decide(docId, line.id, change);
      announce(`Line ${n} changed`);
    }
    leave();
    if (asks) askAbout(line.id, unitPrice);
  };

  useTyped({
    save: () => {
      const { at, why } = problem() ?? {};
      if (at) {
        setStuck(`${why}, then approve the order.`);
        form.current!.querySelector<HTMLInputElement>(`[data-figure=${at}]`)!.focus();
        return false;
      }
      keep();
      closeEditor();
      return true;
    },
    // An order that was reset or started over in the meantime has no use for it.
    keep: () => {
      if (changed && useDesk.getState().work[docId] === work) keep();
    },
  });
  // The order was left with a figure in here that cannot stand. It says so once.
  const drop = () => {
    const wrong = settled.current ? null : problem();
    const { editing } = useBench.getState();
    const picksItem = editing?.lineId === line.id && editing.field === "item";
    // An order that was started over has no such line any more.
    if (!wrong || picksItem || useDesk.getState().work[docId] !== work) return;
    const what = wrong.at === "qty" ? "quantity" : "price";
    const stays = wrong.at === "qty" ? `${quantity(line.qty)} ${line.sku!.uom}` : unitMoney(line.unitPrice);
    const why = asks ? `${unitMoney(unitPrice!)} is under the floor. ` : "";
    toast({
      title: `The ${what} on line ${n} was not saved`,
      body: `${why}The line still has ${stays}.`,
      tone: "check",
      action: {
        label: `Back to line ${n}`,
        run: () => {
          const doc = docOf(useDesk.getState(), docId);
          if (doc) openRequest(doc);
          editSoon(line.id, wrong.at);
        },
      },
    });
  };
  const dropped = useRef(drop);
  useEffect(() => {
    dropped.current = drop;
  });
  useEffect(() => () => dropped.current(), []);
  useMovedOn(line.id, () => {
    if (problem()) return;
    keep();
    closeEditor();
  });

  return (
    <form
      ref={form}
      className="min-w-0"
      onInput={() => {
        settled.current = false;
        setStuck(null);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        leave();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <Field label="Quantity" className="w-28">
          {(id, aria) => (
            <NumberInput
              id={id}
              {...aria}
              data-autofocus={field === "qty" || undefined}
              data-figure="qty"
              keepWrong
              value={qty}
              onChange={setQty}
              {...qtyField(line.sku!.uom)}
              after={line.sku!.uom}
            />
          )}
        </Field>
        <Field label="Unit price" className="w-32">
          {(id, aria) => (
            <NumberInput
              id={id}
              {...aria}
              data-autofocus={field === "price" || undefined}
              data-figure="price"
              keepWrong
              value={unitPrice}
              onChange={setTyped}
              {...PRICE_FIELD}
            />
          )}
        </Field>
        <MarginScale price={check} at={unitPrice ?? check.offered} className="mt-6 min-w-56 flex-1 @max-lg/order:w-full @max-lg/order:flex-none" />
      </div>
      <p
        key={stuck ? "stuck" : "figures"}
        role={stuck ? "alert" : undefined}
        aria-live={stuck ? undefined : "polite"}
        className="mt-2 text-small text-ink-2"
      >
        {stuck ? (
          <span className="font-medium text-stop">{stuck}</span>
        ) : margin === null || total === null ? (
          "Enter a price."
        ) : (
          <>
            <span className={clsx("font-medium", under ? "text-check" : "text-ink")}>
              {percent(margin)} margin
            </span>
            {under ? `, under the ${percent(check.floorPct)} floor. ` : `, floor ${percent(check.floorPct)}. `}
            Line total {money(total)}.
            {asks ? (me.role === "manager" ? " You can approve it." : " A manager has to allow it.") : null}
          </>
        )}
      </p>
      <div className="mt-3 flex min-w-0 items-baseline gap-3 border-t border-line pt-3">
        <ItemName item={line.sku!} wrap className="flex-1" />
        <Button size="sm" variant="quiet" className="-my-1" onClick={() => editLine(line.id, "item")}>
          Change item
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={qty === null || unitPrice === null || (!changed && !asks)}>
          {asks ? (me.role === "manager" ? "Approve this price" : "Ask for approval") : "Save"}
        </Button>
        <Button size="sm" variant="quiet" onClick={leave}>
          Cancel
        </Button>
        <span className="ml-auto flex gap-1">
          {isDecided(view.decision) ? (
            <Button
              size="sm"
              variant="quiet"
              onClick={() => {
                resetLine(view);
                leave();
              }}
            >
              Reset line
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="quiet"
            onClick={() => {
              leaveOff(view);
              leave();
            }}
          >
            Leave off
          </Button>
        </span>
      </div>
    </form>
  );
}
