import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_BRAND, PEOPLE } from "@/data/company";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { DEMO_BOOK } from "@/lib/book";
import type { Attrs, Brand, Customer, Person, PriceException, Quote, Sku, SourceDoc } from "@/lib/types";
import { documentFromRow, documentToRow, exceptionFromRow, exceptionToRow } from "@/server/db/map";
import { documents, orders, organizations, priceExceptions } from "@/server/db/schema";
import { inTransaction } from "@/server/db/client";
import { newId } from "@/server/ids";
import { loadBook, readCustomers, readItems, writeCustomers, writeItems } from "@/server/services/book";
import { listPeople } from "@/server/services/catalog";
import { createOrganization } from "@/server/services/organizations";
import { auditor } from "@/server/services/audit";
import { fileQuote, readQuotes } from "@/server/services/quotes";
import type { Caller } from "@/server/http/auth";
import { startServer, type TestServer } from "./support/server";

/**
 * Every field of the shapes in types.ts, through the database and back.
 *
 * Full<T> makes the optional ones required. So a field that is added to types.ts
 * stops this file from compiling, and once it is filled in here, it has to come
 * back from the database for the test to pass.
 */

type Full<T> = T extends (infer One)[]
  ? Full<One>[]
  : T extends object
    ? { [K in keyof T]-?: Full<NonNullable<T[K]>> }
    : T;

const ATTRS: Full<Attrs> = {
  amps: 20,
  poles: 2,
  volts: "208/240",
  coil: "24",
  mfd: "45/5",
  hp: "1/3",
  rpm: 1075,
  phase: 3,
  awg: "2/0",
  cable: "12/2",
  stranding: "stranded",
  size: "1-1/4",
  dims: "20x25x1",
  lengthFt: 500,
  color: "black",
  material: "copper",
  merv: 13,
  refrigerant: "R-454B",
  weightLb: 20.5,
  family: "QO",
  shape: "round",
  gang: 2,
  code: "3VX500",
};

const FULL_ITEM: Full<Sku> = {
  id: "TST-1",
  mpn: 'A "B" 1/2 % _ \\',
  brand: "Square D",
  description: "TEST ITEM, 1/2 IN X 10 FT",
  kind: "breaker",
  category: "breakers",
  attrs: ATTRS,
  uom: "RL",
  pack: { qty: 2500, unit: "FT", label: "2500 ft reel" },
  cost: 0.1234,
  list: 12345.6789,
  stock: { RFD: 3, MSN: 0, DBQ: 12 },
  leadDays: 21,
  aliases: ["b", "a", "a'c"],
  subs: [
    { skuId: "TST-3", grade: "upgrade", note: "Meets or exceeds it." },
    { skuId: "TST-2", grade: "direct", note: "Same form, fit and function." },
  ],
  replaces: [
    { brand: "Siemens", mpn: "Q220" },
    { brand: "Eaton", mpn: "BR220" },
  ],
  compliance: "epa-608",
};

/** The same with everything optional left out. */
const BARE_ITEM: Sku = {
  id: "TST-2",
  mpn: "BARE",
  brand: "Eaton",
  description: "BARE ITEM",
  kind: "fuse",
  category: "fuses",
  attrs: {},
  uom: "EA",
  cost: 1,
  list: 2,
  stock: { RFD: 0, MSN: 0, DBQ: 0 },
  leadDays: 0,
  aliases: [],
  subs: [],
  replaces: [],
};

const UPGRADE: Sku = { ...BARE_ITEM, id: "TST-3", mpn: "UPGRADE" };

const FULL_ACCOUNT: Full<Customer> = {
  id: "C-1",
  name: "O'Neil & Sons",
  trade: "HVAC contractor",
  tier: "key",
  contacts: [
    { name: "Zoe Larkin", email: "zoe@oneil.example", phone: "815-555-0101" },
    { name: "Abe Larkin", email: "abe@oneil.example", phone: "815-555-0102" },
  ],
  domains: ["oneil.example", "mail.oneil.example"],
  branch: "MSN",
  terms: "2% 10, Net 30",
  taxExempt: true,
  address: ["O'Neil & Sons", "Dock 4", "Madison, WI 53703"],
  lastPaid: { "TST-1": { price: 9.8765, daysAgo: 0 }, "TST-2": { price: 1.5, daysAgo: 400 } },
  flags: [
    { kind: "ship-complete", note: "No partial deliveries." },
    { kind: "po-required", note: "Nothing is paid without a PO." },
    { kind: "credit-hold", note: "Two invoices are past due." },
  ],
};

