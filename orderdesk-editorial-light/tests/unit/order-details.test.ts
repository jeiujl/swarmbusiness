import { describe, expect, it } from "vitest";
import { billNote, dayNote } from "@/components/order/details";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { indexBook } from "@/lib/book";
import { pastedDoc } from "@/lib/documents";
import { runEngine } from "@/lib/engine";
import { DEFAULT_BRAND } from "@/data/company";
import { quoteSheet } from "@/lib/export/quote-sheet";
import { buildQuote, readWith, workingOrder } from "@/lib/order";
import {
  changeTo,
  contactOf,
  detailsIn,
  dayToMeet,
  isByHand,
  lacksAddress,
  wayDetails,
  wayOf,
  withDetails,
  type DetailsChange,
} from "@/lib/order-details";
import type { OrderHeader } from "@/lib/types";
import { account, item } from "./make-orders";

/** What the customer said on the phone, put on the order beside what they wrote. */

const HEADER: OrderHeader = {
  customerId: "C-1",
  customerMatchedBy: "Email domain",
  contact: "Rick Halloran",
  po: { value: "88341", span: { start: 10, end: 15 } },
  job: null,
  needBy: { value: "2027-01-13", span: { start: 20, end: 28 } },
  rush: { value: "ASAP", span: { start: 30, end: 34 } },
  shipTo: { value: "Perryville Rd job", span: { start: 40, end: 57 } },
  delivery: "delivery",
  noSubs: false,
};

describe("details of an order", () => {
  it("are as they wrote them until somebody changes one", () => {
    expect(withDetails(HEADER, undefined)).toBe(HEADER);
    expect(withDetails(HEADER, {})).toBe(HEADER);
    const now = withDetails(HEADER, { job: "Unit 4" });
    expect(now).toMatchObject({ po: HEADER.po, needBy: HEADER.needBy, rush: HEADER.rush, shipTo: HEADER.shipTo });
  });

  it("have no words in the document when a person set them, and say so", () => {
    const now = withDetails(HEADER, { po: "88999", job: "Unit 4", contact: "Denise Okafor", company: "Keller Grain" });
    expect(now).toMatchObject({
      po: { value: "88999", span: null },
      job: { value: "Unit 4", span: null },
      contact: "Denise Okafor",
      company: "Keller Grain",
    });
    for (const field of ["po", "job", "contact", "company"] as const) expect(isByHand(now, field), field).toBe(true);
    for (const field of ["needBy", "shipTo", "delivery", "rush"] as const) expect(isByHand(now, field), field).toBe(false);
  });

  it("can be taken off, and blank is off as well", () => {
    const off = withDetails(HEADER, { po: null, needBy: null, shipTo: "   ", contact: "" });
    expect(off).toMatchObject({ po: null, needBy: null, shipTo: null, contact: null });
    expect(isByHand(off, "po")).toBe(true);
    expect(isByHand(off, "shipTo")).toBe(true);
  });

  it("stay theirs, words and all, when somebody sets what they wrote", () => {
    expect(withDetails(HEADER, { po: "88341", delivery: "delivery", rush: true, needBy: "2027-01-13" })).toBe(HEADER);
  });

  it("leave a tidy order alone when it is changed twice", () => {
    const first = withDetails(HEADER, { po: "88999", delivery: "will-call" });
    expect(HEADER.byHand).toBeUndefined();
    expect(first.po?.value).toBe("88999");
  });
});

describe("how it leaves", () => {
  it("is one of three ways, whoever said so", () => {
    expect(wayOf(HEADER)).toBe("courier");
    expect(wayOf({ ...HEADER, rush: null })).toBe("truck");
    expect(wayOf({ ...HEADER, delivery: "will-call" })).toBe("will-call");
    for (const way of ["truck", "courier", "will-call"] as const) {
      for (const before of [HEADER, { ...HEADER, rush: null }, { ...HEADER, delivery: "will-call" as const }]) {
        expect(wayOf(withDetails(before, wayDetails(way))), way).toBe(way);
      }
    }
  });

  it("keeps their hurry on an order they pick up", () => {
    expect(withDetails(HEADER, wayDetails("will-call")).rush).toEqual(HEADER.rush);
  });
});

describe("what is left to keep", () => {
  const wanted = (change: DetailsChange) => ({ ...detailsIn(HEADER), ...change });

  it("is only what differs from their words", () => {
    expect(changeTo(HEADER, wanted({ po: "88999" }))).toEqual({ po: "88999" });
    expect(changeTo(HEADER, wanted({ needBy: null, shipTo: " Perryville Rd job " }))).toEqual({ needBy: null });
  });

  it("is nothing when all of it is back to their words", () => {
    expect(changeTo(HEADER, wanted({}))).toBeUndefined();
  });
});

