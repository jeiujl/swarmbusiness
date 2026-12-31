import { and, eq, inArray, sql } from "drizzle-orm";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { indexBook, type BookIndex } from "@/lib/book";
import { isoDay } from "@/lib/format";
import { oursFrom } from "@/lib/ours";
import type { Customer, MarginRule, MarginRules, Ours, Sku } from "@/lib/types";
import { inSlices, type Db } from "@/server/db/client";
import {
  customerFromRows,
  customerToRows,
  itemFromRows,
  itemToRows,
  rulesFromRows,
  rulesToRows,
} from "@/server/db/map";
import {
  customerContacts,
  customerDomains,
  customerFlags,
  customerPrices,
  customers,
  inboundAddresses,
  itemCrossReferences,
  items,
  itemStock,
  itemSubstitutes,
  marginRules,
  organizations,
  people,
} from "@/server/db/schema";

/**
 * An organization's catalog, accounts and margin rules, in the form the desk's
 * rules work with. The engine compares a request against the whole catalog, so
 * the whole of it is loaded, once per version.
 */

export interface DeskBook {
  book: BookIndex;
  rules: MarginRules;
}

/** Enough for the organizations one process is likely to be serving at a time. */
const MOST_KEPT = 12;

const kept = new Map<string, { version: string; desk: Promise<DeskBook> }>();

/**
 * deskVersion comes with the API key on every request, so a change made through
 * another process is seen at once. Never call this after changing the catalog in
 * the same transaction: a rollback would leave the change in memory. changeDesk
 * in desk.ts keeps to that.
 */
export function loadBook(
  db: Db,
  organization: { id: string; deskVersion: number },
  today: Date,
): Promise<DeskBook> {
  // "Invoiced 12 days ago" is worked out from a date, so a book is good for one day.
  const version = `${organization.deskVersion}.${isoDay(today)}`;
  const known = kept.get(organization.id);
  kept.delete(organization.id);
  const desk = known?.version === version ? known.desk : readBook(db, organization, today);
  kept.set(organization.id, { version, desk });
  if (kept.size > MOST_KEPT) kept.delete(kept.keys().next().value!);
  desk.catch(() => {
    if (kept.get(organization.id)?.desk === desk) kept.delete(organization.id);
  });
  return desk;
}

function groupBy<T>(rows: T[], key: (row: T) => string): (id: string) => T[] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return (id) => groups.get(id) ?? [];
}

/**
 * Several tables, read one after another while someone may be changing them.
 * Every change raises the version, so the same version before and after means
 * nothing moved in between.
 */
async function readBook(
  db: Db,
  { id, deskVersion }: { id: string; deskVersion: number },
  today: Date,
): Promise<DeskBook> {
  for (let version = deskVersion, attempt = 1; ; attempt++) {
    const [skus, accounts, ours, rules] = await Promise.all([
      readItems(db, id),
      readCustomers(db, id, today),
      readOurs(db, id),
      db.select().from(marginRules).where(eq(marginRules.organizationId, id)),
    ]);
    const [after] = await db
      .select({ version: organizations.deskVersion })
      .from(organizations)
      .where(eq(organizations.id, id));
    if (after?.version === version || attempt === 3) {
      return {
        book: indexBook({ version: `${id}.${version}.${isoDay(today)}`, skus, customers: accounts, ours }),
        rules: rulesFromRows(rules, DEFAULT_MARGIN_RULES),
      };
    }
    version = after?.version ?? version;
  }
}

/** The addresses quotes and requests go by, and the names of everybody on the desk. */
async function readOurs(db: Db, id: string): Promise<Ours> {
  const [[organization], addresses, staff] = await Promise.all([
    db.select({ brand: organizations.brand }).from(organizations).where(eq(organizations.id, id)),
    db.select({ address: inboundAddresses.address }).from(inboundAddresses).where(eq(inboundAddresses.organizationId, id)).orderBy(inboundAddresses.address),
    db.select({ name: people.name }).from(people).where(eq(people.organizationId, id)).orderBy(people.id),
  ]);
  return oursFrom([organization?.brand.email ?? "", ...addresses.map(({ address }) => address)], staff.map(({ name }) => name));
}

