import { describe, expect, it } from "vitest";
import {
  attentionOn,
  byNextToDo,
  daysLeft,
  groupLabel,
  groupOf,
  neighboursIn,
  standingDetail,
  standingLabel,
  standingOf,
  urgency,
  type InboxRow,
} from "@/lib/inbox";
import {
  accountName,
  asQuery,
  BUILT_IN_VIEWS,
  cleared,
  countBy,
  fromQuery,
  INBOX_DEFAULTS,
  isNarrowed,
  matchesSearch,
  sorter,
  visibleRows,
  workload,
  type InboxFilters,
} from "@/lib/inbox-filters";
import { needLabel } from "@/components/inbox/words";
import { receivedLabel } from "@/lib/format";
import { DALE, makeOrder, makeRow, NOW, RENEE } from "./make-orders";

const WAITING = {
  price: 11,
  exception: { price: 11, reason: "Match a quote", askedBy: "Renee", askedAt: "", status: "waiting" as const },
};

const rows: InboxRow[] = [
  makeRow("RFQ-1", { title: "breakers for friday", hoursAgo: 5, needInDays: 3, lines: [{ qty: 12 }] }),
  makeRow("RFQ-2", { title: "unit down", hoursAgo: 1, rush: "unit down", lines: [{ mpn: "PLAIN2", qty: 20 }] }),
  makeRow("RFQ-3", { hoursAgo: 2, needInDays: 1, channel: "pdf", customerId: "C-2", lines: [{ asked: 11, qty: 5 }] }),
  makeRow("RFQ-4", { hoursAgo: 26, needInDays: -1, lines: [{ mpn: "PLAIN2", band: "check" }] }, "tomas"),
  makeRow("RFQ-5", { title: "thanks", hoursAgo: 3, text: "Thanks for the quick turnaround" }),
  makeRow("RFQ-6", { hoursAgo: 4, lines: [{ asked: 11 }], work: { decisions: { L1: WAITING } } }),
  makeRow("RFQ-7", { hoursAgo: 50, lines: [{}], work: { approved: true, quoteId: "Q-10431" } }),
  makeRow("RFQ-8", { hoursAgo: 6, text: "invoice question", work: { setAside: true } }),
];

const renee = { me: RENEE, now: NOW };
const dale = { me: DALE, now: NOW };
const filters = (change: Partial<InboxFilters> = {}): InboxFilters => ({ ...INBOX_DEFAULTS, ...change });
const shown = (change: Partial<InboxFilters> = {}, ctx = renee) =>
  visibleRows(rows, filters(change), ctx).map((row) => row.id);

describe("an old mail", () => {
  const order = (needInDays: number) => makeOrder("RFQ-20", { needInDays, lines: [{}] });

  it("is not needed today because its day went by long ago", () => {
    const late = order(-14);
    expect(needLabel(late, NOW)).toEqual({ words: "14 days late", late: true });
    expect(groupOf({ standing: "todo", open: late }, NOW)).toBe("now");
    const over = order(-15);
    expect(daysLeft(over, NOW)).toBeNull();
    expect(groupOf({ standing: "todo", open: over }, NOW)).toBe("later");
    expect(groupLabel("later", [{ open: over }], NOW)).toBe("No rush");
    expect(needLabel(over, NOW)).toEqual({ words: "Mon, Dec 28, passed", late: false });
  });

  it("has its year when the day alone would be taken for one of this winter", () => {
    expect(needLabel(order(-679), NOW)).toEqual({ words: "Mar 4, 2025, passed", late: false });
    expect(receivedLabel("2026-12-10T08:12:00-06:00", NOW)).toBe("Thu, Dec 10");
    expect(receivedLabel("2025-03-03T08:12:00-06:00", NOW)).toBe("Mar 3, 2025");
  });
});

