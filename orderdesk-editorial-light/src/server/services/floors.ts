import type { Customer, Person, Sku, Tier } from "@/lib/types";
import { requireManager } from "@/server/http/auth";
import type { FieldError } from "@/server/http/problem";
import { same } from "@/server/same";
import type { Desk } from "@/server/services/desk";

/**
 * What a floor rests on, and who may move it.
 *
 * A floor is what an item costs, its category and a tier. Whoever could move one of
 * them, or say that the floor of one item belongs to another, would need no manager.
 * So a call made for a rep cannot
 *
 * - add an item, take one out, or change one of the fields below
 * - set an account's tier
 * - change the margin rules
 * - make somebody a manager, or make a key that could speak for one
 *
 * Every call that writes to one of these goes through forManagers. A key that names
 * nobody is a program, such as the sync with the ERP, and goes by its scopes alone.
 */
const UNDER_THE_FLOOR = [
  "cost",
  "category",
  "uom",
  "pack",
  "mpn",
  "brand",
  "description",
  "subs",
  "replaces",
] as const satisfies (keyof Sku)[];

/** What somebody without an account pays, and what a new account starts from. */
const FIRST_TIER: Tier = "counter";

type Shift = Pick<Desk, "caller">;

export const byManager = (path: string, what: string): FieldError => ({ path, message: `Can only be ${what} by a manager` });

export function movesOfItem(before: Sku | null, after: Sku, path: string): FieldError[] {
  if (!before) return [byManager(path, "added")];
  return UNDER_THE_FLOOR.filter((field) => !same(before[field], after[field])).map((field) =>
    byManager(`${path}.${field}`, "changed"),
  );
}

export const movesOfAccount = (before: Customer | null, { tier }: Customer, path: string): FieldError[] =>
  tier === (before?.tier ?? FIRST_TIER) ? [] : [byManager(`${path}.tier`, `set to ${tier}`)];

export const movesOfPerson = (before: Person | undefined, { role }: Person, path: string): FieldError[] =>
  role === (before?.role ?? "rep") ? [] : [byManager(`${path}.role`, `set to ${role}`)];

/** Refuses a call made for a rep that would move any floor. moves says where it would. */
export function forManagers({ caller }: Shift, moves: FieldError[]): void {
  if (!caller.person || moves.length === 0) return;
  requireManager(caller, { why: "Floors rest on this.", errors: moves.slice(0, 50) });
}

/** A key of nobody's own can name any manager, and a manager's key is one. A rep makes keys for themselves. */
export function checkNewKey({ caller }: Shift, { personId }: { personId?: string | null }): void {
  const own = caller.person !== null && personId === caller.person.id;
  forManagers({ caller }, own ? [] : [byManager("personId", "somebody else, or nobody,")]);
}
