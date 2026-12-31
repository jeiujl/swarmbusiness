import { describe, expect, it } from "vitest";
import { CUSTOMERS } from "@/data/customers";
import { asksOn } from "@/lib/asks";
import { ledgerTotals } from "@/lib/export/ledger";
import { askRecord, requestRecord } from "@/lib/export/report-gather";
import { weeksIn } from "@/lib/export/report-margin";
import { dollars, each, listed, number, quoteList, table, timeToAnswer, words } from "@/lib/export/report-model";
import type { Records, ReportFilters, RequestRecord } from "@/lib/export/report-records";
import { fillingOf } from "@/lib/export/report-short";
import { money, waited } from "@/lib/format";
import { availabilityLabel } from "@/lib/order";
import type { Quote, StockCheck } from "@/lib/types";
import { at, COUNTER, DORSEY, event, filed, KETTLE, line } from "./export-fixtures";
import { ask, RENEE, reportOf, request, tableIn, texts, TOMAS } from "./export-report-fixtures";
import { makeOrder, makeRow } from "./make-orders";

/** Each report on a few quotes whose sums can be checked by hand. */

/* ------------------------------------------------------------------ */

describe("desk summary", () => {
  const won = filed("Q-10504", at(1, 12, 8, 20), { receivedAt: at(1, 12, 8), approval: { by: RENEE, seconds: 60, touches: 1 } }, event("sent", at(1, 12, 9)), event("won", at(1, 13)));
  const lost = filed(
    "Q-10503",
    at(1, 11, 9, 40),
    { receivedAt: at(1, 11, 9), customer: KETTLE, approval: { by: RENEE, seconds: 120, touches: 1 }, lines: [line(1), line(2, { qty: 5, unitPrice: 20, extended: 100 })] },
    event("sent", at(1, 11, 10)),
    event("lost", at(1, 13), "Price: 4% over"),
  );
  const sent = filed("Q-10502", at(1, 8, 11), { receivedAt: at(1, 8, 10), customer: KETTLE, branch: "MSN", approval: TOMAS }, event("sent", at(1, 8, 12)));
  const earlier = filed("Q-10501", at(0, 10, 10, 30), { receivedAt: at(0, 10, 9) }, event("sent", at(0, 10, 11)));
  const records = {
    quotes: [won, lost, sent, earlier],
    requests: [
      ...[won, lost, sent, earlier].map((quote, i) => request(`RFQ-${i}`, quote.receivedAt)),
      request("RFQ-7", at(1, 14, 10, 30), { standing: "todo", title: "Harlem Rd rooftops", href: "/rfq/RFQ-7" }),
      request("RFQ-8", at(1, 14, 11), { standing: "aside", title: "Thanks!" }),
      // Goes back far enough for the days before to be known.
      request("RFQ-9", new Date(2026, 9, 1).toISOString()),
    ],
  };
  const report = reportOf(records);

  it("answers the owner's questions in its first sentences", () => {
    expect(report.lead).toBe(
      "4 requests came in, 3 quotes were approved, all 3 were sent. Half of them went out within 1 h, down from 2 h in the days before. Renee Kowalczyk quoted the most, $298.72. One request still needs a quote. It came in today at 10:30 AM.",
    );
  });

  it("does not call a quote sent that lies on the shelf, and says what lies there", () => {
    const shelf = filed("Q-10506", at(1, 14, 10), { receivedAt: at(1, 14, 8), approval: TOMAS });
    const lapsed = filed("Q-10507", at(1, 4, 10), { receivedAt: at(1, 4, 8), validUntil: at(1, 9) });
    const some = reportOf({ ...records, quotes: [...records.quotes, shelf] });
    expect(some.lead).toContain("4 requests came in, 4 quotes were approved, 3 were sent. The other one is not sent yet, worth $143.05 with freight and tax. ");
    expect(reportOf({ ...records, quotes: [...records.quotes, shelf, lapsed] }).lead).toContain(
      "5 quotes were approved, 3 were sent. One of the others is not sent yet, worth $143.05 with freight and tax. One ran out before anybody sent it. ",
    );
    expect(reportOf({ quotes: [shelf, { ...shelf, id: "Q-10508" }] }).lead).toContain(
      "2 quotes were approved, none was sent. They are worth $286.10 with freight and tax.",
    );
    // A quote nobody has sent has not answered anybody.
    expect(some.figures.find(({ label }) => label === "Time to answer")?.value).toBe("1 h");
    expect(reportOf({ quotes: [shelf] }).figures.find(({ label }) => label === "Time to answer")).toEqual({
      label: "Time to answer",
      value: "n/a",
      note: "No quote was sent",
    });
  });

  it("shows where every quote stands, with a way to each of them, and it adds up", () => {
    const shelf = filed("Q-10506", at(1, 14, 10), { receivedAt: at(1, 14, 8), approval: TOMAS });
    const lapsed = filed("Q-10507", at(1, 4, 10), { receivedAt: at(1, 4, 8), validUntil: at(1, 9) });
    const standing = tableIn(reportOf({ ...records, quotes: [...records.quotes, shelf, lapsed] }), "Where the quotes stand");
    expect(texts(standing)).toEqual([
      ["Approved, not sent", "1", "$99.36", "$143.05"],
      ["Sent, no answer yet", "1", "$99.36", expect.any(String)],
      ["Won", "1", "$99.36", "$143.05"],
      ["Lost", "1", "$199.36", expect.any(String)],
      ["Ran out / 1 of them never sent", "1", "$99.36", "$143.05"],
    ]);
    expect(standing.rows.map(([cell]) => cell.href)).toEqual(["open", "sent", "won", "lost", "expired"].map((status) => `/quotes?status=${status}&period=30`));
    expect(standing.total?.map(({ text }) => text).slice(0, 3)).toEqual(["All", "5", "$596.80"]);
  });

  it("says what the time runs to where nobody wrote down when a quote went out", () => {
    expect(report.notes).toContain("Time to answer runs from the request coming in to the quote being sent. A quote that is not sent has none yet.");
    const untimed = filed("Q-10508", at(1, 12, 10), { receivedAt: at(1, 12, 9, 30) }, event("won", at(1, 13)));
    expect(reportOf({ ...records, quotes: [...records.quotes, untimed] }).notes).toContain(
      "Time to answer runs from the request coming in to the quote being sent. A quote that is not sent has none yet. 1 quote got its answer without being marked as sent, so its time runs to the approval.",
    );
  });

  it("counts a request on the day it came in, a quote on the day it was approved, and thanks not at all", () => {
    expect(report.figures).toEqual([
      { label: "Requests in", value: "4", note: "1 still to be quoted" },
      { label: "Quoted", value: "$398.08", note: "3 quotes, before freight and tax" },
      { label: "Won so far", value: "$99.36", note: "1 won and 1 lost of 3 sent" },
      { label: "Time to answer", value: "1 h", note: "Half took less, with 1 min 30 s of work" },
    ]);
    expect(report.notes).toContain("1 other message came in that asked for nothing we could quote.");
  });

  it("puts reps and branches in one table when they are the same people, and in two when they are not", () => {
    expect(texts(tableIn(report, "By rep and branch")).map(([who, quotes, sent, sales]) => [who, quotes, sent, sales])).toEqual([
      ["Renee Kowalczyk / Rockford", "2", "2", "$298.72"],
      ["Tomas Reyes / Madison", "1", "1", "$99.36"],
    ]);
    const both = reportOf({ ...records, quotes: [...records.quotes, filed("Q-10505", at(1, 13), { approval: TOMAS })] });
    expect(tableIn(both, "By rep").rows).toHaveLength(2);
    expect(tableIn(both, "By branch").rows).toHaveLength(2);
  });

  it("compares with as many days before, and says nothing when nobody knows what happened then", () => {
    const [requests, quotes, went, sales, answer] = texts(tableIn(report, "Compared with the days before"));
    expect(requests).toEqual(["Requests in", "4", "1", "3 more"]);
    expect(quotes).toEqual(["Quotes approved", "3", "1", "2 more"]);
    expect(went).toEqual(["Quotes sent", "3", "1", "2 more"]);
    expect(sales).toEqual(["Quoted", "$398.08", "$99.36", "$298.72 more"]);
    expect(answer).toEqual(["Time to answer", "1 h", "2 h", "1 h faster"]);
    // Nothing sent then, so there is nothing to be faster than.
    const quiet = reportOf({ ...records, quotes: [won, lost, { ...earlier, events: earlier.events.slice(0, 1) }] });
    expect(texts(tableIn(quiet, "Compared with the days before"))[4]).toEqual(["Time to answer", "1 h", "None sent", ""]);
    // The first record is ten days old: a quiet month before it is not a quiet month.
    const young = reportOf({ quotes: [won, lost, sent] });
    expect(young.sections.map(({ title }) => title)).not.toContain("Compared with the days before");
  });

  it("says why quotes were lost, in the words that were written down", () => {
    expect(texts(tableIn(report, "Why quotes were lost"))).toEqual([["Price", "1", "$199.36", "4% over.", "Q-10503"]]);
  });

  it("lists who is still waiting, longest first", () => {
    const waiting = reportOf({
      requests: [request("RFQ-1", at(1, 14, 11), { standing: "todo", title: "Second" }), request("RFQ-2", at(1, 13, 8), { standing: "todo", title: "First" })],
    });
    expect(texts(tableIn(waiting, "Still to be quoted")).map(([title, , , wait]) => [title, wait])).toEqual([
      ["First", "28 h"],
      ["Second", "1 h"],
    ]);
  });

  it("says whose move it is on what is still to be quoted, and why the inbox shows another number", () => {
    const day = (id: string, standing: RequestRecord["standing"]) => request(id, at(1, 14, 9), { standing });
    const both = reportOf({ requests: [day("RFQ-1", "todo"), day("RFQ-2", "todo"), day("RFQ-3", "waiting"), day("RFQ-4", "no-parts")] });
    expect(both.lead).toContain("3 requests still need a quote: 2 to do, 1 waiting on a manager. The oldest came in today");
    expect(both.sections.find(({ title }) => title === "Still to be quoted")?.note).toBe(
      "2 to do, 1 waiting on a manager. The inbox also counts 1 message that asks for no parts, and shows each rep only their own.",
    );
    const waiting = reportOf({ requests: [day("RFQ-3", "waiting"), day("RFQ-5", "waiting")] });
    expect(waiting.lead).toContain("2 requests still need a quote: all waiting on a manager.");
  });

  it("explains an empty period instead of showing a page of zeros", () => {
    const { empty } = reportOf({ quotes: [earlier] }, { period: "today" });
    expect(empty).toEqual({
      title: "Nothing came in and nothing was quoted",
      body: "There are no requests and no quotes for these days with these filters.",
    });
  });
});

