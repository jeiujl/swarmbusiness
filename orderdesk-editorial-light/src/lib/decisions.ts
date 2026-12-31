import type { ExceptionTerms, LineDecision, Person, PriceException } from "@/lib/types";

/**
 * How a choice changes a line, and how a price exception is asked and answered.
 * Pure, so the store in the browser and the API on the server follow one set
 * of rules.
 */

/** Decisions that only make sense for the item they were made about. */
const FOR_ONE_ITEM: LineDecision = {
  price: undefined,
  exception: undefined,
  acceptShort: undefined,
  approved: undefined,
};

/**
 * Adds a person's choice to what was decided before. A field set to undefined
 * is taken back. Picking another item drops the price agreed for the old one.
 */
export function applyChange(before: LineDecision | undefined, change: LineDecision): LineDecision {
  const anotherItem = "skuId" in change || "sourced" in change;
  return { ...before, ...(anotherItem ? FOR_ONE_ITEM : null), ...change };
}

export interface Ask {
  price: number;
  reason: string;
}

/** Asks a manager to allow a price under the floor. A manager's own ask is granted at once, on the terms it has now. */
export function askedException(
  person: Pick<Person, "name" | "role">,
  { price, reason }: Ask,
  at: string,
  terms?: ExceptionTerms,
): PriceException {
  const ask = { price, reason, askedBy: person.name, askedAt: at };
  return person.role === "manager"
    ? { ...ask, status: "approved", decidedBy: person.name, decidedAt: at, terms }
    : { ...ask, status: "waiting" };
}

export interface Answer {
  approved: boolean;
  /** What the manager allows instead, when it is not the price asked for. */
  granted?: number;
  note?: string;
}

/** Puts a manager's answer on the line, with what they saw. A yes also sets the price that was allowed. */
export function answeredDecision(
  decision: LineDecision & { exception: PriceException },
  { approved, granted, note }: Answer,
  by: string,
  at: string,
  terms?: ExceptionTerms,
): LineDecision {
  const exception: PriceException = {
    ...decision.exception,
    status: approved ? "approved" : "declined",
    decidedBy: by,
    decidedAt: at,
    granted,
    note,
    terms,
  };
  return {
    ...decision,
    price: approved ? (granted ?? exception.price) : decision.price,
    exception,
  };
}
