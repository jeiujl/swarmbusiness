"use client";

import { useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { OrderLink } from "@/components/shell/order-link";
import { Landing, Step, StepBody } from "@/components/shell/task";
import { Button, Change, KeyHint, LinkButton, Progress, Quoted } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { count, money, moneyWhole, percent, plural, quantity, unitMoney } from "@/lib/format";
import { impactOfCosts, type CostImpact, type MovedLine } from "@/lib/impact";
import { openIds, runHref } from "@/lib/inbox";
import { accountName } from "@/lib/inbox-filters";
import type { PriceRow } from "@/lib/price-file";
import { costsDiffer } from "@/lib/price-list";
import { useOpenOrders } from "@/lib/reading";
import { useDesk, useMe, type OpenOrder } from "@/lib/store";
import { startOver, takeBack, type Outcome } from "./session";

/** The lines of one order each under its account, the order with the most at stake first. */
function byOrder(lines: MovedLine[]): MovedLine[][] {
  const orders = new Map<string, MovedLine[]>();
  for (const entry of lines) {
    const { id } = entry.open.doc;
    orders.set(id, [...(orders.get(id) ?? []), entry]);
  }
  const stake = (entries: MovedLine[]) => entries.reduce((sum, { short }) => sum + Math.max(0, short), 0);
  return [...orders.values()].sort((a, b) => stake(b) - stake(a));
}

const Account = ({ open }: { open: OpenOrder }) => (
  <OrderLink
    doc={open.doc}
    className="rounded-tag text-left font-medium hover:text-carbon hover:underline touch:-my-2.5 touch:inline-block touch:py-2.5"
  >
    {accountName({ doc: open.doc, open })}
  </OrderLink>
);

/** Lines on open orders, with what the new costs did to each. */
function Lines({ label, lines, children }: { label: string; lines: MovedLine[]; children: (entry: MovedLine) => ReactNode }) {
  return (
    <ul aria-label={label} className="mt-2 border-t border-line">
      {byOrder(lines).map((entries) => (
        <li
          key={entries[0].open.doc.id}
          className="grid gap-x-8 gap-y-1 border-b border-line py-3 @min-[48rem]:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]"
        >
          <p>
            <Account open={entries[0].open} />
            <Quoted title={entries[0].open.doc.title} className="block truncate text-small">
              {entries[0].open.doc.title}
            </Quoted>
          </p>
          <ul className="flex flex-col gap-2.5 @max-[48rem]:mt-1.5">
            {entries.map((entry) => (
              <li key={entry.key} className="flex flex-wrap items-baseline justify-between gap-x-6">
                <p className="min-w-0 truncate">
                  <span className="text-ink-2">{quantity(entry.line.qty)}</span>{" "}
                  <span className="font-medium">{entry.line.sku!.mpn}</span>{" "}
                  <span className="text-ink-2">at {unitMoney(entry.line.unitPrice)}</span>
                </p>
                {children(entry)}
                {entry.lapsed ? <p className="basis-full text-small text-pretty text-check">{entry.lapsed}</p> : null}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

const orderCount = (lines: MovedLine[]) => new Set(lines.map(({ open }) => open.doc.id)).size;

/** "12 open orders have an item whose cost moved. Together they cost us $312 more than before." */
function costWords({ orders, cost }: CostImpact): string {
  if (orders === 0) return "None of the items on open orders has a new cost.";
  const have = `${plural(orders, "open order")} ${orders === 1 ? "has" : "have"} an item with a new cost.`;
  if (Math.abs(cost) < 1) return `${have} All in all they cost us the same.`;
  return `${have} ${orders === 1 ? "It costs" : "Together they cost"} us ${moneyWhole(Math.abs(cost))} ${cost > 0 ? "more" : "less"} than before.`;
}

function Effects({ impact }: { impact: CostImpact }) {
  const { stopped, freed, found } = impact;
  const orders = orderCount(stopped);
  return (
    <>
      <p className="mt-1.5 max-w-[72ch] text-pretty text-ink-2">
        {costWords(impact)}
        {freed > 0 ? ` ${plural(freed, "line")} that ${freed === 1 ? "was" : "were"} under the floor now ${freed === 1 ? "clears" : "clear"} it.` : null}
      </p>
      {stopped.length > 0 ? (
        <section className="mt-8">
          <h3 className="font-semibold">
            {plural(orders, "open order")} now {orders === 1 ? "has" : "have"} a price under the floor
          </h3>
          <Lines label="Prices under the floor" lines={stopped}>
            {({ was, short, line }) => (
              <div className="flex flex-wrap items-baseline justify-end gap-x-6 text-right">
                <Change from={percent(was)} to={percent(line.marginPct)} />
                <span className="text-small text-ink-2 @min-[48rem]:min-w-48">
                  Floor {percent(line.price!.floorPct)}, {money(short)} short
                </span>
              </div>
            )}
          </Lines>
        </section>
      ) : null}
      {found.length > 0 ? (
        <section className="mt-8">
          <h3 className="font-semibold">
            {found.length === 1 ? "One line had no item before and has one now" : `${count(found.length)} lines had no item before and have one now`}
          </h3>
          <Lines label="Items found" lines={found}>
            {({ line }) => (
              <p>
                {money(line.extended)} <span className="text-small text-ink-2">at {percent(line.marginPct)} margin</span>
              </p>
            )}
          </Lines>
        </section>
      ) : null}
    </>
  );
}

/** What the new costs did to the work on the desk. */
export function DoneStep({ outcome: { list, before, kept }, rows }: { outcome: Outcome; rows: PriceRow[] }) {
  const router = useRouter();
  const docs = useDesk((s) => s.docs);
  const work = useDesk((s) => s.work);
  const ids = useMemo(() => openIds({ docs, work }), [docs, work]);
  const orders = useOpenOrders(ids);
  const read = orders.filter((open) => open !== null).length;
  const reading = read < ids.length;
  const impact = useMemo(() => (reading ? null : impactOfCosts(before, orders)), [reading, before, orders]);

  // Taking the file back moves the costs again.
  const mayUndo = useMe().role === "manager" || !costsDiffer(list.book, list.before);

  const toRun = useMemo(() => [...new Set(impact?.stopped.map(({ open }) => open.doc.id))], [impact]);
  const label = toRun.length > 0 ? `Go through ${toRun.length === 1 ? "that order" : `those ${count(toRun.length)} orders`}` : "See the catalog";
  const next = useMemo(
    () => () => {
      router.push(toRun.length > 0 ? runHref(toRun) : "/catalog");
      startOver();
    },
    [router, toRun],
  );
  useCommands(
    useMemo(
      (): Command[] => [
        { id: "import.next-step", label, group: "Price file", keys: "mod+enter", disabled: reading ? "Still reading" : undefined, run: next },
        {
          id: "import.undo",
          label: "Undo the import",
          group: "Price file",
          disabled: mayUndo ? undefined : "Only a manager can change costs",
          run: takeBack,
        },
      ],
      [label, reading, next, mayUndo],
    ),
  );

  const done = [
    list.changed > 0 ? `${plural(list.changed, "item")} updated` : null,
    list.added > 0 ? (list.changed > 0 ? `${count(list.added)} added` : `${plural(list.added, "item")} added`) : null,
  ].filter(Boolean);
  const leftOut = rows.filter(({ kind }) => kind === "rejected").length;

  return (
    <Step
      status={
        // One line at every width, so the bar keeps its height when the buttons change.
        <p className="max-sm:text-small">
          {kept ? "The new costs stay in this browser." : "Too long to keep: the old costs come back when you close this tab."}
        </p>
      }
      actions={
        <>
          {mayUndo ? (
            <Button variant="quiet" onClick={takeBack}>
              Undo
            </Button>
          ) : null}
          {toRun.length > 0 ? (
            <LinkButton href="/catalog" onClick={startOver} className="max-lg:hidden">
              See the catalog
            </LinkButton>
          ) : null}
          <Button variant="primary" disabled={reading} onClick={next}>
            {label}
            <KeyHint keys="mod+enter" onInk />
          </Button>
        </>
      }
    >
      <StepBody>
        <Landing>{done.join(", ")}</Landing>
        {impact ? (
          <>
            <Effects impact={impact} />
            <p className="mt-8 max-w-[72ch] text-pretty text-ink-2">
              Quotes on file keep the costs they were filed with.
              {leftOut > 0 ? ` ${plural(leftOut, "row")} of ${list.name} could not be read and changed nothing.` : null}
            </p>
          </>
        ) : (
          <div className="mt-3 max-w-md" role="status">
            <p className="text-ink-2">Pricing {plural(ids.length, "open order")} from the new costs</p>
            <Progress label="Open orders priced" value={read} max={ids.length} className="mt-3" />
          </div>
        )}
      </StepBody>
    </Step>
  );
}