/* ------------------------------------------------------------------ */

describe("margin protection", () => {
  // Cost 10 and a floor of 19% make a floor price of 12.35.
  const breaker = (position: number, qty: number, unitPrice: number, more = {}) =>
    line(position, { qty, unitPrice, extended: Math.round(qty * unitPrice * 100) / 100, cost: 10, floorPct: 0.19, ...more });
  const allowed = { reason: "Matching a written price", approvedBy: "Dale Brandt" };
  const held = filed("Q-10504", at(1, 12), { lines: [breaker(1, 10, 12.35, { recovered: 13.5, recoveredFrom: "requested" }), breaker(2, 3, 15)] }, event("won", at(1, 13)));
  const through = filed("Q-10503", at(1, 11), {
    customer: KETTLE,
    lines: [breaker(1, 4, 11.5, { exception: allowed }), breaker(2, 2, 12, { exception: allowed, recovered: 2, recoveredFrom: "last-paid", category: "motor-control", mpn: "C25BNB230" })],
  });
  const clean = filed("Q-10502", at(1, 8));
  const report = reportOf({ quotes: [held, through, clean] }, { report: "margin" });

  it("adds up what was kept and what was given up", () => {
    expect(report.figures).toEqual([
      { label: "Prices stopped", value: "3", note: "On 2 quotes of 3" },
      { label: "Margin kept", value: "$15.50", note: "$13.50 of it on quotes already won" },
      { label: "Given up", value: "$4.10", note: "2 lines, allowed by Dale Brandt" },
    ]);
    expect(report.lead).toBe(
      "The floor stopped 3 prices. 1 was held, and a manager let 2 through. Kettle Valley Refrigeration is behind 2 of them. Circuit breakers came up most often.",
    );
  });

  it("names the quotes behind every number", () => {
    const byAccount = tableIn(report, "Margin by account");
    expect(texts(byAccount)).toEqual([
      ["Dorsey Mechanical", "1", "0", "$123.50", "$13.50", "$0.00", "Q-10504"],
      ["Kettle Valley Refrigeration", "2", "2", "$70.00", "$2.00", "$4.10", "Q-10503"],
    ]);
    expect(byAccount.rows[1][0].href).toBe("/quotes?account=C-1088&period=30");
    expect(byAccount.total?.map(({ text }) => text)).toEqual(["All", "3", "2", "$193.50", "$15.50", "$4.10", ""]);
  });

  it("works back the price that would have gone out, and says where it came from", () => {
    expect(texts(tableIn(report, "Every price that was held"))).toEqual([
      ["Q-10504", "Dorsey Mechanical", "QO120 / 10 EA", "$11.00 / Asked for", "$12.35", "$13.50"],
      ["Q-10503", "Kettle Valley Refrigeration", "C25BNB230 / 2 EA", "$11.00 / Paid last time", "$12.00", "$2.00"],
    ]);
    expect(texts(tableIn(report, "Let through under the floor"))[0]).toEqual([
      "Q-10503",
      "Kettle Valley Refrigeration",
      "QO120 / 4 EA",
      "$12.35",
      "$11.50",
      "$3.40",
      "Dale Brandt / Matching a written price",
    ]);
  });

  it("remembers a price a manager turned down, which never reaches a quote", () => {
    const refused = ask("RFQ-1:L1", { exception: { status: "declined", decidedBy: "Dale Brandt", decidedAt: at(1, 12, 10), note: "Not on breakers." } });
    const only = reportOf({ quotes: [clean], asks: [refused, ask("RFQ-2:L1")] }, { report: "margin" });
    expect(only.empty).toBeNull();
    expect(texts(tableIn(only, "Turned down by a manager"))).toEqual([
      ["Jan 12", "Dorsey Mechanical", "QO230 / 4 EA", "$11.50", "$12.35", "Dale Brandt / Not on breakers."],
    ]);
  });

  it("says so when the floor had nothing to stop", () => {
    expect(reportOf({ quotes: [clean] }, { report: "margin" }).empty?.body).toBe(
      "The one quote from these days had no price under its floor.",
    );
  });

  it("cuts a period into calendar weeks that leave no day out, over a change of the clocks too", () => {
    expect(weeksIn({ from: "2027-01-06", to: "2027-01-14" })).toEqual([
      { from: "2027-01-06", to: "2027-01-10" },
      { from: "2027-01-11", to: "2027-01-14" },
    ]);
    expect(weeksIn({ from: "2026-10-28", to: "2026-11-09" })).toEqual([
      { from: "2026-10-28", to: "2026-11-01" },
      { from: "2026-11-02", to: "2026-11-08" },
      { from: "2026-11-09", to: "2026-11-09" },
    ]);
  });
});

