import { COUNTER_SALE } from "@/lib/order-details";
import type { Quote } from "@/lib/types";

/** Who the paper is for: the account, the company, or whoever stands at the counter. */
export const nameOnPaper = ({ customer, contact }: Pick<Quote, "customer" | "contact">): string =>
  customer.id === null && customer.name === COUNTER_SALE ? (contact ?? COUNTER_SALE) : customer.name;

/** Written on one line, as address lines. A state stays with its city. */
const clauses = (text: string): string[] =>
  text.split(/\s*(?:\n|,(?!\s*[A-Z]{2}\b))\s*/).filter(Boolean);

/** "our shop", "the main yard": the account's own address. */
const OWN_PLACE =
  /^(?:to )?(?:our|my|the)(?: main| own)? (?:shop|office|yard|warehouse|store|building|plant|place|address)$/i;

/** A spot on the premises, an hour, or something to do on arrival. */
const ON_ARRIVAL =
  /^(?:(?:loading|receiving|rear|back|side|front) )?(?:dock|door|gate|bay|entrance|receiving)\b|\b\d{1,2}(?::\d\d)? ?[ap]\.?m\b|\b(?:drop|liftgate|lift gate|call|attn|attention|hours)\b/i;

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Where a delivery goes, without the name. Someone who writes "our shop, one
 * drop" or "Dock B, 7 AM to 2 PM" means their own address, so that stands first
 * and what they asked for under it. Any other place is taken as it was written.
 */
export function shipToLines({ customer, shipTo }: Quote): string[] {
  const own = customer.address.filter((line) => line !== customer.name);
  if (!shipTo) return own;
  const written = clauses(shipTo);
  const extra = written.filter((clause) => !OWN_PLACE.test(clause));
  const atHome = own.length > 0 && extra.every((clause) => ON_ARRIVAL.test(clause));
  return [...(atHome ? own : []), ...(atHome ? extra : written).map(sentence)];
}
