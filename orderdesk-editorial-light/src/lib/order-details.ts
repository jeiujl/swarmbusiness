import { isoDay } from "@/lib/format";
import type { OrderHeader, SourceDoc, WorkingOrder } from "@/lib/types";

/**
 * What a person sets about the order as a whole, because the customer said so
 * on the phone or at the counter. The browser and the server both ask here, and
 * read an order through readWith in order.ts.
 */

/** A field that is absent is as they wrote it, null is taken off. */
export interface DetailsChange {
  delivery?: OrderHeader["delivery"];
  /** It goes by rush courier. */
  rush?: boolean;
  /** yyyy-mm-dd */
  needBy?: string | null;
  shipTo?: string | null;
  po?: string | null;
  job?: string | null;
  contact?: string | null;
  /** Who a quote is for that goes to no account. */
  company?: string | null;
}

/** What a quote is filed under that goes to no account and no company. */
export const COUNTER_SALE = "Counter sale";

export type Detail = keyof DetailsChange;

/** All of it, as it stands on a header. */
export const detailsIn = ({ delivery, rush, needBy, shipTo, po, job, contact, company = null }: OrderHeader): Required<DetailsChange> => ({
  delivery,
  rush: rush !== null,
  needBy: needBy?.value ?? null,
  shipTo: shipTo?.value ?? null,
  po: po?.value ?? null,
  job: job?.value ?? null,
  contact,
  company,
});

const tidy = <T>(value: T): T | null => (typeof value === "string" ? ((value.trim() || null) as T | null) : value);

/** Without a name in the message its sender is the contact, so to have none somebody has to say so. */
const isNobody = (field: Detail, value: unknown): boolean => field === "contact" && value === null;

/** The least that has to be kept to get from their words to this. Undefined when it is what they wrote. */
export function changeTo(read: OrderHeader, wanted: DetailsChange): DetailsChange | undefined {
  const theirs = detailsIn(read);
  const differs = (Object.keys(wanted) as Detail[])
    .map((field) => [field, tidy(wanted[field])] as const)
    .filter(([field, value]) => value !== undefined && (value !== tidy(theirs[field]) || isNobody(field, value)));
  return differs.length > 0 ? Object.fromEntries(differs) : undefined;
}

/** On the day itself there is still time. */
export const hasPassed = (day: string, now: Date): boolean => day < isoDay(now);

/** The day they need it by, for anybody outside. One that has passed is asked about on the order and written to nobody. */
export const dayToMeet = ({ needBy }: Pick<OrderHeader, "needBy">, now: Date): string | null =>
  needBy && !hasPassed(needBy.value, now) ? needBy.value : null;

/** Why they cannot need it by then. The day that stood there may have passed since, and may stay. */
export const wrongDay = (needBy: string | null | undefined, stood: string | null, now: Date): string | null =>
  needBy && needBy !== stood && hasPassed(needBy, now) ? "That day has passed. Pick a later one." : null;

/** Nothing in the document says it, so there are no words to light up. */
const said = (value: string | null) => (value === null ? null : { value, span: null });

/** The header with what a person set. What they set to the customer's own words stays the customer's. */
export function withDetails(read: OrderHeader, details: DetailsChange | undefined): OrderHeader {
  const change = details && changeTo(read, details);
  if (!change) return read;
  const { delivery = read.delivery, rush, needBy, shipTo, po, job, contact, company } = change;
  return {
    ...read,
    delivery,
    ...(rush !== undefined && { rush: rush ? said("Rush courier") : null }),
    ...(needBy !== undefined && { needBy: said(needBy) }),
    ...(shipTo !== undefined && { shipTo: said(shipTo) }),
    ...(po !== undefined && { po: said(po) }),
    ...(job !== undefined && { job: said(job) }),
    ...(contact !== undefined && { contact }),
    ...(company !== undefined && { company }),
    byHand: Object.keys(change) as Detail[],
  };
}

export const isByHand = ({ byHand }: OrderHeader, field: Detail): boolean => byHand?.includes(field) ?? false;

/** Who to talk to: the name in the message or its sender, unless somebody took it off. */
export const contactOf = (header: OrderHeader, { from }: Pick<SourceDoc, "from">): string | null =>
  header.contact ?? (isByHand(header, "contact") ? null : (from?.name ?? null));

/* ------------------------------------------------------------------ */
/* How it leaves                                                       */
/* ------------------------------------------------------------------ */

/** The three ways goods leave a branch, each with its own freight: see charges.ts. */
export type Way = "truck" | "courier" | "will-call";

export const WAY_LABEL: Record<Way, string> = { truck: "Our truck", courier: "Rush courier", "will-call": "Will call" };

export const wayOf = ({ delivery, rush }: Pick<OrderHeader, "delivery" | "rush">): Way =>
  delivery === "will-call" ? "will-call" : rush ? "courier" : "truck";

/** A hurry stays on an order they pick up. It only costs something when we drive. */
export const wayDetails = (way: Way): Pick<DetailsChange, "delivery" | "rush"> =>
  way === "will-call" ? { delivery: way } : { delivery: "delivery", rush: way === "courier" };

/** Where an account is, without the name that heads its address on file. */
export const ownAddress = ({ name, address }: { name: string; address: string[] }): string[] => address.filter((line) => line !== name);

/** Goods go out, and nobody said where to. */
export const lacksAddress = ({ delivery, shipTo }: OrderHeader, { customer, totals }: Pick<WorkingOrder, "customer" | "totals">): boolean =>
  delivery !== "will-call" && !shipTo && !(customer && ownAddress(customer).length > 0) && totals.lines > 0;