/* ------------------------------------------------------------------ */

describe("short and substituted", () => {
  const stock = (status: StockCheck["status"], more: Partial<StockCheck>): StockCheck =>
    ({ branch: "RFD", status, onHand: 0, network: 0, short: 0, etaDays: 0, ...more }) as StockCheck;
  const filling = (availability: string, more = {}) => fillingOf(line(1, { availability, ...more }));

  it("reads back the same words about stock that the quote was given", () => {
    expect(filling(availabilityLabel(stock("in-stock", {})))).toEqual({ how: "shelf" });
    expect(filling(availabilityLabel(stock("transfer", { etaDays: 1 })))).toEqual({ how: "transfer" });
    expect(filling(availabilityLabel(stock("partial", { network: 1250, short: 750, etaDays: 12 })))).toEqual({ how: "short", onHand: 1250, days: 12 });
    expect(filling(availabilityLabel(stock("backorder", { etaDays: 1 })))).toEqual({ how: "short", onHand: 0, days: 1 });
  });

  it("knows a substitute from a cross-reference and from a special order", () => {
    const note = "In place of Weir-Davis C2.5. Same frame, ships today.";
    expect(filling("In stock, Rockford", { substitution: { kind: "stand-in", note } })).toEqual({ how: "substitute", asked: "Weir-Davis C2.5" });
    expect(filling("In stock, Rockford", { substitution: { kind: "cross-reference", note } })).toEqual({ how: "shelf" });
    expect(filling("Special order, 9 days", { vendor: "Somewhere Supply" })).toEqual({ how: "special" });
  });

  const quote = filed(
    "Q-10504",
    at(1, 12),
    {
      lines: [
        line(1),
        line(2, { mpn: "QO230", availability: "In stock, ships in 1 day" }),
        line(3, { mpn: "12289", brand: "Mars", substitution: { kind: "stand-in", note: "In place of Packard PRCFD455A. Same rating." } }),
        line(4, { mpn: "PRCFD455A", brand: "Packard", qty: 6, unitPrice: 10, extended: 60, availability: "2 now, 4 in 4 days" }),
        line(5, { availability: "Special order, 9 days", vendor: "Somewhere Supply" }),
      ],
    },
    event("won", at(1, 13)),
  );
  const report = reportOf({ quotes: [quote] }, { report: "short" });

  it("judges the shelf only by what belongs on it", () => {
    expect(report.lead).toBe(
      "2 of 4 lines were in stock as asked. Substitutes kept $99.36 on quotes that would have had to wait for stock. Packard PRCFD455A ran short most often, 2 times.",
    );
    expect(report.figures).toEqual([
      { label: "In stock as asked", value: "50.0%", note: "2 of 4 lines" },
      { label: "Kept with a substitute", value: "$99.36", note: "1 line, $99.36 on quotes already won" },
      { label: "Quoted short", value: "$60.00", note: "1 line" },
    ]);
    expect(texts(tableIn(report, "In stock as asked, by branch"))).toEqual([["Rockford", "4", "1", "1", "1", "1", "50.0%"]]);
  });

  it("puts what was short under the item they asked for, substituted or not", () => {
    expect(texts(tableIn(report, "What ran short"))).toEqual([["Packard PRCFD455A", "2", "18", "1", "1", "4 days", "Q-10504"]]);
    expect(texts(tableIn(report, "What substitutes kept"))[0].slice(0, 5)).toEqual(["Packard PRCFD455A", "Mars 12289", "1", "$99.36", "$99.36"]);
    expect(texts(tableIn(report, "Quoted short"))).toEqual([["Q-10504", "Dorsey Mechanical", "PRCFD455A", "6", "2", "4 days", "$60.00", "Won"]]);
  });

  it("is glad to have nothing to say", () => {
    expect(reportOf({ quotes: [filed("Q-10504", at(1, 12))] }, { report: "short" }).empty).toEqual({
      title: "Everything was quoted as asked",
      body: "The one line from these days was in stock at one of the branches.",
    });
  });
});

