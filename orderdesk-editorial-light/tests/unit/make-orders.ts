import { indexBook, type BookIndex } from "@/lib/book";
import { newWork, withFloors, type FloorOverrides, type OpenOrder, type Work } from "@/lib/desk";
import { isoDay } from "@/lib/format";
import { standingOf, type InboxRow } from "@/lib/inbox";
import { orderContext, readiness, workingOrder } from "@/lib/order";
import type { Customer, Issue, OrderLine, Person, Sku, SourceDoc } from "@/lib/types";

/**
 * Orders put together by hand, on a catalog small enough to check in your head.
 * The rules about lists, runs and approvals are tested on these, so they do not
 * depend on how well a request is read or on the demo's data.
 */

/** A Tuesday. */
export const NOW = new Date(2027, 0, 12, 10, 30);

export const RENEE: Person = { id: "renee", name: "Renee Kowalczyk", role: "rep", title: "Inside sales", branch: "RFD" };
export const DALE: Person = { id: "dale", name: "Dale Brandt", role: "manager", title: "Branch manager", branch: "RFD" };

export const item = (mpn: string, cost: number, more: Partial<Sku> = {}): Sku => ({
  id: `TST-${mpn}`,
  mpn,
  brand: "Test",
  description: `BREAKER ${mpn}`,
  kind: "breaker",
  category: "breakers",
  attrs: {},
  uom: "EA",
  cost,
  list: cost * 3,
  stock: { RFD: 100, MSN: 0, DBQ: 0 },
  leadDays: 4,
  aliases: [],
  subs: [],
  replaces: [],
  ...more,
});

export const account = (id: string, name: string, more: Partial<Customer> = {}): Customer => ({
  id,
  name,
  trade: "HVAC contractor",
  tier: "contract", // breakers: 26% target, 19% floor
  contacts: [],
  domains: [],
  branch: "RFD",
  terms: "Net 30",
  taxExempt: true,
  address: [],
  lastPaid: {},
  ...more,
});

export const BOOK: BookIndex = indexBook({
  version: "test",
  customers: [
    account("C-1", "Test Mechanical"),
    account("C-2", "Aster Electric"),
    account("C-3", "Slate Plumbing", { flags: [{ kind: "credit-hold", note: "Cash until the balance is paid down." }] }),
  ],
  skus: [
    item("PLAIN1", 10),
    item("PLAIN2", 100),
    item("SHORT1", 10, {
      stock: { RFD: 2, MSN: 0, DBQ: 0 },
      subs: [{ skuId: "TST-PLAIN1", grade: "direct", note: "Same frame." }],
    }),
  ],
});

export interface LineSpec {
  /** Null when nothing matched. */
  mpn?: string | null;
  qty?: number;
  /** Price they named. */
  asked?: number;
  /** What they wrote. */
  text?: string;
  band?: OrderLine["band"];
  alternatives?: string[];
  crossedFrom?: OrderLine["crossedFrom"];
  substitute?: OrderLine["substitute"];
  issues?: Issue[];
  /** They wrote that they want no substitutes. */
  noSubs?: boolean;
  /** Their words that took it off again. */
  leftOff?: OrderLine["leftOff"];
}

export interface OrderSpec {
  title?: string;
  text?: string;
  from?: SourceDoc["from"];
  channel?: SourceDoc["channel"];
  customerId?: string | null;
  /** Hours before NOW. */
  hoursAgo?: number;
  needInDays?: number;
  rush?: string;
  lines?: LineSpec[];
  work?: Partial<Work>;
  floors?: FloorOverrides;
}

const CONFIDENCE = { high: 97, check: 80, low: 50, none: 0 };

export function makeOrder(id: string, spec: OrderSpec = {}): OpenOrder {
  const { hoursAgo = 1, needInDays, rush, customerId = "C-1" } = spec;
  const receivedAt = new Date(NOW.getTime() - hoursAgo * 3_600_000).toISOString();
  const needBy = new Date(NOW);
  needBy.setDate(needBy.getDate() + (needInDays ?? 0));

  const texts = (spec.lines ?? []).map((line) => line.text ?? `${line.qty ?? 1} ${line.mpn ?? "mystery part"}`);
  const text = spec.text ?? texts.join("\n");
  const doc: SourceDoc = {
    id,
    origin: id.startsWith("RFQ") ? "rfq" : "paste",
    channel: spec.channel ?? "email",
    title: spec.title ?? "need a price",
    from: spec.from === undefined ? { name: "Sam Buyer", email: "sam@test.example" } : spec.from,
    receivedAt,
    text,
  };

  const lines = (spec.lines ?? []).map((line, i): OrderLine => {
    const { mpn = "PLAIN1", band = mpn ? "high" : "none" } = line;
    const start = Math.max(0, text.indexOf(texts[i]));
    const candidate = (part: string, confidence: number) => ({
      skuId: `TST-${part}`,
      confidence,
      method: "part-number" as const,
      evidence: [`${part} matches`],
    });
    const uncertain: Issue[] =
      band === "none"
        ? [{ code: "no-match", severity: "stop", message: "Nothing in the catalog matches." }]
        : band === "high"
          ? []
          : [{ code: "low-confidence", severity: band === "check" ? "check" : "stop", message: "Check that this is the right item." }];
    return {
      id: `L${i + 1}`,
      source: { start, end: start + texts[i].length, text: texts[i], parts: [] },
      qty: line.qty ?? 1,
      written: { qty: line.qty ?? null, unit: null },
      conversion: null,
      requestedPrice: line.asked ?? null,
      match: mpn ? candidate(mpn, CONFIDENCE[band]) : null,
      crossedFrom: line.crossedFrom ?? null,
      alternatives: (line.alternatives ?? []).map((part) => candidate(part, 45)),
      band,
      noSubs: line.noSubs ?? false,
      substitute: line.substitute ?? null,
      issues: line.issues ?? uncertain,
      ...(line.leftOff && { leftOff: line.leftOff }),
    };
  });

  const rules = withFloors(spec.floors ?? {});
  const result = {
    header: {
      customerId,
      customerMatchedBy: customerId ? "Email domain" : null,
      contact: null,
      po: null,
      job: null,
      needBy: needInDays === undefined ? null : { value: isoDay(needBy), span: null },
      rush: rush ? { value: rush, span: null } : null,
      shipTo: null,
      delivery: "delivery" as const,
      noSubs: false,
    },
    lines,
    ignored: [],
    remarks: [],
    stages: [],
    ms: 2,
  };
  const work: Work = { ...newWork(BOOK, 0), ...spec.work };
  const ctx = orderContext(result, receivedAt, rules, customerId, BOOK);
  const order = workingOrder(result, work.decisions, ctx);
  return { doc, result, work, ctx, order, readiness: readiness(order) };
}

/** An order as a row of the inbox. */
export function makeRow(id: string, spec: OrderSpec = {}, owner = "renee"): InboxRow {
  const open = makeOrder(id, spec);
  return { id, doc: open.doc, owner, standing: standingOf(open), open };
}
