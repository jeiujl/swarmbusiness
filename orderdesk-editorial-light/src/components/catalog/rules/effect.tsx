"use client";

import clsx from "clsx";
import { Ban, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Progress } from "@/components/ui";
import { CATEGORY_BY_ID, TIER_LABEL } from "@/data/categories";
import { floorLabel, type FloorChange } from "@/lib/floors";
import { money, percent, plural, quantity, unitMoney } from "@/lib/format";
import { moneyIn, type Impact, type Shift } from "@/lib/impact";
import { useGoTo } from "@/lib/inbox";

export const placeName = ({ category, tier }: Pick<FloorChange, "category" | "tier">) =>
  `${CATEGORY_BY_ID[category].label}, ${TIER_LABEL[tier]}`;

/** How many prices, and the money in them. */
function Total({ shifts, words }: { shifts: Shift[]; words: string }) {
  if (shifts.length === 0) return <span className="text-ink-3">None</span>;
  const sum = moneyIn(shifts);
  return (
    <>
      <span className="font-medium">{plural(shifts.length, "price")}</span>
      <span className="block text-small text-ink-2">{sum > 0 ? `${money(sum)} ${words}` : "No money in it"}</span>
    </>
  );
}

function Row({ shift, stops }: { shift: Shift; stops: boolean }) {
  const goTo = useGoTo();
  const { href, docId, customer, item, qty, price, marginPct, floorPct } = shift;
  const Icon = stops ? Ban : CircleCheck;
  const look = "group/open min-w-0 flex-1 rounded-tag text-left touch:-my-0.5 touch:py-0.5";
  const words = (
    <>
      <span className="block truncate font-medium group-hover/open:text-carbon group-hover/open:underline">{customer}</span>
      <span className="block truncate text-small text-ink-2">
        {quantity(qty)} {item} at {unitMoney(price)}
      </span>
    </>
  );
  return (
    <li className="flex items-start gap-2 border-b border-line py-2 last:border-0">
      <Icon aria-hidden="true" className={clsx("mt-0.5 size-4 shrink-0", stops ? "text-stop" : "text-good")} />
      {href ? (
        <Link href={href} className={look}>
          {words}
        </Link>
      ) : (
        <button type="button" onClick={() => goTo(docId!)} className={look}>
          {words}
        </button>
      )}
      <span className="shrink-0 text-right">
        {shift.money > 0 ? money(shift.money) : "$0"}
        <span className="block text-small text-ink-2">
          {percent(marginPct)}, floor {floorLabel(floorPct)}
        </span>
      </span>
    </li>
  );
}

function Shifts({ title, impact }: { title: string; impact: Impact }) {
  const id = useId();
  const { stopped, passed } = impact;
  if (stopped.length + passed.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-5">
      <h4 id={id} className="border-b border-line pb-1.5 text-small font-semibold">
        {title}
      </h4>
      <ul>
        {stopped.map((shift) => (
          <Row key={shift.key} shift={shift} stops />
        ))}
        {passed.map((shift) => (
          <Row key={shift.key} shift={shift} stops={false} />
        ))}
      </ul>
    </section>
  );
}

/** "Breakers, Contract 22% instead of 19%", for the first few. */
function Changed({ changes }: { changes: FloorChange[] }) {
  const shown = changes.length > 4 ? changes.slice(0, 3) : changes;
  return (
    <ul className="mt-1 text-small text-ink-2">
      {shown.map((change) => (
        <li key={change.key}>
          {placeName(change)} at {floorLabel(change.to)} instead of {floorLabel(change.from)}
        </li>
      ))}
      {shown.length < changes.length ? <li>And {changes.length - shown.length} more</li> : null}
    </ul>
  );
}

/** What the floors being tried would do, on the desk now and in the weeks behind. */
export function Effect({
  changes,
  desk,
  reading,
  sold,
  days,
}: {
  changes: FloorChange[];
  /** Null while the open orders are still being read. */
  desk: Impact | null;
  reading: { done: number; of: number };
  sold: Impact;
  days: number;
}) {
  if (changes.length === 0) {
    return (
      <p className="text-pretty text-ink-2">
        Change a floor and see what it does to open orders, and what it would have done in the last {days} days. Nothing
        changes until you save.
      </p>
    );
  }
  const cell = (children: ReactNode) => <td className="py-2.5 pr-3 align-top">{children}</td>;
  return (
    <>
      <h3 className="font-semibold">With {changes.length === 1 ? "this floor" : `these ${changes.length} floors`}</h3>
      <Changed changes={changes} />
      <table className="mt-3 w-full table-fixed text-left">
        <thead className="text-small text-ink-3">
          <tr className="border-b border-line">
            <td className="w-26" />
            <th scope="col" className="pb-1.5 font-normal">
              Stopped
            </th>
            <th scope="col" className="pb-1.5 font-normal">
              Let through
            </th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-line">
            <th scope="row" className="py-2.5 pr-3 align-top font-normal">
              Open orders
            </th>
            {desk ? (
              <>
                {cell(<Total shifts={desk.stopped} words="under the floor" />)}
                {cell(<Total shifts={desk.passed} words="given up" />)}
              </>
            ) : (
              <td colSpan={2} className="py-2.5 align-middle">
                <Progress label="Open orders read" value={reading.done} max={reading.of} className="max-w-48" />
              </td>
            )}
          </tr>
          <tr className="border-b border-line">
            <th scope="row" className="py-2.5 pr-3 align-top font-normal">
              Last {days} days
            </th>
            {cell(<Total shifts={sold.stopped} words="under the floor" />)}
            {cell(<Total shifts={sold.passed} words="given up" />)}
          </tr>
        </tbody>
      </table>
      {desk ? <Shifts title="On open orders" impact={desk} /> : null}
      <Shifts title={`On quotes of the last ${days} days`} impact={sold} />
    </>
  );
}
