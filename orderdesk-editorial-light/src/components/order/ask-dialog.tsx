"use client";

import { useState } from "react";
import {
  announce,
  Button,
  Change,
  Dialog,
  Fact,
  Facts,
  Field,
  NumberInput,
  Radio,
  Textarea,
} from "@/components/ui";
import { closeDialog } from "@/components/workbench/bench";
import { PEOPLE } from "@/data/company";
import { money, percent } from "@/lib/format";
import { ASK_REASONS } from "@/lib/labels";
import { orderTotals } from "@/lib/order";
import { useDesk, useMe, type OpenOrder } from "@/lib/store";
import type { WorkingLine } from "@/lib/types";
import { asWritten, whatIf, type LineView } from "./line-view";
import { MarginScale } from "./margin-scale";

const OTHER = "Something else";

/** The order's margin if this one line were different. */
const orderMarginWith = ({ order, result }: OpenOrder, changed: WorkingLine): number =>
  orderTotals(
    order.lines.map((line) => (line.id === changed.id ? changed : line)),
    result,
    order.customer,
  ).marginPct;

function Effect({ order, before, after }: { order: OpenOrder; before: WorkingLine; after: WorkingLine }) {
  return (
    <Facts layout="list" className="border-y border-line">
      <Fact label="Margin on this line">
        <Change from={percent(before.marginPct)} to={percent(after.marginPct)} />
      </Fact>
      <Fact label="Margin on the order">
        <Change from={percent(orderMarginWith(order, before))} to={percent(orderMarginWith(order, after))} />
      </Fact>
      <Fact label="Given up against the floor">{money(Math.max(0, before.extended - after.extended))}</Fact>
    </Facts>
  );
}

/**
 * Asks a manager to allow a price under the floor. Shows what it does to the
 * line and the order first, because that is what the manager will look at.
 */
export function AskDialog({
  view,
  order,
  price: suggested,
}: {
  view: LineView;
  order: OpenOrder;
  /** What to ask for, when it is not the price the line has now. */
  price?: number;
}) {
  const { line, docId, n } = view;
  const me = useMe();
  const manager = me.role === "manager";
  const decider = PEOPLE.find((person) => person.role === "manager")!;
  const { floorPrice, floorPct } = line.price!;

  const [price, setPrice] = useState<number | null>(suggested ?? line.unitPrice);
  const [reason, setReason] = useState(ASK_REASONS[0]);
  const [detail, setDetail] = useState("");
  const [tried, setTried] = useState(false);

  const clears = price !== null && price >= floorPrice;
  const atFloor = whatIf(view, { price: floorPrice, exception: undefined });
  const asked = whatIf(view, { price: price ?? floorPrice, exception: undefined });
  const missing = reason === OTHER && detail.trim() === "";

  const submit = () => {
    setTried(true);
    if (price === null || (missing && !clears)) return;
    const { decide, askException } = useDesk.getState();
    if (clears) {
      decide(docId, line.id, { price, exception: undefined });
      announce(`Line ${n} is priced at ${money(price)}`);
    } else {
      const words = [reason === OTHER ? "" : reason, detail.trim()].filter(Boolean).join(". ");
      askException(docId, line.id, { price, reason: words });
      announce(manager ? `${money(price)} approved on line ${n}` : `${decider.name} has been asked about line ${n}`);
    }
    closeDialog();
  };

  return (
    <Dialog
      open
      onClose={closeDialog}
      width="md"
      title={manager ? `Approve a price on line ${n}` : `Ask for a price on line ${n}`}
      description={`${line.sku!.brand} ${line.sku!.mpn}, from "${asWritten(view.read)}"`}
      footer={
        <>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button variant="primary" disabled={price === null} onClick={submit}>
            {clears ? "Use this price" : manager ? "Approve this price" : `Ask ${decider.name}`}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="flex flex-wrap items-start gap-x-6 gap-y-2">
          <Field label="Unit price" className="w-36">
            {(id, aria) => (
              <NumberInput
                id={id}
                {...aria}
                data-autofocus
                value={price}
                onChange={setPrice}
                min={0.01}
                max={999_999}
                step={0.05}
                decimals={2}
                before="$"
              />
            )}
          </Field>
          <MarginScale price={line.price!} at={price ?? floorPrice} className="mx-4 mt-6 min-w-56 flex-1" />
        </div>
        <Effect order={order} before={atFloor} after={asked} />
        {clears ? (
          <p className="text-ink-2">This clears the {percent(floorPct)} floor, so nobody has to allow it.</p>
        ) : (
          <>
            <fieldset>
              <legend className="mb-1.5 text-small font-medium">Why this price</legend>
              <div className="flex flex-col gap-1.5 touch:gap-0">
                {[...ASK_REASONS, OTHER].map((option) => (
                  <Radio
                    key={option}
                    name="reason"
                    label={option}
                    checked={reason === option}
                    onChange={() => setReason(option)}
                  />
                ))}
              </div>
            </fieldset>
            <Field
              label={reason === OTHER ? "The reason" : "Anything to add"}
              hint={manager ? undefined : `${decider.name} reads this with the request.`}
              error={tried && missing ? "Write why this price is worth it." : undefined}
            >
              {(id, aria) => (
                <Textarea
                  id={id}
                  {...aria}
                  rows={2}
                  maxLength={300}
                  value={detail}
                  onChange={(event) => setDetail(event.target.value)}
                />
              )}
            </Field>
            {manager ? null : (
              <p className="text-small text-pretty text-ink-2">
                {decider.name}, {decider.title.toLowerCase()}, decides. You can go on with the other lines
                meanwhile.
              </p>
            )}
          </>
        )}
      </form>
    </Dialog>
  );
}
