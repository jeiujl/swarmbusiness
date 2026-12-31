import { and, eq, gt, isNull } from "drizzle-orm";
import type { z } from "zod";
import { CATEGORY_BY_ID } from "@/data/categories";
import type { BookIndex } from "@/lib/book";
import { daysBetween } from "@/lib/format";
import { partOf } from "@/lib/on-file";
import {
  checkPriceFile,
  guessColumns,
  PRICE_FIELDS,
  readPriceTable,
  usualBrand,
  type PriceField,
  type PriceRow,
} from "@/lib/price-file";
import type { Customer, MarginRule, Person, Sku } from "@/lib/types";
import {
  Account,
  Item,
  type AccountChange,
  type ItemChange,
  type ItemsReceipt,
} from "@/server/api/schemas";
import {
  customerFromRows,
  customerToRows,
  itemFromRows,
  itemToRows,
  personFromRow,
  personToRow,
  rulesToRows,
} from "@/server/db/map";
import { TO_CHANGE } from "@/server/db/locks";
import { apiKeys, customers, items, organizations, people } from "@/server/db/schema";
import { BRANCH_IDS, CATEGORY_IDS } from "@/server/domain";
import { invalid, problemsWith } from "@/server/http/body";
import { ApiProblem, notFound, type FieldError } from "@/server/http/problem";
import { same } from "@/server/same";
import type { Change } from "@/server/services/audit";
import { raiseVersion, readCustomers, readItems, writeCustomers, writeItems, writeRules } from "@/server/services/book";
import { changeDesk, type Desk } from "@/server/services/desk";
import {
  byManager,
  forManagers,
  movesOfAccount,
  movesOfItem,
  movesOfPerson,
  movesOfRemoval,
  sharedNames,
} from "@/server/services/floors";

/**
 * Keeping the catalog, the accounts, the margin rules and the people up to date.
 *
 * A change says only what is different. It is put on top of what is there, the
 * whole of it is checked, and either everything in the call is saved or nothing.
 */

/** Takes out what is null or undefined, which is how a call says "without this". */
const without = <T extends object>(fields: T) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== null && value !== undefined));

/** Checks what a list adds up to, and names the place in the list that is wrong. */
function checkAll<S extends z.ZodType>(schema: S, name: string, values: unknown[]): z.output<S>[] {
  const errors = values.flatMap((value, i) =>
    problemsWith(schema, value).map(({ path, message }) => ({ path: `${name}[${i}].${path}`, message })),
  );
  if (errors.length > 0) throw invalid("body", errors.slice(0, 50), errors.length);
  return values.map((value) => schema.parse(value));
}

function refuseRepeats(name: string, ids: string[]): void {
  const seen = new Set<string>();
  const errors = ids.flatMap((id, i): FieldError[] => {
    if (!seen.has(id)) return (seen.add(id), []);
    return [{ path: `${name}[${i}].id`, message: `${id} is in the list twice` }];
  });
  if (errors.length > 0) throw invalid("body", errors.slice(0, 50), errors.length);
}

const refuse = (errors: FieldError[]): void => {
  if (errors.length > 0) throw invalid("body", errors.slice(0, 50), errors.length);
};

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

/** The ids that come after one, in the database's own order. */
export async function itemIds(
  { db, caller }: Desk,
  { category, after, limit }: { category?: Sku["category"]; after?: string; limit: number },
): Promise<string[]> {
  const rows = await db
    .select({ id: items.id })
    .from(items)
    .where(
      and(
        eq(items.organizationId, caller.organization.id),
        category && eq(items.category, category),
        after === undefined ? undefined : gt(items.id, after),
      ),
    )
    .orderBy(items.id)
    .limit(limit);
  return rows.map((row) => row.id);
}

export async function readItem({ db, caller }: Desk, id: string): Promise<Sku> {
  const [item] = await readItems(db, caller.organization.id, [id]);
  if (!item) throw notFound("item");
  return item;
}

/** What a new item starts from. Everything a price or a match depends on has to be given. */
const NEW_ITEM = {
  attrs: {},
  list: 0,
  leadDays: 7,
  stock: Object.fromEntries(BRANCH_IDS.map((id) => [id, 0])),
  aliases: [],
  subs: [],
  replaces: [],
};