describe("the day they need it by", () => {
  it("can still be met on the day itself, and not the day after", () => {
    const on = (day: number, hour: number) => dayToMeet(HEADER, new Date(2027, 0, day, hour));
    expect(on(12, 9)).toBe("2027-01-13");
    expect(on(13, 23)).toBe("2027-01-13");
    expect(on(14, 0)).toBeNull();
    expect(dayToMeet({ ...HEADER, needBy: null }, new Date(2027, 0, 12))).toBeNull();
  });
});

describe("the contact", () => {
  const from = { name: "Rick Halloran", email: "rick@halloranpike.example" };
  it("is whoever wrote, unless somebody says otherwise", () => {
    const read = { ...HEADER, contact: null };
    expect(contactOf(read, { from })).toBe("Rick Halloran");
    expect(contactOf(withDetails(read, { contact: "Denise Okafor" }), { from })).toBe("Denise Okafor");
    // Taken off, and the sender does not come back in its place.
    expect(contactOf(withDetails(HEADER, { contact: null }), { from })).toBeNull();
    expect(contactOf(withDetails(read, { contact: null }), { from })).toBeNull();
  });
});

/* ------------------------------------------------------------------ */

const NEAR = item("BR20A", 10);
const FAR = item("QO20A", 10, {
  stock: { RFD: 0, MSN: 0, DBQ: 40 },
  subs: [{ skuId: NEAR.id, grade: "direct", note: "Fits the same panel." }],
});
const BOOK = indexBook({
  version: "details",
  customers: [account("C-1", "Test Mechanical", { address: ["1 Mill St", "Rockford, IL 61101"], taxExempt: false })],
  skus: [NEAR, FAR],
});

function orderFrom(text: string, details?: DetailsChange, customerId: string | null = "C-1") {
  const doc = { ...pastedDoc(text, new Date(2027, 0, 12, 10, 30)), from: { name: "Wes Hagemann", email: "wes@kpgrain.example" } };
  const read = runEngine({ text, from: doc.from, receivedAt: doc.receivedAt, customerId, rules: DEFAULT_MARGIN_RULES }, BOOK);
  const { result, ctx } = readWith(read, details, { receivedAt: doc.receivedAt, rules: DEFAULT_MARGIN_RULES, customerId, book: BOOK });
  const order = workingOrder(result, {}, ctx);
  const quote = buildQuote(result, {}, ctx, { id: "Q-1", revision: 1, doc, approvedAt: new Date(2027, 0, 12, 11), by: "Renee Kowalczyk", seconds: 1, touches: 1 });
  return { read, result, ctx, order, quote };
}