describe("where a request stands", () => {
  it("says who has the next move", () => {
    expect(rows.map((row) => row.standing)).toEqual([
      "todo", "todo", "todo", "todo", "todo", "waiting", "approved", "aside",
    ]);
    expect(rows.map(standingLabel)).toEqual([
      "Ready", "Ready", "1 fix", "1 line to check", "No parts in it", "Waiting on a manager", "Approved", "Not a request",
    ]);
  });

  it("says what is behind it", () => {
    expect(rows.map(standingDetail)).toEqual([
      "26.0% margin", "23.5% margin", "PLAIN1 is under the floor", "Line 1", null, "$11.00 for PLAIN1", "Q-10431", null,
    ]);
    const lines = [{ band: "check" as const }, {}, { band: "low" as const }, { mpn: null }, { band: "low" as const }];
    expect(standingDetail(makeRow("RFQ-9", { lines }))).toBe("Lines 1, 3 and 5");
    expect(standingDetail(makeRow("RFQ-9", { lines: [{ mpn: "SHORT1", qty: 9 }] }))).toBe("SHORT1 is short");
    const both = [{ mpn: "SHORT1", qty: 9 }, { mpn: "SHORT1", qty: 9, asked: 2 }];
    expect(standingDetail(makeRow("RFQ-9", { lines: both }))).toBe("2 short, 1 under the floor");
  });

  it("stays to do while one line waits and another still needs the rep", () => {
    const open = makeOrder("RFQ-9", {
      lines: [{ asked: 11 }, { band: "check" }],
      work: { decisions: { L1: WAITING } },
    });
    expect(standingOf(open)).toBe("todo");
  });
});

describe("an order with nothing left to settle on its lines", () => {
  const held = makeRow("RFQ-9", { customerId: "C-3", lines: [{}] });
  const stranger = makeRow("RFQ-9", { customerId: null, lines: [{}] });

  it("still wants attention on a credit hold, and without an account", () => {
    expect([standingLabel(held), standingDetail(held)]).toEqual(["On credit hold", "Cash until the balance is paid down."]);
    expect([standingLabel(stranger), standingDetail(stranger)]).toEqual(["No account on file", "Counter pricing, due on receipt"]);
    expect(attentionOn(rows[0].open!)).toBeNull();
  });

  it("says so only once the lines are settled, and not when it is filed", () => {
    const look = makeRow("RFQ-9", { customerId: "C-3", lines: [{ band: "check" }] });
    expect(attentionOn(look.open!)).toBeNull();
    expect(standingLabel(look)).toBe("1 line to check");
    expect(standingLabel(makeRow("RFQ-9", { customerId: "C-3", lines: [{}], work: { approved: true, quoteId: "Q-1" } }))).toBe("Approved");
    // Something to source has the first word in the list, and the account is asked about before it goes out.
    const partial = makeRow("RFQ-9", { customerId: "C-3", lines: [{}, { mpn: null }] });
    expect(standingLabel(partial)).toBe("1 to source");
    expect(attentionOn(partial.open!)?.label).toBe("On credit hold");
  });

  it("is not among those that are ready to approve", () => {
    const all = [rows[0], held, stranger];
    const ids = (needs: string) => visibleRows(all, filters({ needs }), renee).map(({ open }) => open!.order.customer?.id ?? null);
    expect(ids("ready")).toEqual(["C-1"]);
    expect(ids("account")).toEqual(["C-3", null]);
  });
});

