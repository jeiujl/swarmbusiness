"use client";

import clsx from "clsx";
import { useRef, useState } from "react";
import { needLabel } from "@/components/inbox/words";
import { PRICE_FIELD } from "@/components/order/fields";
import { ItemName } from "@/components/order/item-name";
import { MarginMoved } from "@/components/order/margin-moved";
import { OrderLink } from "@/components/shell/order-link";
import { Button, buttonClass, Change, Fact, Facts, Field, KeyHint, NumberInput, Popover, toast } from "@/components/ui";
import { TIER_LABEL } from "@/data/categories";
import { accountFor, allowedPrice, askAt, askedBefore, type Ask } from "@/lib/asks";
import { money, percent, plural, quantity, receivedLabel, unitMoney } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { accountName } from "@/lib/inbox-filters";
import { priceBefore } from "@/lib/order";
import { roundCents, roundPrice } from "@/lib/pricing";
import { useMe } from "@/lib/store";
import { useTyped } from "@/lib/typed";
import { PriceLadder } from "./price-ladder";

export const accountOf = (ask: Ask): string => accountFor(ask)?.name ?? accountName({ doc: ask.open.doc, open: ask.open });

/** Halfway in whole cents, unless the two are less than that apart. */
function halfway(from: number, to: number): number {
  const cents = roundCents((from + to) / 2);
  return cents > from && cents < to ? cents : roundPrice((from + to) / 2);
}

/** What came of an answered ask: "Approved $7.60", "Declined". */
export function outcomeOf({ exception }: Ask): string {
  const allowed = allowedPrice(exception);
  return allowed === null ? "Declined" : `Approved ${unitMoney(allowed)}`;
}