/* ------------------------------------------------------------------ */

describe("asked for, not carried", () => {
  const special = line(1, { asWritten: "1 Trane CNT05165 board", mpn: "CNT05165", brand: "Trane", qty: 1, unitPrice: 412, extended: 412, vendor: "Somewhere Supply", cost: 300 });
  const quotes = [
    filed("Q-10504", at(1, 12), { lines: [special] }),
    filed("Q-10503", at(1, 11), {
      customer: KETTLE,
      notQuoted: [
        { text: "2 trane cnt05165", reason: "Not in our catalog, sourcing" },
        { text: "3 QO120", reason: "Left off at approval" },
        { text: "2 of these", reason: "Not clear which item" },
      ],
    }),
    filed("Q-10502", at(1, 14, 10), { customer: COUNTER, notQuoted: [{ text: "2 bx unicorn clamps", reason: "Not in our catalog, sourcing" }] }),
  ];
  const report = reportOf({ quotes }, { report: "not-carried" });

  it("puts everyone who asked for the same thing on one row, and leaves out what we do carry", () => {
    expect(texts(tableIn(report, "Asked for, not carried"))).toEqual([
      ["Trane CNT05165 board", "2", "Dorsey Mechanical and Kettle Valley Refrigeration", "Jan 12", "Bought in 1 of 2"],
      ["unicorn clamps", "1", "Counter sale", "Jan 14", "Did not quote it"],
    ]);
    expect(report.lead).toBe(
      "Customers asked 3 times for something that is not in the catalog, 2 different things in all. One was bought in as a special order and quoted at $412.00. One thing came up more than once.",
    );
  });

  it("names the item when a rep took it down on the phone and nobody wrote anything", () => {
    const phoned = filed("Q-10505", at(1, 13), { lines: [{ ...special, asWritten: "" }] });
    const [first] = tableIn(reportOf({ quotes: [phoned] }, { report: "not-carried" }), "Asked for, not carried").rows;
    expect(first[0]).toEqual({ text: "Trane CNT05165" });
  });

  it("with nothing to show says what was counted, and that what is still to be quoted is not in it", () => {
    const plain = [filed("Q-10506", at(1, 13), { lines: [line(1)] })];
    const open = [request("RFQ-1", at(1, 13, 9), { standing: "todo" }), request("RFQ-2", at(1, 13, 10), { standing: "waiting" }), request("RFQ-3", at(1, 13, 11))];
    const emptyOf = (records: Parameters<typeof reportOf>[0]) => reportOf(records, { report: "not-carried" }).empty;
    expect(emptyOf({ quotes: plain, requests: open })).toEqual({
      title: "Everything quoted is in the catalog",
      body: "One quote was approved in these days, with nothing on it that we do not carry. 2 requests from these days are still to be quoted. What they ask for counts after that.",
    });
    expect(emptyOf({ quotes: plain })?.body).toBe(
      "One quote was approved in these days, with nothing on it that we do not carry. Try a longer period.",
    );
    expect(emptyOf({ requests: open.slice(0, 1) })).toEqual({
      title: "Nothing was quoted in these days",
      body: "This counts what was asked for once its quote is approved. One request from these days is still to be quoted. What it asks for counts after that.",
    });
  });

  it("shows what a special order sold for and who had it", () => {
    expect(texts(tableIn(report, "Special orders"))).toEqual([
      [`Trane CNT05165 / ${special.description}`, "1", "1", "$412.00", "27.2%", "Somewhere Supply", "Q-10504"],
    ]);
  });
});