describe("what comes next", () => {
  it("counts days on the calendar, not in hours", () => {
    expect(rows.slice(0, 4).map((row) => daysLeft(row.open!, NOW))).toEqual([3, null, 1, -1]);
  });

  it("puts late, today and undated rushes first, then tomorrow, then the rest", () => {
    expect(rows.slice(0, 5).map((row) => urgency(row.open!, NOW))).toEqual([2, 0, 1, 0, 3]);
    expect([...rows].sort(byNextToDo(NOW)).map((row) => row.id)).toEqual([
      "RFQ-4", "RFQ-2", "RFQ-3", "RFQ-1", "RFQ-5", "RFQ-6", "RFQ-7", "RFQ-8",
    ]);
  });

  it("groups the same way", () => {
    expect(rows.map((row) => groupOf(row, NOW))).toEqual([
      "later", "now", "soon", "now", "no-parts", "waiting", "approved", "aside",
    ]);
  });

  it("does not call work with a date no rush", () => {
    const undated = makeRow("RFQ-9", { lines: [{}] });
    expect(groupLabel("later", [undated], NOW)).toBe("No rush");
    expect(groupLabel("later", [undated, rows[0]], NOW)).toBe("Later");
    expect(groupLabel("now", [rows[1]], NOW)).toBe("Needed today");
  });

  it("finds the neighbours in the order shown, and the next one to do past the end of the list", () => {
    const ids = ["a", "b", "c", "d"];
    const todo = (id: string) => id !== "c";
    expect(neighboursIn(ids, "b", todo)).toEqual({ previous: "a", next: "c", nextToDo: "d" });
    expect(neighboursIn(ids, "d", todo)).toEqual({ previous: "c", next: null, nextToDo: "a" });
    expect(neighboursIn(ids, "a", () => false)).toEqual({ previous: null, next: "b", nextToDo: null });
  });
});

describe("filters", () => {
  it("opens with a rep's own work, and with everyone's for a manager", () => {
    expect(shown()).toEqual(["RFQ-2", "RFQ-3", "RFQ-1", "RFQ-5"]);
    expect(shown({}, dale)).toEqual(["RFQ-4", "RFQ-2", "RFQ-3", "RFQ-1", "RFQ-5"]);
    expect(shown({ owner: "all" })).toContain("RFQ-4");
    expect(shown({ owner: "tomas" })).toEqual(["RFQ-4"]);
  });

  it("narrows by state, need, rush, channel, value and what it needs", () => {
    expect(shown({ state: "waiting" })).toEqual(["RFQ-6"]);
    expect(shown({ state: "all", owner: "all" })).toHaveLength(8);
    expect(shown({ need: "now", owner: "all" })).toEqual(["RFQ-4", "RFQ-2"]);
    expect(shown({ need: "7" })).toEqual(["RFQ-3", "RFQ-1"]);
    expect(shown({ need: "none" })).toEqual(["RFQ-2", "RFQ-5"]);
    expect(shown({ rush: "yes" })).toEqual(["RFQ-2"]);
    expect(shown({ channel: "pdf" })).toEqual(["RFQ-3"]);
    expect(shown({ value: "1000" })).toEqual(["RFQ-2"]);
    expect(shown({ needs: "fixes" })).toEqual(["RFQ-3"]);
  });

  it("counts each choice with the other filters applied", () => {
    const states = ["todo", "waiting", "approved", "aside", "all"];
    expect(countBy(rows, filters(), "state", states, renee)).toEqual({
      todo: 4, waiting: 1, approved: 1, aside: 1, all: 7,
    });
    expect(countBy(rows, filters({ need: "now" }), "state", states, dale)).toMatchObject({ todo: 2, all: 2 });
    expect(countBy(rows, filters(), "owner", ["", "all", "tomas"], renee)).toEqual({ "": 4, all: 5, tomas: 1 });
    // A filter does not count against itself.
    expect(countBy(rows, filters({ channel: "pdf" }), "channel", ["", "email", "pdf"], renee)).toEqual({
      "": 4, email: 3, pdf: 1,
    });
  });

  it("leaves out what has not been read yet instead of guessing", () => {
    const unread = rows.map((row) => ({ ...row, open: null }));
    expect(visibleRows(unread, filters({ state: "all", owner: "all" }), renee)).toHaveLength(8);
    expect(visibleRows(unread, filters({ value: "0" }), renee)).toEqual([]);
    expect(visibleRows(unread, filters({ rush: "yes" }), renee)).toEqual([]);
  });

  it("knows when something is set, and clears all of it but the tab and the order", () => {
    expect(isNarrowed(filters({ state: "all", sort: "-value" }))).toBe(false);
    const set = filters({ state: "all", sort: "-value", q: "qo", rush: "yes" });
    expect(isNarrowed(set)).toBe(true);
    expect(cleared(set)).toEqual(filters({ state: "all", sort: "-value" }));
  });
});