/** How often this account has asked, and what came of it. */
function AskedBefore({ ask, asks }: { ask: Ask; asks: Ask[] }) {
  const now = useNow();
  const requests = askedBefore(asks, ask);
  if (requests.length === 0) return <>Never</>;
  const approved = requests.filter((request) => request.some(({ exception }) => exception.status === "approved")).length;
  return (
    <Popover
      label="Earlier asks from this account"
      align="end"
      bare
      className="rounded-tag text-carbon hover:underline touch:-my-2.5 touch:py-2.5"
      panelClassName="w-96! p-0!"
      trigger={
        <>
          {plural(requests.length, "time")}, {approved === 0 ? "none" : approved} approved
        </>
      }
    >
      {() => (
        <ul className="divide-y divide-line">
          {requests.map((request) => (
            <li key={request[0].docId} className="space-y-2 px-4 py-3">
              {request.map((each, i) => (
                <div key={each.id}>
                  <p className="flex justify-between gap-4">
                    <span className="font-medium">
                      {each.seen.sku.mpn} at {unitMoney(each.exception.price)}
                    </span>
                    {i === 0 && now ? <span className="text-small text-ink-3">{receivedLabel(each.exception.askedAt, now)}</span> : null}
                  </p>
                  <p className="mt-0.5 text-small text-ink-2">
                    {each.exception.status === "waiting" ? "Still waiting" : `${outcomeOf(each)} by ${each.exception.decidedBy}`}
                    {each.exception.note ? `. ${each.exception.note}` : null}
                  </p>
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </Popover>
  );
}

/** Prices typed for an ask and not approved yet. A yes is a decision, so leaving the field never gives one. */
const drafts = new Map<string, number>();
const draftOf = ({ id, exception }: Ask) => `${id} ${exception.askedAt}`;

/** A price between what was asked and the floor is the usual answer, so it starts halfway. */
function OtherPrice({
  ask,
  draft,
  onDraft,
  onApprove,
}: {
  ask: Ask;
  draft: number | null;
  /** Called as the field goes away with a price nobody approved. */
  onDraft: (price: number) => void;
  onApprove: (price: number) => void;
}) {
  const { exception, line } = ask;
  const floor = line.price!.floorPrice;
  const start = draft ?? halfway(exception.price, floor);
  const [price, setPrice] = useState<number | null>(start);
  const isDone = useRef(false);
  /** What stands in the field, letter by letter. */
  const letters = useRef("");
  const keep = () => {
    if (isDone.current || price === start) return;
    isDone.current = true;
    if (price !== null) return onDraft(price);
    const wrong = letters.current.trim();
    if (wrong) toast({ title: `“${wrong}” is not a price`, body: `${line.sku!.mpn} still waits for an answer.`, tone: "check" });
  };
  useTyped({ save: () => true, keep });
  const at = price === null ? null : askAt(ask, price);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (price === null) return;
        isDone.current = true;
        onApprove(price);
      }}
    >
      <Field label="Approve at" hint={`They asked for ${unitMoney(exception.price)}. Our floor is ${unitMoney(floor)}.`}>
        {(id, aria) => (
          <NumberInput
            id={id}
            {...aria}
            data-autofocus
            value={price}
            onChange={setPrice}
            onInput={(event) => (letters.current = event.currentTarget.value)}
            keepWrong
            {...PRICE_FIELD}
          />
        )}
      </Field>
      {at ? (
        <Facts layout="list" className="border-y border-line">
          <Fact label="Margin on the line">{percent(at.line.marginPct)}</Fact>
          <Fact label="Margin on the order">{percent(at.orderMarginPct)}</Fact>
          <Fact label="Given up against the floor">{money(at.givenUp)}</Fact>
        </Facts>
      ) : null}
      <Button type="submit" variant="primary" disabled={price === null}>
        {price === null ? "Approve" : `Approve ${unitMoney(price)}`}
      </Button>
    </form>
  );
}

function Figures({ ask, asks }: { ask: Ask; asks: Ask[] }) {
  const now = useNow();
  const { line, open, exception } = ask;
  const { cost, floorPrice, floorPct } = line.price!;
  const asked = askAt(ask, exception.price);
  const held = askAt(ask, floorPrice);
  const was = priceBefore(line, exception);
  const before = was === undefined ? null : askAt(ask, was);
  const need = now ? needLabel(open, now) : null;
  const { customer, tier } = open.order;
  return (
    <Facts layout="list" className="self-start border-y border-line">
      <Fact label="Account">
        {accountOf(ask)}
        <span className="block text-small text-ink-2">{customer ? `${TIER_LABEL[tier]} pricing` : "No account on file"}</span>
      </Fact>
      <Fact label="Quantity">
        {quantity(line.qty)} {line.sku!.uom}
      </Fact>
      <Fact label="Given up against the floor">
        <span className="font-medium">{money(asked.givenUp)}</span>
      </Fact>
      {exception.price < cost ? (
        <Fact label="Lost on every one">
          <span className="font-medium text-stop">{unitMoney(cost - exception.price)}</span>
        </Fact>
      ) : null}
      <Fact label="Margin on the line">
        {before ? <Change from={percent(before.line.marginPct)} to={percent(asked.line.marginPct)} /> : percent(asked.line.marginPct)}
        <span className="text-ink-2">, floor {percent(floorPct)}</span>
      </Fact>
      <Fact label="Margin on the order">
        <MarginMoved was={before && before.orderMarginPct} now={asked.orderMarginPct} atFloor={held.orderMarginPct} />
      </Fact>
      {need ? (
        <Fact label="They need it">
          <span className={clsx(need.late && "text-stop")}>{need.words}</span>
        </Fact>
      ) : null}
      {customer ? (
        <Fact label="Asked before">
          <AskedBefore ask={ask} asks={asks} />
        </Fact>
      ) : null}
    </Facts>
  );
}

/**
 * A button is as wide without its key as with it. Focus marks an ask as soon as
 * the mouse goes down, and a button that moved then would lose the click.
 */
const ROOM_FOR_KEY = "px-7! touch:px-3.5!";

/** One price waiting for a manager, with what there is to weigh and the ways to answer. */
export function AskItem({
  ask,
  asks,
  current,
  itemProps,
  onApprove,
  onDecline,
  onWithdraw,
}: {
  ask: Ask;
  /** Every ask on file, to look back on. */
  asks: Ask[];
  /** The keyboard answers this one. */
  current: boolean;
  itemProps: { "data-list-item": string; onFocus: () => void };
  onApprove: (ask: Ask, price?: number) => void;
  onDecline: (ask: Ask) => void;
  onWithdraw: (ask: Ask, hold: number) => void;
}) {
  const me = useMe();
  const now = useNow();
  const { line, open, exception } = ask;
  const { sku, price } = line;
  const paid = open.ctx.customer?.lastPaid[sku!.id]?.price;
  const manager = me.role === "manager";
  const mine = exception.askedBy === me.name;
  const [draft, setDraft] = useState(() => drafts.get(draftOf(ask)) ?? null);

  return (
    <li
      data-ask={ask.id}
      // Whatever you use in here, the keys answer this one from then on.
      onFocus={itemProps.onFocus}
      className={clsx(
        "relative grid grid-cols-[minmax(0,1fr)_21rem] gap-x-14 gap-y-6 border-b border-line py-8 @max-[56rem]:grid-cols-1",
        current && "before:absolute before:inset-y-8 before:-left-5 before:w-0.5 before:rounded-full before:bg-carbon",
      )}
    >
      <div className="min-w-0">
        <h2 className="text-heading font-semibold text-pretty">
          <OrderLink
            doc={open.doc}
            data-list-item={ask.id}
            className="rounded-tag text-left text-pretty hover:text-carbon touch:-my-2 touch:inline-block touch:py-2"
          >
            {mine ? "You ask" : `${exception.askedBy} asks`} to sell {sku!.mpn} at {unitMoney(exception.price)}
          </OrderLink>
        </h2>
        <p className="mt-1">
          <ItemName item={sku!} wrap />
        </p>
        <p className="mt-3 max-w-[60ch] text-pretty text-ink-2">
          “{exception.reason}”
          {now ? <span className="ml-1.5 text-small whitespace-nowrap text-ink-3">{receivedLabel(exception.askedAt, now)}</span> : null}
        </p>
        <PriceLadder price={price!} asked={exception.price} askedLabel="Asked" lastPaid={paid} className="mt-6 max-w-[44rem]" />
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {manager ? (
            <>
              <Button
                variant={current ? "primary" : "secondary"}
                className={current ? "border border-transparent" : ROOM_FOR_KEY}
                onClick={() => onApprove(ask)}
              >
                Approve {unitMoney(exception.price)}
                {current ? <KeyHint keys="y" onInk /> : null}
              </Button>
              <Popover
                label="Approve another price"
                className={current ? undefined : ROOM_FOR_KEY}
                panelClassName="p-4"
                trigger={
                  <>
                    Another price{draft === null ? null : `, ${unitMoney(draft)}`}
                    {current ? <KeyHint keys="p" /> : null}
                  </>
                }
              >
                {(close) => (
                  <OtherPrice
                    ask={ask}
                    draft={draft}
                    onDraft={(price) => {
                      drafts.set(draftOf(ask), price);
                      setDraft(price);
                    }}
                    onApprove={(at) => {
                      drafts.delete(draftOf(ask));
                      setDraft(null);
                      close();
                      onApprove(ask, at);
                    }}
                  />
                )}
              </Popover>
              <Button className={current ? undefined : ROOM_FOR_KEY} onClick={() => onDecline(ask)}>
                Decline
                {current ? <KeyHint keys="d" /> : null}
              </Button>
            </>
          ) : mine ? (
            <Button onClick={() => onWithdraw(ask, price!.recommended)}>
              Sell at {unitMoney(price!.recommended)} instead
            </Button>
          ) : null}
          <OrderLink doc={open.doc} className={buttonClass(manager || mine ? "quiet" : "secondary")}>
            Open the order
          </OrderLink>
        </div>
      </div>
      <Figures ask={ask} asks={asks} />
    </li>
  );
}