function withItemChange(before: Sku | null, { stock, ...change }: ItemChange): object {
  const base = before ?? {
    ...NEW_ITEM,
    ...(change.category && {
      kind: CATEGORY_BY_ID[change.category].label.toLowerCase().replace(/s$/, ""),
    }),
  };
  return without({ ...base, ...change, stock: { ...base.stock, ...stock } });
}

/** Rounded the way the columns hold it, so that comparing says whether anything will change. */
function itemAsStored(organizationId: string, sku: Sku): Sku {
  const { item, stock, substitutes, crossReferences } = itemToRows(organizationId, sku);
  return itemFromRows({ ...item, updatedAt: new Date(0) }, stock, substitutes, crossReferences);
}

/** Counts what is new and what is different. save() writes those, and notes down what was different. */
function compareItems(desk: Desk, before: (id: string) => Sku | null, wanted: Sku[]) {
  const organizationId = desk.caller.organization.id;
  const rounded = wanted.map((sku) => itemAsStored(organizationId, sku));
  const added = rounded.filter((sku) => !before(sku.id));
  const changed = rounded.filter((sku) => before(sku.id) && !same(before(sku.id), sku));
  const save = async () => {
    await writeItems(desk.db, organizationId, [...added, ...changed]);
    await desk.auditEach([
      ...added.map((sku): Change => ({ action: "item.added", targetId: sku.id, detail: { cost: sku.cost } })),
      ...changed.map((sku): Change => {
        const old = before(sku.id)!;
        const keys = [...new Set([...Object.keys(old), ...Object.keys(sku)])] as (keyof Sku)[];
        return {
          action: "item.changed",
          targetId: sku.id,
          detail: {
            fields: keys.filter((key) => !same(old[key], sku[key])),
            ...(old.cost !== sku.cost && { cost: { from: old.cost, to: sku.cost } }),
          },
        };
      }),
    ]);
  };
  return { added: added.length, changed: changed.length, unchanged: wanted.length - added.length - changed.length, save };
}

/** A substitute has to be an item we have, or one that comes in the same call. */
function strangeSubstitutes(wanted: Sku[], known: (id: string) => boolean): FieldError[] {
  const coming = new Set(wanted.map((sku) => sku.id));
  return wanted.flatMap((sku, i) =>
    sku.subs.flatMap(({ skuId }, j): FieldError[] => {
      const path = `items[${i}].subs[${j}].skuId`;
      if (skuId === sku.id) return [{ path, message: "Is the item itself" }];
      if (sku.subs.findIndex((s) => s.skuId === skuId) < j) return [{ path, message: "Is there twice" }];
      return coming.has(skuId) || known(skuId) ? [] : [{ path, message: `There is no item ${skuId}` }];
    }),
  );
}

/** One part is one item. With two there would be two costs for it, and two floors to choose from. */
function twins(wanted: { sku: Sku; path: string }[], book: BookIndex): FieldError[] {
  const coming = new Map(wanted.map(({ sku }) => [sku.id, sku]));
  const taken = new Map<string, Sku>();
  for (const sku of book.skus) if (!coming.has(sku.id)) taken.set(partOf(sku), sku);
  return wanted.flatMap(({ sku, path }): FieldError[] => {
    const before = book.sku(sku.id);
    const other = taken.get(partOf(sku));
    taken.set(partOf(sku), sku);
    // Two that were on file before this was checked can still get another price.
    if (!other || (before && partOf(before) === partOf(sku))) return [];
    return [{ path, message: `${other.brand} ${other.mpn} is on file already, as ${other.id}` }];
  });
}

export async function changeItems(desk: Desk, changes: ItemChange[], dryRun: boolean): Promise<ItemsReceipt> {
  refuseRepeats("items", changes.map((change) => change.id));
  return changeDesk(desk, async ({ book }) => {
    const wanted = checkAll(
      Item,
      "items",
      changes.map((change) => withItemChange(book.sku(change.id), change)),
    );
    refuse(strangeSubstitutes(wanted, (id) => book.sku(id) !== null));
    refuse(twins(wanted.map((sku, i) => ({ sku, path: `items[${i}].mpn` })), book));
    forManagers(desk, wanted.flatMap((sku, i) => movesOfItem(book.sku(sku.id), sku, `items[${i}]`)));
    const { save, ...counts } = compareItems(desk, book.sku, wanted);
    if (!dryRun) await save();
    return {
      changed: !dryRun && counts.added + counts.changed > 0,
      answer: { dryRun, ...counts, leftOut: 0, columns: [], rows: [] },
    };
  });
}