const FULL_DOCUMENT: Full<SourceDoc> = {
  id: "doc-1",
  origin: "file",
  channel: "pdf",
  title: "Panel swap  (2nd try)",
  from: { name: "Zoe Larkin", email: "zoe@oneil.example" },
  receivedAt: "2026-11-01T05:59:59.999Z",
  text: "\n  12\tQO120 \r\n\n3 \u00bd\" EMT  \u2013 \ud83d\udd0c\n",
  attachment: { filename: "list (1).pdf", kind: "scan", cover: "See attached.\n\nZoe" },
};

const FULL_EXCEPTION: Full<PriceException> = {
  price: 7.1234,
  reason: "Matching a quote.",
  was: 8.25,
  askedBy: "Ana Ruiz",
  askedAt: "2026-12-01T10:00:00.001Z",
  status: "approved",
  decidedBy: "Lou Brandt",
  decidedAt: "2026-12-01T10:05:00.000Z",
  granted: 7.5,
  note: "This job only.",
  terms: { skuId: "SQD-QO120", uom: "EA", qty: 12.5, cost: 6.0123, floorPrice: 7.6, customerId: "C-1" },
};

const FULL_QUOTE: Full<Quote> = {
  id: "Q-77",
  formerIds: ["Q-75", "Q-76"],
  revision: 1,
  rfqId: "rfq-1",
  sourceTitle: "Panel swap",
  channel: "text",
  receivedAt: "2026-03-08T07:59:59.000Z",
  createdAt: "2026-03-08T08:00:00.123Z",
  validUntil: "2026-04-07T08:00:00.123Z",
  customer: {
    id: "C-1",
    name: "O'Neil & Sons",
    address: ["O'Neil & Sons", "Dock 4", "Madison, WI 53703"],
    terms: "2% 10, Net 30",
    tier: "key",
  },
  contact: "Zoe Larkin, zoe@oneil.example",
  po: "00412",
  job: "Main St",
  needBy: "2026-03-13",
  rush: true,
  delivery: "will-call",
  shipTo: "Gate B\nMadison",
  branch: "MSN",
  lines: [
    {
      position: 1,
      skuId: "TST-1",
      mpn: "QO220",
      brand: "Square D",
      description: "TEST ITEM",
      asWritten: "2.5 rls that wire",
      qty: 2.5,
      uom: "RL",
      unitPrice: 0.1575,
      extended: 0.39,
      cost: 0.1234,
      marginPct: 0.21651,
      recovered: 0.02,
      recoveredFrom: "last-paid",
      exception: { reason: "Matching a quote.", approvedBy: "Lou Brandt" },
      vendor: "Midwest Supply",
      floorPct: 0.2,
      category: "wire",
      availability: "Ships in 6 days",
      substitution: { kind: "cross-reference", note: "Replaces Siemens Q220." },
      compliance: "hazmat-ground",
      under: "Release 2, about 2 weeks out",
    },
    {
      position: 2,
      skuId: "TST-2",
      mpn: "BARE",
      brand: "Eaton",
      description: "BARE ITEM",
      asWritten: "1 bare",
      qty: 1,
      uom: "EA",
      unitPrice: 2,
      extended: 2,
      cost: 1,
      marginPct: 0.5,
      recovered: 0,
      recoveredFrom: "tier",
      exception: { reason: "", approvedBy: "" },
      vendor: "",
      floorPct: 0,
      category: "fuses",
      availability: "In stock, Madison",
      substitution: { kind: "stand-in", note: "" },
      compliance: "epa-608",
      under: "",
    },
  ],
  notQuoted: [{ text: "that thing\nfrom last time", reason: "Not found in the catalog" }],
  notices: [{ kind: "credit-hold", note: "Two invoices are past due." }],
  totals: {
    lines: 2,
    subtotal: 2.39,
    cost: 1.31,
    marginPct: 0.451883,
    freight: 0,
    freightLabel: "Will call",
    tax: 0,
    total: 2.39,
    recovered: 0.02,
  },
  approval: { by: "Ana Ruiz", seconds: 61.5, touches: 3 },
  events: [
    { kind: "approved", at: "2026-03-08T08:00:00.123Z", by: "Ana Ruiz", note: "Quoted from the truck.", revision: 1 },
    // Entered later, for an earlier moment. The order they were added in is the order they keep.
    { kind: "sent", at: "2026-03-08T07:00:00.000Z", by: "Ana Ruiz", note: "By hand", revision: 1 },
  ],
};