describe("search", () => {
  const row = makeRow("RFQ-10", {
    title: "shop order",
    text: "4 of the plain-1 breakers\n2 cutler hammer ch-120",
    lines: [
      { text: "4 of the plain-1 breakers" },
      { mpn: "PLAIN2", text: "2 cutler hammer ch-120", crossedFrom: { brand: "Eaton", mpn: "CH120" } },
    ],
  });
  const finds = (query: string) => matchesSearch(row, query);

  it("looks through the words, the account and the sender", () => {
    expect(finds("shop order")).toBe(true);
    expect(finds("order shop")).toBe(true);
    expect(finds("test mech")).toBe(true);
    expect(finds("sam@test")).toBe(true);
    expect(finds("rfq-10")).toBe(true);
    expect(finds("aster")).toBe(false);
  });

  it("finds the part that was matched, and the number they gave, in any form", () => {
    expect(finds("PLAIN-1")).toBe(true);
    expect(finds("plain 2")).toBe(true);
    expect(finds("ch 120")).toBe(true);
    expect(finds("CH230")).toBe(false);
  });
});

describe("who a request is from", () => {
  const from = (header: { company?: string; contact?: string }, sender: string | null) => {
    const row = makeRow("PASTE-1", { customerId: null, from: sender ? { name: sender, email: "" } : null, lines: [{}] });
    Object.assign(row.open!.result.header, header);
    return row;
  };

  it("is their company, then who sent it, then who signed it", () => {
    expect(accountName(from({ company: "Halloran Pike", contact: "Rick" }, "Front Desk"))).toBe("Halloran Pike");
    expect(accountName(from({ contact: "Rick" }, "Front Desk"))).toBe("Front Desk");
    expect(accountName(from({ contact: "Rick" }, null))).toBe("Rick");
    expect(accountName(from({}, null))).toBe("Unknown sender");
    expect(accountName(makeRow("RFQ-9", { lines: [{}] }))).toBe("Test Mechanical");
  });

  it("is found by that name, also when somebody typed it in", () => {
    const row = from({ company: "Halloran Pike" }, null);
    expect(matchesSearch(row, "halloran")).toBe(true);
  });
});

describe("sorting", () => {
  const order = (sort: string) =>
    [...rows].slice(0, 4).sort(sorter(sort, NOW)).map((row) => row.id);

  it("sorts by any column, either way, and falls back to what is next", () => {
    expect(order("-value")).toEqual(["RFQ-2", "RFQ-1", "RFQ-4", "RFQ-3"]);
    expect(order("received")).toEqual(["RFQ-4", "RFQ-1", "RFQ-3", "RFQ-2"]);
    expect(order("need")).toEqual(["RFQ-4", "RFQ-3", "RFQ-1", "RFQ-2"]);
    expect(order("account")[0]).toBe("RFQ-3");
    expect(order("nonsense")).toEqual(order("next"));
  });
});

describe("saved views", () => {
  it("come back exactly as they were saved", () => {
    const set = filters({ state: "all", q: "dorsey & sons", value: "1000" });
    expect(fromQuery(asQuery(set))).toEqual(set);
    expect(asQuery(filters())).toBe("");
    expect(fromQuery("nonsense=1&rush=yes")).toEqual(filters({ rush: "yes" }));
  });

  it("ship with three that work", () => {
    const seen = Object.fromEntries(
      BUILT_IN_VIEWS.map(({ id, query }) => [id, visibleRows(rows, fromQuery(query), renee).map((r) => r.id)]),
    );
    expect(seen).toEqual({ "rush-today": ["RFQ-2"], ready: ["RFQ-2", "RFQ-1"], "over-1000": ["RFQ-2"] });
  });
});

describe("the summary", () => {
  it("counts what waits for the person signed in", () => {
    expect(workload(rows, renee)).toEqual({ todo: 4, now: 1 });
    expect(workload(rows, dale)).toEqual({ todo: 5, now: 2 });
  });
});