export interface PriceFileOptions {
  /** Say what would happen, and change nothing. */
  dryRun: boolean;
  /** File the good rows, and leave out the ones with a problem. */
  skipProblems: boolean;
  /** Also take costs that are three times off today's. */
  acceptBigMoves: boolean;
  /** Who makes the new items, when the file has no column for it. */
  brand?: string;
}

const MOST_ROWS_SHOWN = 1000;

/** A vendor's price file, read by the same rules as Import a price file on the catalog screen. */
export async function importPriceFile(
  desk: Desk,
  text: string,
  { dryRun, skipProblems, acceptBigMoves, brand }: PriceFileOptions,
): Promise<ItemsReceipt> {
  return changeDesk(desk, async ({ book }) => {
    const table = readPriceTable(text);
    const columns = guessColumns(table, book);
    if (columns.part === undefined) {
      throw invalid("file", [
        { path: "part", message: "No column has part numbers in it. Name one Part number in the first row" },
      ]);
    }
    const checked = checkPriceFile(table, columns, book, {
      brand: brand ?? usualBrand(table, columns, book) ?? undefined,
    });

    /** Why a row stays out, or null when it can be filed. */
    const problemOf = ({ kind, after, notes, hold }: PriceRow): string | null => {
      if (kind === "rejected" || !after) return notes.join(" ");
      if (hold && !acceptBigMoves) return `${notes.join(" ")} Left out unless acceptBigMoves is true.`;
      const [wrong] = kind === "same" ? [] : problemsWith(Item, after);
      return wrong ? `${wrong.path}: ${wrong.message}` : null;
    };
    const rows = checked.map((row) => ({ ...row, problem: problemOf(row) }));
    const problems = rows.filter((row) => row.problem !== null);
    if (problems.length > 0 && !skipProblems && !dryRun) {
      const errors = problems.map((r) => ({ path: `row ${r.row}`, message: r.problem!.replace(/\.$/, "") }));
      throw invalid("file", errors.slice(0, 50), errors.length);
    }

    const good = rows.filter((row) => row.problem === null);
    forManagers(desk, good.flatMap(({ row, after }) => movesOfItem(book.sku(after!.id), after!, `row ${row}`)));
    refuse(twins(good.map(({ row, after }) => ({ sku: after!, path: `row ${row}` })), book));
    const { save, ...counts } = compareItems(desk, book.sku, good.map((row) => row.after!));
    if (!dryRun) await save();
    return {
      changed: !dryRun && counts.added + counts.changed > 0,
      answer: {
        dryRun,
        ...counts,
        leftOut: problems.length,
        columns: PRICE_FIELDS.flatMap(({ id }: { id: PriceField }) => {
          const at = columns[id];
          return at === undefined ? [] : [{ field: id, heading: table.header[at] }];
        }),
        rows: rows
          .filter((row) => row.problem !== null || row.kind !== "same")
          .slice(0, MOST_ROWS_SHOWN)
          .map(({ row, part, kind, before, after, notes, problem }) => ({
            row,
            part,
            itemId: (after ?? before)?.id ?? null,
            outcome: problem !== null ? ("left-out" as const) : kind === "new" ? ("added" as const) : ("changed" as const),
            costBefore: before?.cost ?? null,
            costAfter: problem === null ? (after?.cost ?? null) : null,
            notes: problem === null ? notes : [problem],
          })),
      },
    };
  });
}

export async function removeItem(desk: Desk, id: string): Promise<void> {
  await changeDesk(desk, async ({ book }) => {
    const item = book.sku(id);
    if (!item) throw notFound("item");
    // Bought in under the same number, it would cost whatever somebody types.
    forManagers(desk, [byManager("itemId", "taken out")]);
    await desk.db
      .delete(items)
      .where(and(eq(items.organizationId, desk.caller.organization.id), eq(items.id, id)));
    await desk.audit("item.removed", id, { cost: item.cost, uom: item.uom });
    return { changed: true, answer: undefined };
  });
}

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

export async function customerIds(
  { db, caller }: Desk,
  { after, limit }: { after?: string; limit: number },
): Promise<string[]> {
  const rows = await db
    .select({ id: customers.id })
    .from(customers)
    .where(
      and(
        eq(customers.organizationId, caller.organization.id),
        after === undefined ? undefined : gt(customers.id, after),
      ),
    )
    .orderBy(customers.id)
    .limit(limit);
  return rows.map((row) => row.id);
}