describe("everything after it", () => {
  it("follows the way it leaves: freight, tax and the quote", () => {
    const sent = orderFrom("10 QO20A\nneed these ASAP");
    expect(sent.order.totals).toMatchObject({ freight: 65, freightLabel: "Rush courier" });
    const picked = orderFrom("10 QO20A\nneed these ASAP", { delivery: "will-call" });
    expect(picked.order.totals).toMatchObject({ freight: 0, freightLabel: "Will call" });
    expect(picked.order.totals.total).toBeLessThan(sent.order.totals.total);
    expect(picked.quote).toMatchObject({ delivery: "will-call", rush: true });
    expect(orderFrom("10 QO20A\nneed these ASAP", { rush: false }).quote).toMatchObject({ delivery: "delivery", rush: false });
  });

  it("asks for a substitute when the new day is too soon for the item, and not when there is time", () => {
    expect(orderFrom("10 QO20A").result.lines[0].substitute).toBeNull();
    const soon = orderFrom("10 QO20A", { needBy: "2027-01-12" });
    expect(soon.ctx.needByDays).toBe(0);
    expect(soon.result.lines[0].substitute).toMatchObject({ skuId: NEAR.id });
    expect(soon.order.lines[0].issues.map(({ code }) => code)).toContain("late");
    expect(orderFrom("10 QO20A\nneed by today", { needBy: null }).result.lines[0].substitute).toBeNull();
  });

  it("answers the notice that a PO is missing", () => {
    const flagged = indexBook({ ...BOOK, version: "flagged", customers: [account("C-1", "Test Mechanical", { flags: [{ kind: "po-required", note: "Needs a PO." }] })], skus: [NEAR, FAR] });
    const read = runEngine({ text: "10 QO20A", receivedAt: new Date(2027, 0, 12).toISOString(), customerId: "C-1" }, flagged);
    const notices = (details?: DetailsChange) => {
      const { result, ctx } = readWith(read, details, { receivedAt: new Date(2027, 0, 12).toISOString(), rules: DEFAULT_MARGIN_RULES, customerId: "C-1", book: flagged });
      return workingOrder(result, {}, ctx).notices.length;
    };
    expect(notices()).toBe(1);
    expect(notices({ po: "88341" })).toBe(0);
  });

  it("names a walk-in on the quote, and an account goes by its own name", () => {
    expect(orderFrom("10 QO20A", undefined, null).quote.customer.name).toBe("Counter sale");
    expect(orderFrom("10 QO20A", { company: "K&P Grain" }, null).quote.customer.name).toBe("K&P Grain");
    expect(orderFrom("10 QO20A", { company: "K&P Grain" }).quote.customer.name).toBe("Test Mechanical");
  });

  it("puts the contact on the quote, or leaves it off", () => {
    expect(orderFrom("10 QO20A").quote.contact).toBe("Wes Hagemann");
    expect(orderFrom("10 QO20A", { contact: "Denise Okafor" }).quote.contact).toBe("Denise Okafor");
    expect(orderFrom("10 QO20A", { contact: null }).quote.contact).toBeNull();
  });

  it("does not print a day that had passed when the quote was filed", () => {
    // Filed on January 12.
    const needBy = (day: string) => orderFrom("10 QO20A", { needBy: day }).quote.needBy;
    expect(needBy("2027-01-11")).toBeNull();
    expect(needBy("2027-01-12")).toBe("2027-01-12");
    expect(needBy("2027-01-13")).toBe("2027-01-13");
    expect(orderFrom("10 QO20A", { needBy: "2027-01-11" }).result.header.needBy, "the order still says what they wrote").toMatchObject({ value: "2027-01-11" });
  });

  it("prints a day far ahead with its year", () => {
    const neededBy = (day: string) => quoteSheet(orderFrom("10 QO20A", { needBy: day }).quote, DEFAULT_BRAND).facts.find(({ label }) => label === "Needed by")?.value;
    expect(neededBy("2027-01-14")).toBe("Thu, Jan 14");
    expect(neededBy("2028-01-14")).toBe("Jan 14, 2028");
  });

  it("knows when goods go out and nobody said where", () => {
    const lacks = (details?: DetailsChange, customerId: string | null = null) => {
      const { result, order } = orderFrom("10 QO20A", details, customerId);
      return lacksAddress(result.header, order);
    };
    expect(lacks()).toBe(true);
    expect(lacks({ shipTo: "12 Elevator Rd, Durand, IL" })).toBe(false);
    expect(lacks({ delivery: "will-call" })).toBe(false);
    expect(lacks(undefined, "C-1")).toBe(false);
  });
});

describe("what a change does, said before it is saved", () => {
  const text = "10 QO20A\nneed these ASAP";
  const bill = (details?: DetailsChange, message = text) => orderFrom(message, details);

  it("names the freight it takes off or puts on, and the new total", () => {
    const sent = bill();
    const total = ({ order }: typeof sent) => `$${order.totals.total.toFixed(2)}`;
    const picked = bill({ delivery: "will-call" });
    expect(billNote(sent, picked)).toBe(`Takes the $65.00 courier off. The total goes from ${total(sent)} to ${total(picked)}.`);
    expect(billNote(picked, sent)).toBe(`Puts $65.00 on for the courier. The total goes from ${total(picked)} to ${total(sent)}.`);
    const truck = bill({ rush: false });
    expect(billNote(sent, truck)).toMatch(/^Our truck is \$35\.00, the courier was \$65\.00\. The total goes/);
    expect(billNote(truck, sent)).toMatch(/^The courier is \$65\.00, our truck was \$35\.00\. The total goes/);
    expect(billNote(truck, picked)).toMatch(/^Takes the \$35\.00 for our truck off\. The total goes/);
    expect(billNote(picked, truck)).toMatch(/^Puts \$35\.00 on for our truck\. The total goes/);
  });

  it("says nothing about money that stays the same", () => {
    expect(billNote(bill(), bill({ po: "88341", contact: "Denise Okafor" }))).toBeNull();
    // Nothing on it has a price yet, so nothing is charged for bringing it.
    expect(billNote(bill(undefined, "2 of the usual"), bill({ delivery: "will-call" }, "2 of the usual"))).toBeNull();
  });

  it("names the lines another day is too soon for, or leaves time for", () => {
    const calm = bill(undefined, "10 QO20A\n5 BR20A\n3 QO20A");
    const soon = bill({ needBy: "2027-01-12" }, "10 QO20A\n5 BR20A\n3 QO20A");
    expect(dayNote(calm.order, soon.order)).toBe("Lines 1 and 3 do not make it by then.");
    expect(dayNote(soon.order, calm.order)).toBe("Lines 1 and 3 make it in time.");
    expect(dayNote(calm.order, calm.order)).toBeNull();
  });
});
