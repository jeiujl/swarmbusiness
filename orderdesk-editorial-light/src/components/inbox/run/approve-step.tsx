"use client";

import clsx from "clsx";
import { ChevronRight, CircleAlert } from "lucide-react";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { remarksOf } from "@/components/order/remarks";
import { Landing, Step } from "@/components/shell/task";
import { Button, Checkbox, KeyHint, LinkButton, Quoted, Td, Th } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { money, percent, plural, quantity, unitMoney } from "@/lib/format";
import { useGoTo, type Attention } from "@/lib/inbox";
import { accountName } from "@/lib/inbox-filters";
import { isUnclear, noMatchOf } from "@/lib/no-match";
import { withoutItem } from "@/lib/order";
import { useMe, useQuotes, type OpenOrder } from "@/lib/store";
import type { WorkingLine } from "@/lib/types";
import { heldBack, isGoing, type RunQuestion, type Sorted } from "./questions";
import { approve, showOpen, tick, useSession } from "./session";

const idOf = (open: OpenOrder) => open.doc.id;
const sum = (orders: OpenOrder[], of: (open: OpenOrder) => number) => orders.reduce((total, open) => total + of(open), 0);
const nameOf = (open: OpenOrder) => accountName({ doc: open.doc, open });

/** What was done to a line, when it is not simply what they asked for. */
function noteOn(line: WorkingLine): string | null {
  if (line.sourced) return "Special order";
  if (line.recovered > 0) return `Held, keeps ${money(line.recovered)}`;
  if (line.substituted) return "Substitute";
  if (line.stock && line.stock.short > 0) return `${quantity(line.stock.short)} ship later`;
  return null;
}

function whyNothing({ order }: OpenOrder): string {
  if (order.lines.every(({ removed }) => removed)) return "Every line is left off";
  const lines = withoutItem(order);
  if (lines.some((line) => noMatchOf(line) === "unread")) return "We could not read what they sent";
  return lines.some(isUnclear) ? "They did not say which item" : "Nothing in it that we carry";
}

/** Lines the quote goes out without a price for: "2 to source, 1 to ask about". */
function unpriced(open: OpenOrder): string | null {
  const lines = withoutItem(open.order);
  const unclear = lines.filter(isUnclear).length;
  const words = [
    lines.length > unclear && `${lines.length - unclear} to source`,
    unclear > 0 && `${unclear} to ask about`,
  ].filter(Boolean);
  return words.length > 0 ? words.join(", ") : null;
}