export async function readCustomer({ db, caller, now }: Desk, id: string): Promise<Customer> {
  const [customer] = await readCustomers(db, caller.organization.id, now, [id]);
  if (!customer) throw notFound("account");
  return customer;
}

const NEW_ACCOUNT = {
  trade: "Contractor",
  contacts: [],
  domains: [],
  taxExempt: false,
  address: [],
};

function withAccountChange(before: Customer | null, { lastPaid = {}, ...change }: AccountChange, today: Date): object {
  const paid = Object.entries(lastPaid).map(([itemId, price]) => [
    itemId,
    price &&
      ("invoicedOn" in price
        ? { price: price.price, daysAgo: Math.max(0, daysBetween(price.invoicedOn, today)) }
        : price),
  ]);
  return without({
    ...(before ?? NEW_ACCOUNT),
    ...change,
    lastPaid: without({ ...before?.lastPaid, ...Object.fromEntries(paid) }),
  });
}

function customerAsStored(organizationId: string, customer: Customer, today: Date): Customer {
  const rows = customerToRows(organizationId, customer, today);
  return customerFromRows(
    { ...rows.customer, updatedAt: new Date(0) },
    rows.contacts,
    rows.domains,
    rows.prices,
    rows.flags,
    today,
  );
}

/** What the prices, the tax and the terms of a quote come from. The log says what stood there before. */
const ON_RECORD = ["tier", "taxExempt", "branch", "terms"] as const satisfies (keyof Customer)[];

export async function changeCustomers(
  desk: Desk,
  changes: AccountChange[],
): Promise<{ added: number; changed: number; unchanged: number }> {
  const organizationId = desk.caller.organization.id;
  refuseRepeats("customers", changes.map((change) => change.id));
  return changeDesk(desk, async ({ book }) => {
    const wanted = checkAll(
      Account,
      "customers",
      changes.map((change) => withAccountChange(book.customer(change.id), change, desk.now)),
    );
    refuse(
      wanted.flatMap((account, i) =>
        Object.keys(account.lastPaid).flatMap((itemId): FieldError[] =>
          book.sku(itemId)
            ? []
            : [{ path: `customers[${i}].lastPaid.${itemId}`, message: `There is no item ${itemId}` }],
        ),
      ),
    );
    forManagers(
      desk,
      wanted.flatMap((account, i) => movesOfAccount(book.customer(account.id), account, `customers[${i}]`)),
      "What an account pays, and when, rests on this.",
    );
    const rounded = wanted.map((account) => customerAsStored(organizationId, account, desk.now));
    const before = book.customer;
    const added = rounded.filter((account) => !before(account.id));
    const changed = rounded.filter((account) => before(account.id) && !same(before(account.id), account));
    await writeCustomers(desk.db, organizationId, [...added, ...changed], desk.now);
    await desk.auditEach([
      ...added.map(({ id, tier }): Change => ({ action: "account.added", targetId: id, detail: { tier } })),
      ...changed.map((account): Change => {
        const old = before(account.id)!;
        const keys = [...new Set([...Object.keys(old), ...Object.keys(account)])] as (keyof Customer)[];
        return {
          action: "account.changed",
          targetId: account.id,
          detail: {
            fields: keys.filter((key) => !same(old[key], account[key])),
            ...Object.fromEntries(
              ON_RECORD.filter((field) => old[field] !== account[field]).map((field) => [
                field,
                { from: old[field], to: account[field] },
              ]),
            ),
          },
        };
      }),
    ]);
    return {
      changed: added.length + changed.length > 0,
      answer: {
        added: added.length,
        changed: changed.length,
        unchanged: wanted.length - added.length - changed.length,
      },
    };
  });
}

/* ------------------------------------------------------------------ */
/* Margin rules                                                        */
/* ------------------------------------------------------------------ */