/* ------------------------------------------------------------------ */

describe("account review", () => {
  const short = line(2, { mpn: "C25BNB230", availability: "Ships in 6 days", qty: 1, unitPrice: 50, extended: 50 });
  const won = filed("Q-10504", at(1, 11), { lines: [line(1), short] }, event("sent", at(1, 11, 10)), event("won", at(1, 12), "PO DM-7781"));
  const lost = filed("Q-10503", at(1, 5), { job: null }, event("sent", at(1, 5)), event("lost", at(1, 7), "Price: 4% over, they said"));
  const sent = filed("Q-10502", at(1, 4), { job: "Tower B" }, event("sent", at(1, 4)));
  const fresh = filed("Q-10505", at(1, 14, 8), {
    job: "Rooftops",
    lines: [line(1, { cost: 10, unitPrice: 12.35, extended: 148.2, recovered: 16.2, recoveredFrom: "requested" })],
    notQuoted: [{ text: "2 bx unicorn clamps", reason: "Not in our catalog, sourcing" }],
  });
  const other = filed("Q-10506", at(1, 13), { customer: KETTLE });
  const file = { ...CUSTOMERS[0], id: DORSEY.id!, name: DORSEY.name, terms: "Net 30", flags: [{ kind: "credit-hold" as const, note: "On credit hold since December" }] };
  const records = { quotes: [fresh, other, won, lost, sent], accounts: [file] };
  const review = (filters: Partial<ReportFilters> = {}) => reportOf(records, { report: "account", account: DORSEY.id!, ...filters });

  it("says what to bring up, in the order it matters", () => {
    const { points, lead } = review();
    expect(lead).toBe(
      "4 quotes for Dorsey Mechanical were approved in these days, 3 were sent. 2 quotes are open today, worth $339.22. The first runs out on February 3, 2027.",
    );
    expect(points?.items).toEqual([
      "Q-10502, $143.05 for Tower B, went out 10 days ago. It is good through February 3.",
      "Q-10505 is approved but has not been sent.",
      "We lost Q-10503, $143.05 for “parts for tmrw”. 4% over, they said.",
      "They asked for “unicorn clamps”, which we do not carry.",
      "We were short of Square D C25BNB230. Check stock before you go.",
      "1 price of theirs was under the floor. Holding it kept $16.20.",
    ]);
  });

  it("is about one account, whatever branch or rep was picked before", () => {
    expect(review({ branch: "MSN", rep: "tomas" }).lead).toBe(review().lead);
    expect(review({ account: "C-1088" }).subject).toBe("Kettle Valley Refrigeration");
  });

  it("opens on the account that was quoted the most when none was picked", () => {
    expect(review({ account: "" }).subject).toBe("Dorsey Mechanical");
    expect(review({ account: "nobody" }).subject).toBe("Dorsey Mechanical");
    expect(reportOf({}, { report: "account" }).empty?.title).toBe("There are no accounts yet");
  });

  it("gives the customer a copy of what they have seen, and nothing else", () => {
    const copy = review({ copy: "customer" });
    const all = JSON.stringify(copy);
    expect(copy.forCustomer).toBe(true);
    expect(copy.points).toBeUndefined();
    // Not sent yet, so they have not seen it.
    expect(all).not.toContain("Q-10505");
    expect(all).not.toMatch(/floor|margin|credit|unicorn|they said|C-1088|Contract/i);
    expect(copy.lead).toBe(
      "Dorsey Mechanical got 3 quotes in these days. One quote is open today, worth $143.05. It runs out on February 3, 2027.",
    );
    // The figure and the list beside it are two sides of the same count.
    expect(copy.figures.at(-1)).toEqual({ label: "Quoted as asked", value: "75.0%", note: "3 of 4 lines" });
    expect(texts(tableIn(copy, "Not quoted as asked"))).toEqual([["Square D C25BNB230", "Short, 6 days", "Jan 11"]]);
    expect(texts(tableIn(copy, "Ordered"))).toEqual([["Q-10504", "Harlem Road school", "DM-7781", "Jan 11", "$197.43"]]);
  });

  it("leaves a revision they have not been sent out of their copy", () => {
    const revised = { ...sent, revision: 2, events: [...sent.events, event("revised", at(1, 13))] };
    const copy = (quote: Quote, earlier: Records["earlier"] = {}) =>
      JSON.stringify(reportOf({ ...records, earlier, quotes: [won, quote] }, { report: "account", account: DORSEY.id!, copy: "customer" }));
    expect(copy(sent)).toContain("Q-10502");
    expect(copy(revised)).not.toContain("Q-10502");
    expect(copy({ ...revised, events: [...revised.events, event("sent", at(1, 13, 9))] })).toContain("Q-10502");
    // What they have is the one that went out, and it was kept.
    expect(copy(revised, { "Q-10502": [sent] })).toContain("Q-10502");
    expect(copy(revised, { "Q-10502": [{ ...sent, events: sent.events.slice(0, 1) }] })).not.toContain("Q-10502");
  });

  it("shows as many rows as a page has room for, and the CSV has them all", () => {
    const busy = Array.from({ length: 40 }, (_, i) =>
      filed(`Q-${10400 + i}`, at(1, 12, 8, i), { job: `Tower B, floor ${i}`, lines: [line(1, { mpn: `QO${i}` })] }, event("sent", at(1, 12, 9))),
    );
    const open = tableIn(reportOf({ quotes: busy }, { report: "account" }), "Open quotes");
    expect(open.rows.length).toBeLessThanOrEqual(5);
    expect(open.rows.length + open.more).toBe(40);
    expect(open.csv.rows).toHaveLength(40);
    expect(open.total?.at(-1)?.raw).toBe(ledgerTotals(busy).total.toFixed(2));
  });
});

