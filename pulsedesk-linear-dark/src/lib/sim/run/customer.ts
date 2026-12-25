import { NAMES, STREETS } from "@/lib/sim/scenarios";
import type { Language } from "@/lib/sim/understand/language";
import type { BusinessProfile, Lead, VerticalId } from "@/lib/types";

/** The invented person on the other end of a run. */
export interface Customer {
  name: string;
  phone: string;
  /** "Near Maple and 5th" */
  street: string;
}

/** What the sample data calls somebody who never said who they are. */
export const UNKNOWN_CALLER = "Unknown caller";

/** The written pairs first, then every other mix of their first and last names. */
function* everyName(names: readonly string[]): Generator<string> {
  yield* names;
  const people = names.map((name) => name.split(" "));
  for (let shift = 1; shift < people.length; shift++) {
    for (const [i, [first]] of people.entries()) {
      yield `${first} ${people[(i + shift) % people.length].slice(1).join(" ")}`;
    }
  }
}

/** 555-0100 to 555-0199 are the only numbers kept free for fiction. */
function* everyPhone(businessPhone: string): Generator<string> {
  const areaCode = businessPhone.slice(0, "(000)".length);
  for (let i = 0; i < 100; i++) {
    /* Jumps around, so two callers in a row don't have neighbouring numbers. */
    yield `${areaCode} 555-01${String((i * 37 + 42) % 100).padStart(2, "0")}`;
  }
}

function firstUnused(candidates: Iterable<string>, used: ReadonlySet<string>): string {
  let last = "";
  for (const candidate of candidates) {
    if (!used.has(candidate)) return candidate;
    last = candidate;
  }
  return last;
}

/** Somebody new: a name and a number nobody in this workspace has. */
export function nextCustomer(
  id: VerticalId,
  language: Language,
  business: BusinessProfile,
  contacts: readonly Lead[],
): Customer {
  const names = new Set(contacts.map((contact) => contact.name));
  const phones = new Set([business.phone, ...contacts.map((contact) => contact.phone)]);
  const streets = STREETS[language];
  return {
    name: firstUnused(everyName(NAMES[id][language]), names),
    phone: firstUnused(everyPhone(business.phone), phones),
    street: streets[contacts.length % streets.length],
  };
}