export async function changeRules(desk: Desk, wanted: MarginRule[]): Promise<MarginRule[]> {
  const organizationId = desk.caller.organization.id;
  refuse(
    wanted.flatMap(({ category, target, floor }, i): FieldError[] => [
      ...(wanted.findIndex((rule) => rule.category === category) < i
        ? [{ path: `rules[${i}].category`, message: `${category} is in the list twice` }]
        : []),
      ...(Object.keys(floor) as (keyof typeof floor)[])
        .filter((tier) => floor[tier] > target[tier])
        .map((tier) => ({ path: `rules[${i}].floor.${tier}`, message: "Is above the target" })),
    ]),
  );
  return changeDesk(desk, async ({ rules }) => {
    const stored = (rule: MarginRule) => rulesToRows(organizationId, [rule]);
    const isNew = (rule: MarginRule) => !same(stored(rule), stored(rules[rule.category]));
    forManagers(desk, wanted.flatMap((rule, i) => (isNew(rule) ? [byManager(`rules[${i}]`, "changed")] : [])));
    const changed = wanted.filter(isNew);
    await writeRules(desk.db, organizationId, changed);
    await desk.auditEach(
      changed.map((rule) => {
        const { target, floor } = rules[rule.category];
        return {
          action: "margin-rules.changed",
          targetId: rule.category,
          detail: { from: { target, floor }, to: { target: rule.target, floor: rule.floor } },
        };
      }),
    );
    const after = { ...rules, ...Object.fromEntries(changed.map((rule) => [rule.category, rule])) };
    return { changed: changed.length > 0, answer: CATEGORY_IDS.map((id) => after[id]) };
  });
}

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

export async function listPeople({ db, caller }: Pick<Desk, "db" | "caller">): Promise<Person[]> {
  const rows = await db
    .select()
    .from(people)
    .where(eq(people.organizationId, caller.organization.id))
    .orderBy(people.id);
  return rows.map(personFromRow);
}

/** Whoever changes the people takes turns, so that two calls at once cannot give one name twice. */
const holdPeople = ({ db, caller }: Pick<Desk, "db" | "caller">) =>
  db.select({ id: organizations.id }).from(organizations).where(eq(organizations.id, caller.organization.id)).for(TO_CHANGE);

export async function changePeople(desk: Desk, wanted: Person[]): Promise<Person[]> {
  const organizationId = desk.caller.organization.id;
  refuseRepeats("people", wanted.map((person) => person.id));
  await holdPeople(desk);
  const before = new Map((await listPeople(desk)).map((person) => [person.id, person]));
  const shared = sharedNames(wanted, [...new Map([...before, ...wanted.map((person) => [person.id, person] as const)]).values()]);
  forManagers(desk, [
    ...wanted.flatMap((person, i) => movesOfPerson(desk, before.get(person.id), person, `people[${i}]`)),
    ...shared.map(({ path }) => byManager(path, "given to a second person")),
  ]);
  if (shared.length > 0) throw invalid("body", shared);
  const changed = wanted
    .filter((person) => !same(before.get(person.id), person))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const person of changed) {
    const { id, ...rest } = person;
    await desk.db
      .insert(people)
      .values(personToRow(organizationId, person))
      .onConflictDoUpdate({ target: [people.organizationId, people.id], set: rest });
    const was = before.get(id);
    const { name, role } = person;
    await desk.audit(
      was ? "people.changed" : "people.added",
      id,
      was ? { from: { name: was.name, role: was.role }, to: { name, role } } : { name, role },
    );
  }
  // Their names tell our own replies in a thread from an order.
  if (changed.some(({ id, name }) => before.get(id)?.name !== name)) await raiseVersion(desk.db, organizationId);
  return listPeople(desk);
}

/** Their keys stop working with them. What they did stays on record under their name. */
export async function removePerson(desk: Desk, id: string): Promise<void> {
  const organizationId = desk.caller.organization.id;
  if (desk.caller.person?.id === id) {
    throw new ApiProblem("key-in-use", "Nobody can remove themselves. Ask another admin.");
  }
  await holdPeople(desk);
  const person = (await listPeople(desk)).find((one) => one.id === id);
  if (!person) throw notFound("person");
  forManagers(desk, movesOfRemoval(person));
  const theirs = and(eq(apiKeys.organizationId, organizationId), eq(apiKeys.personId, id));
  const revoked = await desk.db
    .update(apiKeys)
    .set({ revokedAt: desk.now })
    .where(and(theirs, isNull(apiKeys.revokedAt)))
    .returning({ id: apiKeys.id });
  await desk.db.update(apiKeys).set({ personId: null }).where(theirs);
  await desk.db.delete(people).where(and(eq(people.organizationId, organizationId), eq(people.id, id)));
  await raiseVersion(desk.db, organizationId);
  const { name, role } = person;
  await desk.audit("people.removed", id, { name, role, keysRevoked: revoked.map((key) => key.id) });
}
