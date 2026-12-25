import type { CallOrder } from "@/lib/call-log";
import type { SelectOption } from "@/components/ui/inputs";

/** The orders worth offering where there are no headings to press. */
const ORDERS: Readonly<Record<string, { order: CallOrder; label: string }>> = {
  newest: { order: { column: "when", direction: "desc" }, label: "Newest first" },
  oldest: { order: { column: "when", direction: "asc" }, label: "Oldest first" },
  value: { order: { column: "value", direction: "desc" }, label: "Most valuable first" },
  slowest: { order: { column: "textBack", direction: "desc" }, label: "Slowest text first" },
  caller: { order: { column: "caller", direction: "asc" }, label: "Caller, A to Z" },
};

/** An order picked in the wide table and carried over to a narrow window. */
const OTHER = "other";

const same = (a: CallOrder, b: CallOrder) => a.column === b.column && a.direction === b.direction;

export function orderKey(order: CallOrder): string {
  return Object.keys(ORDERS).find((key) => same(ORDERS[key]?.order ?? order, order)) ?? OTHER;
}

export function orderFrom(key: string): CallOrder {
  return ORDERS[key]?.order ?? { column: "when", direction: "desc" };
}

export function orderOptions(order: CallOrder): SelectOption<string>[] {
  const options = Object.entries(ORDERS).map(([value, { label }]) => ({ value, label }));
  return orderKey(order) === OTHER
    ? [...options, { value: OTHER, label: "As in the table" }]
    : options;
}