/* ------------------------------------------------------------------ */

describe("audit trail", () => {
  const exception = { reason: "Matching a written price", approvedBy: "Dale Brandt" };
  const quote = filed(
    "Q-10504",
    at(1, 12, 9),
    { lines: [line(1, { cost: 10, unitPrice: 11.5, extended: 138, exception })] },
    event("sent", at(1, 12, 10), "By email"),
    event("won", at(1, 13), "PO DM-7781"),
    event("released", at(1, 13, 11), "Eclipse", "Tomas Reyes"),
  );
  const granted = ask("RFQ-1:L1", { quoteId: "Q-10504", mpn: "QO120", exception: { status: "approved", granted: 11.8, decidedBy: "Dale Brandt", decidedAt: at(1, 12, 8), askedAt: at(1, 12, 7) } });
  const waiting = ask("RFQ-2:L3", { exception: { askedAt: at(1, 14, 8) } });
  const trail = (records: Partial<Records>, filters: Partial<ReportFilters> = {}) => {
    const report = reportOf(records, { report: "audit", ...filters });
    return { report, rows: report.empty ? [] : tableIn(report, "Audit trail").csv.rows };
  };

  it("has everything that happened, newest first, with who and when", () => {
    const { report, rows } = trail({ quotes: [quote], asks: [granted, waiting] });
    const { header } = tableIn(report, "Audit trail").csv;
    const read = rows.map((row) => Object.fromEntries(header.map((name, i) => [name, row[i]])));
    expect(read.map((row) => [row.Date, row.Time, row.Who, row.What, row["Quote or request"]])).toEqual([
      ["2027-01-14", "8:00 AM", "Renee Kowalczyk", "Asked to go under the floor", "RFQ-2"],
      ["2027-01-13", "11:00 AM", "Tomas Reyes", "Made the ERP file", "Q-10504"],
      ["2027-01-13", "9:00 AM", "Renee Kowalczyk", "Marked it as won", "Q-10504"],
      ["2027-01-12", "10:00 AM", "Renee Kowalczyk", "Sent it to the customer", "Q-10504"],
      ["2027-01-12", "9:00 AM", "Renee Kowalczyk", "Approved the quote", "Q-10504"],
      ["2027-01-12", "8:00 AM", "Dale Brandt", "Allowed a price under the floor", "Q-10504"],
      ["2027-01-12", "7:00 AM", "Renee Kowalczyk", "Asked to go under the floor", "Q-10504"],
    ]);
    expect(read[4].Details).toBe(`1 line, ${money(quote.totals.total)}`);
    expect(read[5].Details).toBe("4 EA of QO120 at $11.80");
    expect(report.lead).toMatch(/^7 entries by 3 people\./);
  });

  it("knows who allowed a price even when the request is not in this browser, and never counts it twice", () => {
    const allowed = (records: Partial<Records>) => trail(records, { kind: "floor" }).rows.filter((row) => row.includes("Allowed a price under the floor"));
    expect(allowed({ quotes: [quote] })).toHaveLength(1);
    expect(allowed({ quotes: [quote] })[0]).toContain("12 EA of QO120 at $11.50, floor $12.35. Matching a written price");
    expect(allowed({ quotes: [quote], asks: [granted] })).toHaveLength(1);
  });

  it("tells a file somebody saved from an order the ERP took", () => {
    const both = filed("Q-10505", at(1, 12, 9), {}, event("released", at(1, 13, 9), "Eclipse"), event("released", at(1, 13, 10), "Sent to the ERP"));
    const { report, rows } = trail({ quotes: [both] }, { kind: "erp" });
    const { header } = tableIn(report, "Audit trail").csv;
    expect(rows.map((row) => row[header.indexOf("What")])).toEqual(["Sent it to the ERP", "Made the ERP file"]);
  });

  it("goes by the day something happened, not the day of the quote", () => {
    expect(trail({ quotes: [quote] }, { period: "today" }).report.empty?.title).toBe("Nothing on record");
    const late = { ...quote, events: [...quote.events, event("released", at(1, 14, 9), "NetSuite")] };
    expect(trail({ quotes: [late] }, { period: "today" }).rows).toHaveLength(1);
  });

  it("gives every approval the sum it was for, and says so where that was not kept", () => {
    const one = filed("Q-10506", at(1, 11, 9), { lines: [line(1), line(2, { qty: 4 })] }, event("sent", at(1, 11, 10)));
    const two: Quote = { ...filed("Q-10506", at(1, 12, 9)), revision: 2, events: [...one.events, event("revised", at(1, 12, 9))] };
    const approvals = (earlier: Records["earlier"]) => {
      const { report, rows } = trail({ quotes: [two], earlier }, { kind: "approvals" });
      const { header } = tableIn(report, "Audit trail").csv;
      const links = tableIn(report, "Audit trail").rows.map((row) => row.map(({ href }) => href).find(Boolean));
      return rows.map((row, i) => [row[header.indexOf("What")], row[header.indexOf("Details")], links[i]]);
    };
    const newest = ["Approved a revision", `1 line, ${money(two.totals.total)}`, "/quotes/Q-10506"];
    expect(approvals({ "Q-10506": [one] })).toEqual([newest, ["Approved the quote", `2 lines, ${money(one.totals.total)}`, "/quotes/Q-10506?revision=1"]]);
    expect(approvals({})).toEqual([newest, ["Approved the quote", "Its sum was not kept", "/quotes/Q-10506"]]);
  });

  it("filters by the kind of entry and by who did it", () => {
    const all = { quotes: [quote], asks: [granted, waiting] };
    expect(trail(all, { kind: "erp" }).rows).toHaveLength(1);
    expect(trail(all, { kind: "outcomes" }).rows).toHaveLength(1);
    expect(trail(all, { rep: "dale" }).rows).toHaveLength(1);
    expect(trail(all, { rep: "tomas", kind: "sent" }).rows).toHaveLength(0);
  });
});

