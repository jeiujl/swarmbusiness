"use client";

import { TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import {
  announce,
  Button,
  Change,
  Checkbox,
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
import { money, percent, unitMoney } from "@/lib/format";
import { unasked } from "@/lib/asks";
import { ASK_REASONS } from "@/lib/labels";
import { orderTotals } from "@/lib/order";
import { useDesk, useMe, type OpenOrder } from "@/lib/store";
import type { WorkingLine } from "@/lib/types";
import { PRICE_FIELD } from "./fields";
import { asWritten, atLines, whatIf, type LineView } from "./line-view";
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
  const reasons = useRef<HTMLFieldSetElement>(null);

  const clears = price !== null && price >= floorPrice;
  const atFloor = whatIf(view, { price: floorPrice, exception: undefined });
  const asked = whatIf(view, { price: price ?? floorPrice, exception: undefined });
  const missing = reason === OTHER && detail.trim() === "";
  const others = unasked(order).filter(({ id }) => id !== line.id);
  const more = together ? others : [];

  const submit = () => {
    setTried(true);
    if (price === null) return;
    if (!clears && reason === null) return reasons.current!.querySelector("input")!.focus();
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
      description={`${line.sku!.brand} ${line.sku!.mpn}, from "${asWritten(view.read)}"`}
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
        <Effect order={order} before={atFloor} after={asked} />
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
            <fieldset ref={reasons} aria-describedby={tried && reason === null ? "no-reason" : undefined}>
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
              {tried && reason === null ? (
                <p id="no-reason" role="alert" className="mt-1.5 flex items-start gap-1.5 text-small text-stop">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  {manager ? "Choose why this price is worth it." : `Choose a reason, so ${decider.name.split(" ")[0]} can decide.`}
                </p>
              ) : null}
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
