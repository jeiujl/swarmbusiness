import { FREIGHT } from "@/data/company";
import { money, moneyWhole } from "@/lib/format";
import { wayOf, type Way } from "@/lib/order-details";
import { needsStandIn } from "@/lib/stock";
import type { EngineResult, WorkingOrder } from "@/lib/types";
import { atLines } from "./line-view";

/** What a change to the details of an order does, in words, before it is saved. */

/** An order together with the header it comes from. */
export interface Drafted {
  result: Pick<EngineResult, "header">;
  order: WorkingOrder;
}

const FOR: Record<Exclude<Way, "will-call">, string> = { truck: "our truck", courier: "the courier" };

const starting = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** "Takes the $65.00 courier off. The total goes from $171.30 to $106.30." Null when the bill stays as it is. */
export function billNote(before: Drafted, after: Drafted): string | null {
  const [was, now] = [before.order.totals, after.order.totals];
  if (was.total === now.total) return null;
  const [from, to] = [wayOf(before.result.header), wayOf(after.result.header)];
  const total = `The total goes from ${money(was.total)} to ${money(now.total)}.`;
  if (now.freight === 0) {
    return `Takes the ${money(was.freight)} ${from === "courier" ? "courier" : "for our truck"} off. ${total}`;
  }
  const name = FOR[to as keyof typeof FOR];
  return was.freight === 0
    ? `Puts ${money(now.freight)} on for ${name}. ${total}`
    : `${starting(name)} is ${money(now.freight)}, ${FOR[from as keyof typeof FOR]} was ${money(was.freight)}. ${total}`;
}

const lateOn = ({ lines }: WorkingOrder): Set<number> =>
  new Set(lines.flatMap(({ removed, stock }, i) => (!removed && stock && needsStandIn(stock) ? [i + 1] : [])));

/** "Lines 1 and 3 do not make it by then." Null when another day changes nothing for any line. */
export function dayNote(before: WorkingOrder, after: WorkingOrder): string | null {
  const [was, now] = [lateOn(before), lateOn(after)];
  const late = [...now].filter((n) => !was.has(n));
  const saved = [...was].filter((n) => !now.has(n));
  const say = (at: number[], one: string, many: string) =>
    at.length > 0 ? `${starting(atLines(at))} ${at.length === 1 ? one : many}` : null;
  return (
    [say(late, "does not make it by then.", "do not make it by then."), say(saved, "makes it in time.", "make it in time.")]
      .filter(Boolean)
      .join(" ") || null
  );
}

/** What each way costs on this order, and what it means. */
export const wayHint = (way: Way, { totals: { subtotal } }: WorkingOrder, city: string): string => {
  const free = `no charge from ${moneyWhole(FREIGHT.freeOver)} on`;
  switch (way) {
    case "truck":
      return subtotal >= FREIGHT.freeOver ? starting(free) : `${money(FREIGHT.truck)}, ${free}`;
    case "courier":
      return money(FREIGHT.rush);
    case "will-call":
      return `They pick it up in ${city}, no charge`;
  }
};