/* ------------------------------------------------------------------ */

describe("what the reports read", () => {
  it("takes a request as it stands on the desk", () => {
    const row = makeRow("RFQ-1", { title: "rooftops", hoursAgo: 3, lines: [{ mpn: "PLAIN1" }] });
    expect(requestRecord(row)).toMatchObject({
      id: "RFQ-1",
      title: "rooftops",
      rep: RENEE,
      branch: "RFD",
      account: { id: "C-1", name: "Test Mechanical" },
      standing: "todo",
      href: "/rfq/RFQ-1",
    });
  });

  it("does not wait for a quote for a thank-you note, and has no address for text that was pasted", () => {
    expect(requestRecord(makeRow("RFQ-1", { lines: [] }))?.standing).toBe("no-parts");
    expect(requestRecord(makeRow("RFQ-1", { lines: [{}], work: { setAside: true } }))?.standing).toBe("aside");
    expect(requestRecord(makeRow("DOC-1", { customerId: null, lines: [{}] }))).toMatchObject({ href: undefined, account: { id: null, name: "Counter sale" } });
    expect(requestRecord({ ...makeRow("RFQ-1"), open: null })).toBeNull();
  });

  it("takes an ask with the floor it was up against", () => {
    const exception = { price: 11, reason: "Repeat order", askedBy: RENEE, askedAt: at(1, 12), status: "waiting" as const };
    const open = makeOrder("RFQ-1", { lines: [{ mpn: "PLAIN1", qty: 5, asked: 11 }], work: { decisions: { L1: { price: 11, exception } } } });
    // The test account has a floor of 19% on breakers, and the item costs 10.
    expect(asksOn(open).map(askRecord)).toEqual([
      expect.objectContaining({ id: "RFQ-1:L1", quoteId: null, mpn: "PLAIN1", qty: 5, floorPrice: 12.35, exception }),
    ]);
  });
});

