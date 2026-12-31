import { eq } from "drizzle-orm";
import { PEOPLE, DEFAULT_BRAND } from "@/data/company";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { RFQS } from "@/data/rfqs";
import { DEMO_BOOK } from "@/lib/book";
import { rfqToDoc } from "@/lib/documents";
import { runEngine } from "@/lib/engine";
import type { Brand, MarginRules, Person } from "@/lib/types";
import type { Db } from "@/server/db/client";
import { documentToRow, personToRow } from "@/server/db/map";
import { TO_CHANGE } from "@/server/db/locks";
import { documents, inboundAddresses, orders, organizations, people } from "@/server/db/schema";
import { newId } from "@/server/ids";
import { same } from "@/server/same";
import { raiseVersion, writeCustomers, writeItems, writeRules } from "@/server/services/book";
import type { Desk } from "@/server/services/desk";

/** Setting up an organization: an empty one to go live with, or the demo's. */

export interface NewOrganization {
  id?: string;
  brand: Brand;
  people: Person[];
  rules?: MarginRules;
  /** The first quote will be numbered this. */
  firstQuoteNumber: number;
}

export async function createOrganization(
  tx: Db,
  { id = newId("org"), brand, people: staff, rules = DEFAULT_MARGIN_RULES, firstQuoteNumber }: NewOrganization,
): Promise<string> {
  await tx
    .insert(organizations)
    .values({ id, name: brand.name, brand, nextQuoteNumber: firstQuoteNumber });
  if (staff.length > 0) {
    await tx.insert(people).values(staff.map((person) => personToRow(id, person)));
  }
  await writeRules(tx, id, Object.values(rules));
  return id;
}

export interface OrganizationOnFile {
  id: string;
  name: string;
  brand: Brand;
  inboundAddresses: string[];
}

export async function readOrganization({ db, caller }: Desk): Promise<OrganizationOnFile> {
  const { id } = caller.organization;
  const [row] = await db.select().from(organizations).where(eq(organizations.id, id));
  return { id, name: row.name, brand: row.brand, inboundAddresses: await inboundAddressesOf(db, id) };
}

/** Quotes print what is on file when they are printed, so a new logo shows on earlier quotes too. */
export async function changeBrand(desk: Desk, change: Partial<Brand>): Promise<OrganizationOnFile> {
  const { id } = desk.caller.organization;
  const [row] = await desk.db.select().from(organizations).where(eq(organizations.id, id)).for(TO_CHANGE);
  const brand: Brand = { ...row.brand, ...change };
  const changed = (Object.keys(brand) as (keyof Brand)[]).filter((field) => !same(row.brand[field], brand[field]));
  if (changed.length > 0) {
    await desk.db.update(organizations).set({ brand, name: brand.name }).where(eq(organizations.id, id));
    // Whose mail is ours goes by this address.
    if (changed.includes("email")) await raiseVersion(desk.db, id);
    await desk.audit("organization.changed", id, { fields: changed });
  }
  return readOrganization(desk);
}

export async function inboundAddressesOf(db: Db, organizationId: string): Promise<string[]> {
  const rows = await db
    .select({ address: inboundAddresses.address })
    .from(inboundAddresses)
    .where(eq(inboundAddresses.organizationId, organizationId))
    .orderBy(inboundAddresses.address);
  return rows.map((row) => row.address);
}

/**
 * Mail sent to this address turns into requests for the organization. False if
 * another one has it. There is no call for this: whoever runs the server decides
 * whose mail is whose, not the holder of a key.
 */
export async function addInboundAddress(
  tx: Db,
  organizationId: string,
  address: string,
): Promise<boolean> {
  const wanted = address.trim().toLowerCase();
  const added = await tx
    .insert(inboundAddresses)
    .values({ address: wanted, organizationId })
    .onConflictDoNothing()
    .returning({ address: inboundAddresses.address });
  if (added.length > 0) await raiseVersion(tx, organizationId);
  const [row] = await tx
    .select()
    .from(inboundAddresses)
    .where(eq(inboundAddresses.address, wanted));
  return row.organizationId === organizationId;
}

/**
 * The browser numbers its own quotes from 10432. Starting well above keeps the
 * two apart when a quote approved in the browser is stored here as well.
 */
export const DEMO_FIRST_QUOTE_NUMBER = 20001;

/** The catalog, accounts, rules and people the app ships with, plus its five sample requests. */
export async function createDemoOrganization(tx: Db, id: string, now: Date): Promise<string> {
  await createOrganization(tx, {
    id,
    brand: DEFAULT_BRAND,
    people: PEOPLE,
    firstQuoteNumber: DEMO_FIRST_QUOTE_NUMBER,
  });
  await writeItems(tx, id, DEMO_BOOK.skus);
  await writeCustomers(tx, id, DEMO_BOOK.customers, now);

  const samples = RFQS.filter((rfq) => rfq.sample).map((rfq) => rfqToDoc(rfq, now));
  if (samples.length === 0) return id;
  await tx.insert(documents).values(samples.map((doc) => documentToRow(id, doc)));
  await tx.insert(orders).values(
    samples.map((doc) => {
      const { id: documentId, text, from, title, receivedAt } = doc;
      const result = runEngine(
        { text, from, subject: title, receivedAt, rules: DEFAULT_MARGIN_RULES },
        DEMO_BOOK,
      );
      return {
        organizationId: id,
        id: newId("ord"),
        documentId,
        customerId: result.header.customerId,
        result,
      };
    }),
  );
  return id;
}