/** Books read before this are out of date. Every order and every cached book is checked against the number. */
export async function raiseVersion(db: Db, organizationId: string): Promise<void> {
  await db.update(organizations).set({ deskVersion: sql`${organizations.deskVersion} + 1` }).where(eq(organizations.id, organizationId));
}

/** Items in order of their numbers. Give ids to read only those. */
export async function readItems(db: Db, organizationId: string, ids?: string[]): Promise<Sku[]> {
  if (ids?.length === 0) return [];
  const [rows, stock, substitutes, crossReferences] = await Promise.all([
    db
      .select()
      .from(items)
      .where(and(eq(items.organizationId, organizationId), ids && inArray(items.id, ids)))
      .orderBy(items.id),
    db
      .select()
      .from(itemStock)
      .where(and(eq(itemStock.organizationId, organizationId), ids && inArray(itemStock.itemId, ids))),
    db
      .select()
      .from(itemSubstitutes)
      .where(
        and(
          eq(itemSubstitutes.organizationId, organizationId),
          ids && inArray(itemSubstitutes.itemId, ids),
        ),
      ),
    db
      .select()
      .from(itemCrossReferences)
      .where(
        and(
          eq(itemCrossReferences.organizationId, organizationId),
          ids && inArray(itemCrossReferences.itemId, ids),
        ),
      ),
  ]);
  const stockOf = groupBy(stock, (r) => r.itemId);
  const substitutesOf = groupBy(substitutes, (r) => r.itemId);
  const crossReferencesOf = groupBy(crossReferences, (r) => r.itemId);
  return rows.map((row) =>
    itemFromRows(row, stockOf(row.id), substitutesOf(row.id), crossReferencesOf(row.id)),
  );
}

/** Accounts in order of their numbers. Give ids to read only those. */
export async function readCustomers(
  db: Db,
  organizationId: string,
  today: Date,
  ids?: string[],
): Promise<Customer[]> {
  if (ids?.length === 0) return [];
  const [rows, contacts, domains, prices, flags] = await Promise.all([
    db
      .select()
      .from(customers)
      .where(and(eq(customers.organizationId, organizationId), ids && inArray(customers.id, ids)))
      .orderBy(customers.id),
    db
      .select()
      .from(customerContacts)
      .where(
        and(
          eq(customerContacts.organizationId, organizationId),
          ids && inArray(customerContacts.customerId, ids),
        ),
      ),
    db
      .select()
      .from(customerDomains)
      .where(
        and(
          eq(customerDomains.organizationId, organizationId),
          ids && inArray(customerDomains.customerId, ids),
        ),
      ),
    db
      .select()
      .from(customerPrices)
      .where(
        and(
          eq(customerPrices.organizationId, organizationId),
          ids && inArray(customerPrices.customerId, ids),
        ),
      )
      .orderBy(customerPrices.itemId),
    db
      .select()
      .from(customerFlags)
      .where(
        and(
          eq(customerFlags.organizationId, organizationId),
          ids && inArray(customerFlags.customerId, ids),
        ),
      ),
  ]);
  const contactsOf = groupBy(contacts, (r) => r.customerId);
  const domainsOf = groupBy(domains, (r) => r.customerId);
  const pricesOf = groupBy(prices, (r) => r.customerId);
  const flagsOf = groupBy(flags, (r) => r.customerId);
  return rows.map((row) =>
    customerFromRows(
      row,
      contactsOf(row.id),
      domainsOf(row.id),
      pricesOf(row.id),
      flagsOf(row.id),
      today,
    ),
  );
}

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */

const SLICE = 1000;

/** The value the insert was refused with, for "on conflict do update". */
const incoming = (column: { name: string }) => sql.raw(`excluded."${column.name}"`);