const NO_CATALOG_FIELDS = {
  recoveredFrom: undefined,
  exception: undefined,
  vendor: undefined,
  floorPct: undefined,
  category: undefined,
  substitution: undefined,
  compliance: undefined,
  under: undefined,
};

let server: TestServer;
let org: string;
/** Later than every date above, and at an hour when the date differs between time zones. */
const NOW = new Date("2026-12-25T23:30:00.000Z");

beforeAll(async () => {
  server = await startServer();
  org = newId("org");
  await inTransaction(server.db, (tx) =>
    createOrganization(tx, { id: org, brand: DEFAULT_BRAND, people: PEOPLE, firstQuoteNumber: 1 }),
  );
});
afterAll(() => server.close());

describe("what goes into the database comes back as it was", () => {
  it("items, full and bare", async () => {
    await inTransaction(server.db, (tx) => writeItems(tx, org, [FULL_ITEM, BARE_ITEM, UPGRADE]));
    expect(await readItems(server.db, org)).toStrictEqual([FULL_ITEM, BARE_ITEM, UPGRADE]);
    expect(await readItems(server.db, org, ["TST-2"])).toStrictEqual([BARE_ITEM]);
  });

  it("items that are written again, without anything left of the first time", async () => {
    const after: Sku = { ...BARE_ITEM, id: FULL_ITEM.id, cost: 3.5, stock: { RFD: 1, MSN: 2, DBQ: 3 } };
    await inTransaction(server.db, (tx) => writeItems(tx, org, [after]));
    expect(await readItems(server.db, org, [after.id])).toStrictEqual([after]);
    await inTransaction(server.db, (tx) => writeItems(tx, org, [FULL_ITEM]));
    expect(await readItems(server.db, org, [after.id])).toStrictEqual([FULL_ITEM]);
  });

  it("accounts, full and bare", async () => {
    const { flags, ...rest } = FULL_ACCOUNT;
    expect(flags).toHaveLength(3);
    const bare: Customer = { ...rest, id: "C-2", contacts: [], domains: [], address: [], lastPaid: {} };
    await inTransaction(server.db, (tx) => writeCustomers(tx, org, [FULL_ACCOUNT, bare], NOW));
    expect(await readCustomers(server.db, org, NOW)).toStrictEqual([FULL_ACCOUNT, bare]);
  });

  it("the day of a price, which is then one day longer ago every day", async () => {
    const tomorrow = new Date(NOW.getTime() + 24 * 60 * 60 * 1000);
    const [account] = await readCustomers(server.db, org, tomorrow, ["C-1"]);
    expect(account.lastPaid).toEqual({
      "TST-1": { price: 9.8765, daysAgo: 1 },
      "TST-2": { price: 1.5, daysAgo: 401 },
    });
  });

  it("documents, with their line breaks and symbols, full and bare", async () => {
    const bare: SourceDoc = {
      id: "doc-2",
      origin: "paste",
      channel: "text",
      title: "",
      from: null,
      receivedAt: "2026-07-01T00:00:00.000Z",
      text: "x",
    };
    const nameOnly: SourceDoc = { ...bare, id: "doc-3", from: { name: "Counter" } };
    const all: SourceDoc[] = [FULL_DOCUMENT, bare, nameOnly];
    await server.db.insert(documents).values(all.map((doc) => documentToRow(org, doc)));
    const rows = await server.db.select().from(documents).where(eq(documents.organizationId, org)).orderBy(documents.id);
    expect(rows.map(documentFromRow)).toStrictEqual(all);
  });

  it("price exceptions, answered and waiting", async () => {
    const [order] = await server.db
      .insert(orders)
      .values({ organizationId: org, id: newId("ord"), documentId: "doc-2", customerId: null, result: { lines: [] } as never })
      .returning();
    const waiting: PriceException = { price: 5, reason: "", askedBy: "Ana Ruiz", askedAt: FULL_EXCEPTION.askedAt, status: "waiting" };
    const all = [FULL_EXCEPTION, waiting];
    await server.db
      .insert(priceExceptions)
      .values(all.map((exception, i) => exceptionToRow(org, `exc_${i}`, order.id, `L${i + 1}`, exception)));
    const rows = await server.db
      .select()
      .from(priceExceptions)
      .where(eq(priceExceptions.organizationId, org))
      .orderBy(priceExceptions.id);
    expect(rows.map(exceptionFromRow)).toStrictEqual(all);
  });

  it("quotes, full and bare, revision by revision", async () => {
    const { shipTo, ...rest } = FULL_QUOTE;
    expect(shipTo).toBeTruthy();
    const [first] = FULL_QUOTE.lines;
    const bareLine = JSON.parse(JSON.stringify({ ...first, ...NO_CATALOG_FIELDS })) as Quote["lines"][number];
    const bare: Quote = {
      ...rest,
      id: "Q-78",
      rfqId: null,
      customer: { ...FULL_QUOTE.customer, id: null },
      contact: null,
      po: null,
      job: null,
      needBy: null,
      lines: [bareLine],
      notQuoted: [],
      notices: [],
      events: [{ kind: "approved", at: FULL_QUOTE.createdAt, by: "Ana Ruiz" }],
    };
    const file = (quote: Quote, eventsOnFile: number) =>
      inTransaction(server.db, (tx) => {
        const { audit } = auditor(tx, { organizationId: org, by: "Ana Ruiz" });
        return fileQuote({ db: tx, now: new Date(), audit }, org, quote, { eventsOnFile });
      });
    await file(FULL_QUOTE, 0);
    await file(bare, 0);
    const read = async (...ids: string[]) => (await readQuotes(server.db, org, ids)).map(({ quote }) => quote);
    expect(await read("Q-78", "Q-77")).toStrictEqual([bare, FULL_QUOTE]);

    const again: Quote = {
      ...FULL_QUOTE,
      revision: 2,
      lines: [FULL_QUOTE.lines[1]],
      events: [...FULL_QUOTE.events, { kind: "revised", at: "2026-03-09T08:00:00.000Z", by: "Ana Ruiz" }],
    };
    await file(again, 2);
    expect(await read("Q-77")).toStrictEqual([again]);
  });

  it("the letterhead, the people and the margin rules", async () => {
    const brand: Full<Omit<Brand, "logo">> & Pick<Brand, "logo"> = {
      ...DEFAULT_BRAND,
      logo: "data:image/png;base64,iVBORw0KGgo=",
    };
    await server.db.update(organizations).set({ brand }).where(eq(organizations.id, org));
    const [row] = await server.db.select().from(organizations).where(eq(organizations.id, org));
    expect(row.brand).toStrictEqual(brand);

    const caller = { organization: { id: org } } as Caller;
    const staff: Full<Person>[] = PEOPLE;
    const byId = (a: Person, b: Person) => (a.id < b.id ? -1 : 1);
    expect([...(await listPeople({ db: server.db, caller }))].sort(byId)).toStrictEqual([...staff].sort(byId));

    const desk = await loadBook(server.db, { id: org, deskVersion: row.deskVersion }, NOW);
    expect(desk.rules).toStrictEqual(DEFAULT_MARGIN_RULES);
  });
});

describe("the demo", () => {
  it("has the same catalog and accounts in the database as in the browser", async () => {
    const demo = newId("org");
    await inTransaction(server.db, async (tx) => {
      await createOrganization(tx, { id: demo, brand: DEFAULT_BRAND, people: PEOPLE, firstQuoteNumber: 1 });
      await writeItems(tx, demo, DEMO_BOOK.skus);
      await writeCustomers(tx, demo, DEMO_BOOK.customers, NOW);
    });
    const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);
    expect(await readItems(server.db, demo)).toEqual([...DEMO_BOOK.skus].sort(byId));
    expect(await readCustomers(server.db, demo, NOW)).toEqual([...DEMO_BOOK.customers].sort(byId));
  });
});