describe("the parts reports are made of", () => {
  it("says a wait the way a person would", () => {
    expect([0.4, 26, 72, 640, 2879, 2880, 4400].map(waited)).toEqual(["under 1 min", "26 min", "1 h 12 min", "11 h", "48 h", "2 days", "3 days"]);
  });

  it("lists names and quotes, and counts the rest when there are many", () => {
    expect([[], ["A"], ["A", "B"], ["A", "B", "C"]].map(listed)).toEqual(["", "A", "A and B", "A, B and C"]);
    const ids = Array.from({ length: 6 }, (_, i) => `Q-${i}`);
    expect(quoteList(ids.slice(0, 4)).text).toBe("Q-0, Q-1, Q-2, Q-3");
    expect(quoteList(ids)).toEqual({ text: "Q-0, Q-1, Q-2 and 3 more", raw: "Q-0 Q-1 Q-2 Q-3 Q-4 Q-5", quotes: ids });
    expect(timeToAnswer({ turnaround: 12, answered: 1 }, "40 seconds")).toEqual({
      label: "Time to answer",
      value: "12 min",
      note: "From the request to sending it, with 40 seconds of work",
    });
  });

  it("adds a total only where there is something to add up", () => {
    const columns = [
      { header: "What", cell: (n: number) => words(`Thing ${n}`) },
      { header: "Times", right: true, cell: (n: number) => number(n), total: number(3) },
    ];
    const of = (rows: number[], room?: number) => table({ name: "Things", rows, columns, empty: "None.", room });
    expect(of([3]).total).toBeNull();
    expect(of([1, 2]).total?.map(({ text }) => text)).toEqual(["All", "3"]);
    expect(of([1, 1, 1], 2)).toMatchObject({ more: 1, csv: { header: ["What", "Times"], rows: [["Thing 1", 1], ["Thing 1", 1], ["Thing 1", 1]] } });
  });

  it("line prices up at the decimal point, on paper only", () => {
    const { rows, csv } = table({
      name: "Prices",
      rows: [6.4, 1204, 0.0745],
      columns: [
        { header: "Price", right: true, cell: (price) => each(price) },
        { header: "Margin", right: true, cell: () => dollars(12) },
      ],
      empty: "None.",
    });
    expect(rows.map(([price]) => price.text)).toEqual(["$6.4000", "$1,204.0000", "$0.0745"]);
    expect(rows[0][1].text).toBe("$12.00");
    expect(csv.rows.map(([price]) => price)).toEqual(["6.40", "1204.00", "0.0745"]);
  });
});