/** Adds items or replaces the ones with the same number, along with everything that hangs off them. */
export async function writeItems(tx: Db, organizationId: string, skus: Sku[]): Promise<void> {
  const rows = skus.map((sku) => itemToRows(organizationId, sku));
  const ids = skus.map((sku) => sku.id);
  await inSlices(rows, SLICE, (slice) =>
    tx
      .insert(items)
      .values(slice.map((r) => r.item))
      .onConflictDoUpdate({
        target: [items.organizationId, items.id],
        set: {
          mpn: incoming(items.mpn),
          brand: incoming(items.brand),
          description: incoming(items.description),
          kind: incoming(items.kind),
          category: incoming(items.category),
          attrs: incoming(items.attrs),
          uom: incoming(items.uom),
          packQty: incoming(items.packQty),
          packUnit: incoming(items.packUnit),
          packLabel: incoming(items.packLabel),
          cost: incoming(items.cost),
          list: incoming(items.list),
          leadDays: incoming(items.leadDays),
          aliases: incoming(items.aliases),
          compliance: incoming(items.compliance),
          updatedAt: sql`now()`,
        },
      }),
  );
  for (const table of [itemStock, itemSubstitutes, itemCrossReferences] as const) {
    await inSlices(ids, SLICE, (slice) =>
      tx
        .delete(table)
        .where(and(eq(table.organizationId, organizationId), inArray(table.itemId, slice))),
    );
  }
  await inSlices(rows.flatMap((r) => r.stock), SLICE, (s) => tx.insert(itemStock).values(s));
  // After all items are in, because a substitute may come later in the same list.
  await inSlices(rows.flatMap((r) => r.substitutes), SLICE, (s) =>
    tx.insert(itemSubstitutes).values(s),
  );
  await inSlices(rows.flatMap((r) => r.crossReferences), SLICE, (s) =>
    tx.insert(itemCrossReferences).values(s),
  );
}

export async function writeCustomers(
  tx: Db,
  organizationId: string,
  accounts: Customer[],
  today: Date,
): Promise<void> {
  const rows = accounts.map((account) => customerToRows(organizationId, account, today));
  const ids = accounts.map((account) => account.id);
  await inSlices(rows, SLICE, (slice) =>
    tx
      .insert(customers)
      .values(slice.map((r) => r.customer))
      .onConflictDoUpdate({
        target: [customers.organizationId, customers.id],
        set: {
          name: incoming(customers.name),
          trade: incoming(customers.trade),
          tier: incoming(customers.tier),
          branch: incoming(customers.branch),
          terms: incoming(customers.terms),
          taxExempt: incoming(customers.taxExempt),
          address: incoming(customers.address),
          updatedAt: sql`now()`,
        },
      }),
  );
  for (const table of [customerContacts, customerDomains, customerPrices, customerFlags] as const) {
    await inSlices(ids, SLICE, (slice) =>
      tx
        .delete(table)
        .where(and(eq(table.organizationId, organizationId), inArray(table.customerId, slice))),
    );
  }
  await inSlices(rows.flatMap((r) => r.contacts), SLICE, (s) => tx.insert(customerContacts).values(s));
  await inSlices(rows.flatMap((r) => r.domains), SLICE, (s) => tx.insert(customerDomains).values(s));
  await inSlices(rows.flatMap((r) => r.prices), SLICE, (s) => tx.insert(customerPrices).values(s));
  await inSlices(rows.flatMap((r) => r.flags), SLICE, (s) => tx.insert(customerFlags).values(s));
}

export async function writeRules(tx: Db, organizationId: string, rules: MarginRule[]): Promise<void> {
  if (rules.length === 0) return;
  await tx
    .insert(marginRules)
    .values(rulesToRows(organizationId, rules))
    .onConflictDoUpdate({
      target: [marginRules.organizationId, marginRules.category, marginRules.tier],
      set: { target: incoming(marginRules.target), floor: incoming(marginRules.floor) },
    });
}