function Lines({ open }: { open: OpenOrder }) {
  return (
    <ul className="divide-y divide-line">
      {open.order.lines
        .filter((line) => !line.removed)
        .map((line) => (
          <li key={line.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-1.5 text-small">
            <span className="text-right text-ink-2">{line.sku ? quantity(line.qty) : null}</span>
            {line.sku ? (
              <span title={`${line.sku.mpn} ${line.sku.description}`} className="truncate @max-[40rem]:whitespace-normal">
                <span className="font-medium">{line.sku.mpn}</span>{" "}
                <span className="text-ink-2">{line.sku.description}</span>
              </span>
            ) : (
              <span title={line.source.text} className="truncate @max-[40rem]:whitespace-normal">
                <Quoted>{line.source.text}</Quoted>{" "}
                <span className="text-ink-2">
                  {noMatchOf(line) === "unread"
                    ? "The quote asks them what it says."
                    : isUnclear(line)
                      ? "The quote asks them what this is."
                      : "The quote says we do not stock it."}
                </span>
              </span>
            )}
            <span className="flex items-baseline gap-4 text-right">
              <span className="text-good">{noteOn(line)}</span>
              {line.sku ? <span className="w-20">{money(line.extended)}</span> : null}
            </span>
          </li>
        ))}
    </ul>
  );
}

/** What to know before it goes out: why it is held back, and what else they wrote. */
function BeforeItGoes({ open, attention }: { open: OpenOrder; attention: Attention | null }) {
  const wrote = remarksOf(open).map(({ start, end }) => open.doc.text.slice(start, end).replace(/\s+/g, " ").trim());
  if (!attention && wrote.length === 0) return null;
  return (
    <div className="-mt-1 flex flex-col gap-0.5 pb-2 pl-5.5 text-small">
      {attention ? (
        <p className="flex items-start gap-1.5 text-pretty text-ink-2">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-check" />
          <span>
            <span className="font-medium text-check">{attention.label}.</span> {attention.detail}
          </span>
        </p>
      ) : null}
      {wrote.length > 0 ? (
        <p title={wrote.join("\n")} className="truncate text-ink-3 @max-[40rem]:line-clamp-2 @max-[40rem]:whitespace-normal">
          Also wrote:{" "}
          {wrote.map((words, i) => (
            <Quoted key={i} className="not-first:ml-3">
              {words}
            </Quoted>
          ))}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A cell that spans columns which are hidden makes room for them all the same.
 * So the lines get a row for each number of columns there can be, and one shows.
 */
const LINES_AT = [
  { span: 5, className: "@max-[52rem]:hidden" },
  { span: 3, className: "hidden @max-[52rem]:table-row @max-[40rem]:hidden" },
  { span: 2, className: "hidden @max-[40rem]:table-row" },
];

function Ready({ open, out, attention }: { open: OpenOrder; out: boolean; attention: Attention | null }) {
  const [shown, setShown] = useState(false);
  const { totals } = open.order;
  const id = idOf(open);
  const missing = unpriced(open);
  return (
    <Fragment>
      <tr className={clsx(out && "text-ink-3")}>
        <Td>
          <Checkbox
            hideLabel
            label={`Approve ${nameOf(open)}, ${open.doc.title}`}
            checked={!out}
            onChange={() => tick([id], out)}
            className="align-middle"
          />
        </Td>
        <Td>
          <button
            type="button"
            aria-expanded={shown}
            onClick={() => setShown(!shown)}
            className="flex w-full min-w-0 items-center gap-1.5 rounded-tag py-2 text-left touch:min-h-10"
          >
            <ChevronRight aria-hidden="true" className={clsx("size-4 shrink-0 text-ink-3 transition-transform", shown && "rotate-90")} />
            <span className="min-w-0 truncate @max-[40rem]:whitespace-normal" title={open.doc.title}>
              <span className={clsx("font-medium", out && "text-ink-3")}>{nameOf(open)}</span>{" "}
              <Quoted
                className={clsx("ml-1.5 @max-[40rem]:ml-0 @max-[40rem]:line-clamp-2", out && "text-ink-3!")}
              >
                {open.doc.title}
              </Quoted>
              <span className="hidden text-small text-ink-2 @max-[52rem]:block">
                {plural(totals.lines, "line")}, {percent(totals.marginPct)} margin{missing ? `, ${missing}` : null}
              </span>
            </span>
          </button>
          <BeforeItGoes open={open} attention={attention} />
        </Td>
        <Td align="right" className="@max-[52rem]:hidden">
          {plural(totals.lines, "line")}
          {missing ? <span className="block text-small text-ink-3">{missing}</span> : null}
        </Td>
        <Td align="right" className="@max-[52rem]:hidden">
          {percent(totals.marginPct)}
        </Td>
        <Td align="right" className="@max-[40rem]:hidden">
          {totals.recovered > 0 ? <span className={clsx(!out && "text-good")}>{money(totals.recovered)}</span> : <span className="text-ink-3">None</span>}
        </Td>
        <Td align="right" className="font-medium">
          {money(totals.total)}
        </Td>
      </tr>
      {shown
        ? LINES_AT.map(({ span, className }) => (
            <tr key={span} className={className}>
              <td />
              <td colSpan={span} className="border-b border-line bg-desk py-2 pr-4 pl-2">
                <Lines open={open} />
              </td>
            </tr>
          ))
        : null}
    </Fragment>
  );
}

/** Orders that are not going out now, with the reason and the way on. */
function Rest({ title, orders, detail, action }: { title: string; orders: OpenOrder[]; detail: (open: OpenOrder) => ReactNode; action: (open: OpenOrder) => ReactNode }) {
  if (orders.length === 0) return null;
  return (
    <section className="mt-10">
      <h3 className="font-semibold">
        {title} <span className="font-normal text-ink-3">{orders.length}</span>
      </h3>
      <ul className="mt-2 border-t border-line">
        {orders.map((open) => (
          <li key={idOf(open)} className="flex min-h-12 items-center gap-4 border-b border-line px-4 py-1.5">
            <p title={open.doc.title} className="min-w-0 flex-1 truncate">
              <span className="font-medium">{nameOf(open)}</span> <Quoted className="ml-1">{open.doc.title}</Quoted>
            </p>
            <p className="text-ink-2 @max-[52rem]:hidden">{detail(open)}</p>
            {action(open)}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The orders that can go out, all in one press. */
export function ApproveStep({ list, sorted }: { list: RunQuestion[]; sorted: Sorted }) {
  const me = useMe();
  const goTo = useGoTo();
  const ticks = useSession((s) => s.ticks);
  const quotes = useQuotes();
  const { ready, waiting, open, nothing } = sorted;
  const going = useMemo(() => ready.filter((order) => isGoing(order, ticks, list, quotes)), [ready, ticks, list, quotes]);
  const total = sum(going, ({ order }) => order.totals.total);
  const subtotal = sum(going, ({ order }) => order.totals.subtotal);
  const cost = sum(going, ({ order }) => order.totals.cost);
  const kept = sum(going, ({ order }) => order.totals.recovered);
  const label = `Approve ${plural(going.length, "order")}`;
  const all = going.length === ready.length;
  const held = ready.filter((order) => heldBack(order, list, quotes) && !isGoing(order, ticks, list, quotes)).length;

  useCommands(
    useMemo(
      (): Command[] => [
        {
          id: "run.next-step",
          label,
          group: "Morning run",
          keys: "mod+enter",
          disabled: going.length === 0 ? "No order is ticked" : undefined,
          run: () => void approve(going.map(idOf)),
        },
      ],
      [label, going],
    ),
  );

  const openIt = (order: OpenOrder) => (
    <Button size="sm" onClick={() => goTo(idOf(order))}>
      Open
    </Button>
  );

  return (
    <Step
      status={
        going.length > 0 ? (
          <p>
            <span className="font-medium text-ink">{money(total)}</span>, {percent(subtotal > 0 ? (subtotal - cost) / subtotal : 0)} margin
          </p>
        ) : null
      }
      actions={
        <Button variant="primary" disabled={going.length === 0} onClick={() => approve(going.map(idOf))}>
          {label}
          <KeyHint keys="mod+enter" onInk />
        </Button>
      }
    >
      <div className="@container mx-auto w-full max-w-[72rem] px-6 pt-10 pb-12 max-sm:px-4 max-sm:pt-6">
        <Landing>
          {ready.length === 0 ? "No order is ready yet" : `${plural(ready.length, "order")} ready to go out`}
        </Landing>
        <p className="mt-1.5 max-w-[68ch] text-pretty text-ink-2">
          {ready.length === 0
            ? "Answer what is open below, and they come here."
            : kept > 0
              ? `Approving files a quote for each. Together they keep ${money(kept)} that their asking prices would have given away.`
              : "Approving files a quote for each. Nothing is sent to a customer yet."}
          {held > 0 ? ` ${held} ${held === 1 ? "is" : "are"} not ticked, for the reason below ${held === 1 ? "it" : "each"}.` : null}
        </p>
        {ready.length > 0 ? (
          <table aria-label="Orders ready to approve" className="mt-6 w-full table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                <th scope="col" className="h-9 w-12 border-b border-line pl-4 text-left">
                  <Checkbox
                    hideLabel
                    label="Approve all of them"
                    className="align-middle"
                    checked={all}
                    indeterminate={!all && going.length > 0}
                    onChange={() => tick(ready.map(idOf), !all)}
                  />
                </th>
                <Th>Request</Th>
                <Th align="right" className="w-36 @max-[52rem]:hidden">Lines</Th>
                <Th align="right" className="w-24 @max-[52rem]:hidden">Margin</Th>
                <Th align="right" className="w-28 @max-[40rem]:hidden">Kept</Th>
                <Th align="right" className="w-36 @max-[40rem]:w-28">Total</Th>
              </tr>
            </thead>
            <tbody>
              {ready.map((order) => (
                <Ready
                  key={idOf(order)}
                  open={order}
                  out={!isGoing(order, ticks, list, quotes)}
                  attention={heldBack(order, list, quotes)}
                />
              ))}
            </tbody>
          </table>
        ) : null}

        <Rest
          title="Still open"
          orders={open}
          detail={({ readiness }) =>
            readiness.kind === "look"
              ? `${plural(readiness.lineIds.length, "line")} to check`
              : readiness.kind === "fixes"
                ? `${plural(readiness.count, "line")} to settle`
                : null
          }
          action={(order) => (
            <Button size="sm" onClick={() => showOpen(idOf(order))}>
              Answer
            </Button>
          )}
        />
        <Rest
          title="Waiting on a manager"
          orders={waiting}
          detail={({ readiness, order }) => {
            const line = readiness.kind === "waiting" ? order.lines.find(({ id }) => id === readiness.lineIds[0]) : null;
            return line?.sku ? `${unitMoney(line.unitPrice)} for ${line.sku.mpn}` : null;
          }}
          action={(order) =>
            me.role === "manager" ? (
              <Button size="sm" onClick={() => showOpen(idOf(order))}>
                Answer
              </Button>
            ) : (
              <LinkButton size="sm" href="/approvals">
                See it in Approvals
              </LinkButton>
            )
          }
        />
        <Rest
          title="Nothing to quote"
          orders={nothing}
          detail={whyNothing}
          action={openIt}
        />
      </div>
    </Step>
  );
}
