"use client";

import { useRef, useState } from "react";
import {
  announce,
  Button,
  Checkbox,
  Dialog,
  Fact,
  Facts,
  Field,
  NumberInput,
  Reasons,
  Textarea,
} from "@/components/ui";
import { closeDialog } from "@/components/workbench/bench";
import { PEOPLE } from "@/data/company";
import { money, percent, unitMoney } from "@/lib/format";
import { unasked } from "@/lib/asks";
import { ASK_REASONS } from "@/lib/labels";
import { orderTotals, priceBefore } from "@/lib/order";
import { useDesk, useMe, type OpenOrder } from "@/lib/store";
import type { WorkingLine } from "@/lib/types";
import { PRICE_FIELD } from "./fields";
import { asWritten, atLines, whatIf, type LineView } from "./line-view";
import { MarginMoved } from "./margin-moved";
import { MarginScale } from "./margin-scale";

const OTHER = "Something else";
const REASONS = [...ASK_REASONS, OTHER].map((value) => ({ value }));

/** The order's margin if this one line were different. */
const orderMarginWith = ({ order, result }: OpenOrder, changed: WorkingLine): number =>
  orderTotals(
    order.lines.map((line) => (line.id === changed.id ? changed : line)),
    result,
    order.customer,
  ).marginPct;

/** before is the line at the price it had. Null when it never stood at one that clears the floor. */
function Effect({ order, before, atFloor, after }: Record<"atFloor" | "after", WorkingLine> & { order: OpenOrder; before: WorkingLine | null }) {
  const margins = (marginOf: (line: WorkingLine) => number) => ({
    was: before && marginOf(before),
    now: marginOf(after),
    atFloor: marginOf(atFloor),
  });
  return (
    <Facts layout="list" className="border-y border-line">
      <Fact label="Margin on this line">
        <MarginMoved {...margins((line) => line.marginPct)} />
      </Fact>
      <Fact label="Margin on the order">
        <MarginMoved {...margins((line) => orderMarginWith(order, line))} />
      </Fact>
      <Fact label="Given up against the floor">{money(Math.max(0, atFloor.extended - after.extended))}</Fact>
    </Facts>
  );
}

/** The other prices under the floor, as the lines show them. */
function Others({ order, lines }: { order: OpenOrder; lines: WorkingLine[] }) {
  return (
    <table className="mt-1 ml-6.5 text-small text-ink-2 tabular-nums">
      <thead className="sr-only">
        <tr>
          <th>Line</th>
          <th>Item</th>
          <th>Asked</th>
          <th>Floor</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.id}>
            <td className="py-0.5 pr-3 whitespace-nowrap">Line {order.order.lines.indexOf(line) + 1}</td>
            <td className="py-0.5 pr-4 wrap-anywhere">{line.sku!.mpn}</td>
            <td className="py-0.5 pr-4 text-right font-medium text-ink">{unitMoney(line.unitPrice)}</td>
            <td className="py-0.5 text-right whitespace-nowrap">floor {unitMoney(line.price!.floorPrice)}</td>
          </tr>
        ))}
      </tbody>
    </table>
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
  const [reason, setReason] = useState<string | null>(null);
  const [detail, setDetail] = useState("");
  const [tried, setTried] = useState(false);
  const [together, setTogether] = useState(false);
  const firstReason = useRef<HTMLInputElement>(null);

  const clears = price !== null && price >= floorPrice;
  const at = (price: number) => whatIf(view, { price, exception: undefined });
  const atFloor = at(floorPrice);
  const was = priceBefore(line, view.decision.exception);
  const missing = reason === OTHER && detail.trim() === "";
  const others = unasked(order).filter(({ id }) => id !== line.id);
  const more = together ? others : [];

  const submit = () => {
    setTried(true);
    if (price === null) return;
    if (!clears && reason === null) return firstReason.current!.focus();
    if (!clears && missing) return;
    const { decide, askException } = useDesk.getState();
    if (clears) {
      decide(docId, line.id, { price, exception: undefined });
      announce(`Line ${n} is priced at ${unitMoney(price)}`);
    } else {
      const words = [reason === OTHER ? "" : reason, detail.trim()].filter(Boolean).join(". ");
      askException(docId, line.id, { price, reason: words });
      for (const { id, unitPrice } of more) askException(docId, id, { price: unitPrice, reason: words });
      const where = atLines([n, ...more.map((other) => order.order.lines.indexOf(other) + 1)].sort((a, b) => a - b));
      if (manager) announce(more.length > 0 ? `Prices approved on ${where}` : `${unitMoney(price)} approved on ${where}`);
      else announce(`${decider.name} has been asked about ${where}`);
    }
    closeDialog();
  };

  return (
    <Dialog
      open
      onClose={closeDialog}
      width="md"
      title={manager ? `Approve a price on line ${n}` : `Ask for a price on line ${n}`}
      description={`${line.sku!.brand} ${line.sku!.mpn}, from “${asWritten(view.read)}”`}
      footer={
        <>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button variant="primary" disabled={price === null} onClick={submit}>
            {clears
              ? "Use this price"
              : more.length > 0
                ? `${manager ? "Approve" : "Send"} ${more.length + 1} ${manager ? "prices" : "asks"}`
                : manager
                  ? "Approve this price"
                  : `Ask ${decider.name}`}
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
                {...PRICE_FIELD}
              />
            )}
          </Field>
          <MarginScale price={line.price!} at={price ?? floorPrice} className="mx-4 mt-6 min-w-56 flex-1" />
        </div>
        <Effect order={order} before={was === undefined ? null : at(was)} atFloor={atFloor} after={price === null ? atFloor : at(price)} />
        {clears ? (
          <p className="text-ink-2">This clears the {percent(floorPct)} floor, so nobody has to allow it.</p>
        ) : (
          <>
            {others.length > 0 ? (
              <div>
                <Checkbox
                  label={`${manager ? "Approve" : "Ask for"} the ${others.length === 1 ? "other price" : `${others.length} other prices`} as well`}
                  checked={together}
                  onChange={(event) => setTogether(event.target.checked)}
                />
                <Others order={order} lines={others} />
              </div>
            ) : null}
            <Reasons
              ref={firstReason}
              legend="Why this price"
              options={REASONS}
              value={reason}
              onChange={setReason}
              error={
                !tried || reason !== null
                  ? undefined
                  : manager
                    ? "Choose why this price is worth it."
                    : `Choose a reason, so ${decider.name.split(" ")[0]} can decide.`
              }
            />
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
