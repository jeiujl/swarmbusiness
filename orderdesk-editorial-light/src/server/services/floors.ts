import type { AccountFlag, Customer, Person, Sku, Tier } from "@/lib/types";
import { requireManager } from "@/server/http/auth";
import type { FieldError } from "@/server/http/problem";
import { same } from "@/server/same";
import type { Desk } from "@/server/services/desk";

/**
 * What a floor rests on, and who may move it.
 *
 * A floor is what an item costs, its category and a tier. Whoever could move one of
 * them, or say that the floor of one item belongs to another, would need no manager.
 * The sales tax and the terms of a quote come from its account in the same way.
 * So a call made for a rep cannot
 *
 * - add an item, take one out, or change one of the fields below
 * - set an account's tier, or make it tax exempt
 * - give an account another branch or other terms, or touch a hold on it
 * - change the margin rules
 * - make somebody a manager, or make a key that could speak for one
 * - change somebody else, remove a manager, or take a name another person has:
 *   who allowed a price is on record by name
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
  // Moves no floor, but the check for a buyer's certificate goes with it, for everybody.
  "compliance",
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

/** What the goods cost an account, the tax on them, and when it pays. A new one says for itself where and how it buys. */
export function movesOfAccount(before: Customer | null, after: Customer, path: string): FieldError[] {
  const { tier, taxExempt, branch, terms } = after;
  const isMoved = {
    taxExempt: taxExempt !== (before?.taxExempt ?? false),
    branch: before !== null && branch !== before.branch,
    terms: before !== null && terms !== before.terms,
    flags: before !== null && !same(holdsOn(before), holdsOn(after)),
  };
  return [
    ...(tier === (before?.tier ?? FIRST_TIER) ? [] : [byManager(`${path}.tier`, `set to ${tier}`)]),
    ...Object.entries(isMoved).flatMap(([field, moved]) => (moved ? [byManager(`${path}.${field}`, "changed")] : [])),
  ];
}

/** Why goods do not leave for an account until something is paid. */
export const holdsOn = (account: Customer | null): AccountFlag[] =>
  (account?.flags ?? []).filter(({ kind }) => kind === "credit-hold");

const asSpoken = (name: string) => name.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

/** Where somebody would go by a name that another person has. */
export const sharedNames = (wanted: Person[], after: Person[]): FieldError[] =>
  wanted.flatMap(({ id, name }, i) =>
    after.some((other) => other.id !== id && asSpoken(other.name) === asSpoken(name))
      ? [{ path: `people[${i}].name`, message: "Is the name of somebody else" }]
      : [],
  );

/** What one entry changes about the people on file, as far as it is a manager's to change. */
export function movesOfPerson({ caller }: Shift, before: Person | undefined, after: Person, path: string): FieldError[] {
  if (after.role !== (before?.role ?? "rep")) return [byManager(`${path}.role`, `set to ${after.role}`)];
  const isOther = before !== undefined && before.id !== caller.person?.id;
  return isOther && !same(before, after) ? [byManager(path, "changed")] : [];
}

/** Whoever could remove a manager would soon be without one to ask. */
export const movesOfRemoval = ({ role }: Person): FieldError[] =>
  role === "manager" ? [byManager("personId", "removed")] : [];

/** Refuses a call made for a rep that would move any floor. moves says where it would. */
export function forManagers({ caller }: Shift, moves: FieldError[], why = "Floors rest on this."): void {
  if (!caller.person || moves.length === 0) return;
  requireManager(caller, { why, errors: moves.slice(0, 50) });
}

/** A key of nobody's own can name any manager, and a manager's key is one. A rep makes keys for themselves. */
export function checkNewKey({ caller }: Shift, { personId }: { personId?: string | null }): void {
  const own = caller.person !== null && personId === caller.person.id;
  forManagers({ caller }, own ? [] : [byManager("personId", "somebody else, or nobody,")]);
}
