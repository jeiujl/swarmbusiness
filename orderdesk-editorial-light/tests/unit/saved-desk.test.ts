import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Quote } from "@/lib/types";
import { quoteWith } from "./saved-fixtures";

/** The desk as a browser keeps it: what is read back after a reload, in another tab, and when it is damaged. */

const KEY = "orderdesk-pro";

/** What a browser gives a page to remember things with. full: it takes nothing more. */
function box() {
  const held = new Map<string, string>();
  const state = { full: false };
  return {
    state,
    held,
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, text: string) => {
      if (state.full) throw new DOMException("full", "QuotaExceededError");
      held.set(key, text);
    },
    removeItem: (key: string) => void held.delete(key),
  };
}

let local: ReturnType<typeof box>;

/** Opens the app in a tab. The same session box again is a reload. */
async function openTab(session = box()) {
  vi.stubGlobal("window", { localStorage: local, sessionStorage: session, addEventListener: () => {} });
  vi.stubGlobal("document", { addEventListener: () => {}, visibilityState: "visible" });
  vi.resetModules();
  const [store, saved] = await Promise.all([import("@/lib/store"), import("@/lib/saved")]);
  return { ...store, ...saved, session, desk: store.useDesk.getState };
}

const put = (state: unknown, version = 1) => local.setItem(KEY, JSON.stringify({ state, version }));
const kept = () => JSON.parse(local.getItem(KEY)!).state;

beforeEach(() => {
  local = box();
});
afterEach(() => vi.unstubAllGlobals());

const PASTED = {
  id: "paste-1",
  origin: "paste",
  channel: "email",
  title: "Need parts",
  from: null,
  receivedAt: "2027-01-12T10:00:00.000Z",
  text: "12 ea QO120",
};
const WORK = { decisions: { L1: { qty: 3 } }, seconds: 4, activeAt: 1, touches: 1, quoteId: null, approved: false, bookVersion: "demo" };

describe("what is saved may be damaged, or come from an older version", () => {
  it.each([
    ["not JSON", "{oops"],
    ["no state", '{"state":null,"version":1}'],
    ["nothing in its fields", '{"state":{"work":null,"docs":null,"quotes":null,"events":null,"brand":null},"version":1}'],
    ["text where lists belong", '{"state":{"work":"x","docs":"y","quotes":7,"views":{},"floors":[]},"version":1}'],
  ])("opens a clean desk when there is %s", async (_, text) => {
    local.setItem(KEY, text);
    const { desk, openOrder } = await openTab();
    expect(desk()).toMatchObject({ docs: [], work: {}, quotes: [], events: {}, floors: {}, views: [] });
    expect(desk().brand.name).not.toBe("");
    expect(openOrder(desk(), "RFQ-2041")).not.toBeNull();
  });

  it("drops the entries it cannot read and keeps the ones beside them", async () => {
    const good = quoteWith("Q-10440");
    put({
      docs: [{ id: "paste-2", title: "x" }, PASTED, null],
      work: { "RFQ-2041": {}, "RFQ-2042": null, "paste-1": WORK, "RFQ-2043": { ...WORK, decisions: { L1: { qty: "lots" }, L2: { qty: 2 } } } },
      quotes: [{ id: "Q-10432" }, good],
      events: { "Q-10440": [{ kind: "sent", at: "2027-01-12T10:00:00.000Z", by: "Renee" }, { kind: "eaten" }], "Q-1": 4 },
      floors: { wire: { key: 12, contract: "a" }, nonsense: { key: 1 } },
      brand: { name: "Ours", accent: 5 },
      personId: "nobody",
      views: [{ id: "v1", name: "Rush", query: "rush=yes" }, { id: "v2" }],
    });
    const { desk, personOf, openOrder } = await openTab();
    expect(desk().docs.map(({ id }) => id)).toEqual(["paste-1"]);
    expect(desk().work["paste-1"]).toEqual({ ...WORK, owner: "renee" });
    expect(desk().work["RFQ-2043"].decisions).toEqual({ L2: { qty: 2 } });
    expect(desk().quotes).toEqual([good]);
    expect(desk().events).toEqual({ "Q-10440": [{ kind: "sent", at: "2027-01-12T10:00:00.000Z", by: "Renee" }] });
    expect(desk().floors).toEqual({ wire: { key: 12 } });
    expect(desk().brand).toMatchObject({ name: "Ours", accent: "#3450b5" });
    expect(desk().views.map(({ id }) => id)).toEqual(["v1"]);
    expect(personOf(desk()).name).not.toBe("");
    for (const id of ["RFQ-2041", "RFQ-2042", "RFQ-2043", "paste-1"]) expect(openOrder(desk(), id)).not.toBeNull();
  });

  it("keeps what an older version saved", async () => {
    put({ docs: [PASTED], work: { "paste-1": WORK }, quotes: [] }, 0);
    const { desk } = await openTab();
    expect(desk().work["paste-1"].decisions).toEqual({ L1: { qty: 3 } });
  });

  it("keeps what was set by hand about the whole order, field by field", async () => {
    const details = { delivery: "will-call", rush: false, needBy: "2027-01-15", shipTo: null, po: "88341", company: "Pike & Sons" };
    put({
      docs: [PASTED, { ...PASTED, id: "paste-2" }],
      work: {
        "paste-1": { ...WORK, details, detailsBy: "Renee Kowalczyk" },
        "paste-2": { ...WORK, details: { delivery: "by drone", rush: "yes", needBy: "soon", po: 7, job: "Unit 4" } },
      },
    });
    const { desk, openOrder } = await openTab();
    expect(desk().work["paste-1"]).toMatchObject({ details, detailsBy: "Renee Kowalczyk" });
    expect(desk().work["paste-2"].details).toEqual({ job: "Unit 4" });
    expect(openOrder(desk(), "paste-1")!.result.header).toMatchObject({ delivery: "will-call", needBy: { value: "2027-01-15" } });
  });

  it("keeps goods that have only a name, a text that was put right, and the price before an ask", async () => {
    const exception = { price: 6, reason: "They buy all year", was: 6.81, askedBy: "Renee Kowalczyk", askedAt: "2027-01-12T15:00:00.000Z", status: "waiting" };
    put({
      docs: [PASTED, { ...PASTED, id: "paste-2" }],
      work: {
        "paste-1": {
          ...WORK,
          text: "6 HOM120\n2 HOM250",
          added: [{ id: "A1", qty: 2, words: "wall clock, 12 in", by: "Renee Kowalczyk" }, { id: "A2", qty: 1, by: "Renee Kowalczyk" }],
          decisions: { L1: { price: 6, exception }, A1: { notCarried: true } },
        },
        "paste-2": { ...WORK, text: 7 },
      },
    });
    const { desk, openOrder } = await openTab();
    const { doc, order, work } = openOrder(desk(), "paste-1")!;
    expect(doc.text).toBe("6 HOM120\n2 HOM250");
    expect(order.lines.map(({ qty, sku, source }) => [qty, sku?.mpn ?? source.text])).toEqual([[6, "HOM120"], [2, "HOM250"], [2, "2 wall clock, 12 in"]]);
    expect(work.decisions.A1.notCarried).toBe(true);
    expect(work.decisions.L1.exception).toEqual(exception);
    expect(desk().work["paste-2"].text).toBeUndefined();
  });

  it("opens an order again when the quote it was filed as is gone", async () => {
    put({ work: { "RFQ-2041": { ...WORK, approved: true, quoteId: "Q-10444" } } });
    const { desk, openOrder } = await openTab();
    expect(openOrder(desk(), "RFQ-2041")!.work).toMatchObject({ approved: false, quoteId: null });
  });
});

describe("two tabs, two people", () => {
  /** Counts what is written to the desk both tabs share. */
  const writes = () => {
    const spy = vi.spyOn(local, "setItem");
    return () => spy.mock.calls.filter(([key]) => key === KEY).length;
  };

  it("takes over what the other tab saved, and never writes it back", async () => {
    const rep = await openTab();
    const manager = await openTab();
    manager.desk().setPerson("dale");
    expect(rep.desk().personId).not.toBe("dale");
    manager.desk().setFloor("breakers", "key", 0.3);

    const written = writes();
    rep.catchUp();
    expect(rep.desk()).toMatchObject({ floors: { breakers: { key: 0.3 } } });
    expect(rep.desk().personId).not.toBe("dale");
    expect(written()).toBe(0);
  });

  it("leaves everyone who they are after a reload", async () => {
    const rep = await openTab();
    const who = rep.desk().personId;
    const manager = await openTab();
    manager.desk().setPerson("dale");
    expect((await openTab(rep.session)).desk().personId).toBe(who);
    expect((await openTab(manager.session)).desk().personId).toBe("dale");
    // A tab of its own starts as whoever worked here last.
    expect((await openTab()).desk().personId).toBe("dale");
  });

  it("files several orders in one go", async () => {
    const { desk } = await openTab();
    const written = writes();
    const quotes = desk().approveMany(["RFQ-2041", "RFQ-2046"], 60);
    expect(quotes).toHaveLength(2);
    expect(new Set(quotes.map(({ id }) => id)).size).toBe(2);
    expect(written()).toBe(1);
    expect(kept().quotes.map((quote: Quote) => quote.id)).toEqual(quotes.map(({ id }) => id).reverse());
  });
});

describe("a tab that has no room to save, beside one that saves", () => {
  /** A tab with a filed order that did not fit, and another one. There is room again. */
  async function twoTabs() {
    const [here, there] = [await openTab(), await openTab()];
    local.state.full = true;
    const quote = here.desk().approveOrder("RFQ-2041")!;
    here.desk().decide("RFQ-2049", "L1", { qty: 7 });
    here.desk().logQuote("Q-10431", "sent");
    local.state.full = false;
    expect(local.getItem(KEY)).toBeNull();
    return { here, there, quote };
  }

  it("keeps what it filed and decided, and saves it as soon as it fits", async () => {
    const { here, there, quote } = await twoTabs();
    there.desk().logQuote("Q-10431", "won", "PO 4471");
    there.desk().decide("RFQ-2037", "L1", { qty: 3 });

    here.catchUp();
    expect(here.desk().quotes).toEqual([quote]);
    expect(here.desk().work["RFQ-2041"]).toMatchObject({ approved: true, quoteId: quote.id });
    expect(here.desk().work["RFQ-2049"].decisions).toEqual({ L1: { at: expect.anything(), qty: 7 } });
    expect(here.desk().work["RFQ-2037"].decisions).toEqual({ L1: { at: expect.anything(), qty: 3 } });
    expect(here.desk().events["Q-10431"].map(({ kind }) => kind)).toEqual(["sent", "won"]);

    expect(kept().quotes).toHaveLength(1);
    there.catchUp();
    expect(there.desk().quotes.map(({ id }) => id)).toEqual([quote.id]);
    expect(there.desk().work["RFQ-2049"].decisions).toEqual({ L1: { at: expect.anything(), qty: 7 } });
  });

  it("goes on holding it while there is still no room, whatever the other tab saves", async () => {
    const { here, there, quote } = await twoTabs();
    for (const qty of [3, 4]) {
      local.state.full = false;
      there.desk().decide("RFQ-2037", "L1", { qty });
      local.state.full = true;
      here.catchUp();
      expect(here.desk().quotes).toEqual([quote]);
      expect(here.desk().work["RFQ-2037"].decisions).toEqual({ L1: { at: expect.anything(), qty } });
    }
    expect(kept().quotes).toEqual([]);
  });

  it("gives its quote another number when the other tab has filed one under the same", async () => {
    const { here, there, quote } = await twoTabs();
    const other = there.desk().approveOrder("RFQ-2046")!;
    expect(other.id).toBe(quote.id);

    here.catchUp();
    const [mine, theirs] = here.desk().quotes;
    expect(theirs).toEqual(other);
    expect(mine).toEqual({ ...quote, id: "Q-10433", formerIds: [quote.id] });
    expect(here.desk().work["RFQ-2041"].quoteId).toBe("Q-10433");
    expect(here.desk().work["RFQ-2046"].quoteId).toBe(quote.id);
    expect(here.nextNumber(here.desk())).toBe("Q-10434");
  });

  it("still holds it after a show, and lets go when somebody resets the demo", async () => {
    const { here, there, quote } = await twoTabs();
    here.playOnCopy();
    there.desk().decide("RFQ-2037", "L1", { qty: 3 });
    here.backToOwn();
    expect(here.desk().quotes).toEqual([quote]);
    expect(here.desk().work["RFQ-2037"].decisions).toEqual({ L1: { at: expect.anything(), qty: 3 } });

    local.state.full = true;
    here.desk().approveOrder("RFQ-2046");
    local.state.full = false;
    there.desk().resetDemo();
    here.catchUp();
    expect(here.desk()).toMatchObject({ quotes: [], work: {} });
  });
});

describe("requests that were pasted", () => {
  const pasted = (n: number) => ({ ...PASTED, id: `paste-${n}`, origin: "paste" as const, channel: "email" as const });

  it("are all kept while they are open, and otherwise the oldest that is done with goes", async () => {
    const { desk } = await openTab();
    for (let n = 1; n <= 31; n += 1) desk().open(pasted(n));
    expect(desk().docs).toHaveLength(31);

    desk().decide("paste-1", "L1", { qty: 77 });
    desk().setAside(["paste-2", "paste-9"], true);
    desk().open(pasted(32));
    const ids = desk().docs.map(({ id }) => id);
    expect(ids).toHaveLength(30);
    expect(ids).toContain("paste-1");
    expect(ids).not.toContain("paste-2");
    expect(desk().work["paste-1"].decisions).toEqual({ L1: { at: expect.anything(), qty: 77 } });
    expect(desk().work["paste-2"]).toBeUndefined();
  });
});

describe("whose a pasted request is", () => {
  const pasted = { ...PASTED, origin: "paste" as const, channel: "email" as const };

  it("stays with whoever was signed in when it came in, also after somebody else has opened it", async () => {
    const { desk } = await openTab();
    desk().setPerson("tomas");
    desk().open(pasted);
    desk().setPerson("dale");
    desk().open(pasted);
    desk().decide(pasted.id, "L1", { qty: 5 });
    expect(desk().work[pasted.id].owner).toBe("tomas");
    desk().restart(pasted.id);
    expect(desk().work[pasted.id].owner).toBe("tomas");
    expect((await openTab()).desk().work[pasted.id].owner).toBe("tomas");
  });

  it("is settled once for a request from before that was kept", async () => {
    put({ docs: [PASTED], work: { "paste-1": WORK, "RFQ-2041": WORK }, personId: "tomas" });
    const { desk } = await openTab();
    desk().setPerson("dale");
    expect(desk().work["paste-1"].owner).toBe("tomas");
    expect(desk().work["RFQ-2041"].owner, "a request of the demo has an owner of its own").toBeUndefined();
  });

  it("goes to the one it is handed to", async () => {
    const { desk } = await openTab();
    desk().open(pasted);
    desk().assign([pasted.id], "tomas");
    desk().open(pasted);
    expect(desk().work[pasted.id].owner).toBe("tomas");
  });
});

describe("a number that was given", () => {
  it("is not given again when the quote cannot be read any more", async () => {
    put({ quotes: [{ id: "Q-10440", revision: "broken" }] });
    const { desk, nextNumber } = await openTab();
    expect(desk().quotes).toEqual([]);
    expect(nextNumber(desk())).toBe("Q-10441");
    desk().setFloor("breakers", "key", 0.3);
    const later = await openTab();
    expect(later.nextNumber(later.desk())).toBe("Q-10441");
  });
});

describe("a browser that cannot remember", () => {
  it("says so once something would have been saved, and carries on", async () => {
    const { desk, useRemembering } = await openTab();
    expect(useRemembering.getState().noRoom).toBe(false);
    local.state.full = true;
    desk().decide("RFQ-2041", "L1", { qty: 9 });
    expect(desk().work["RFQ-2041"].decisions.L1.qty).toBe(9);
    expect(useRemembering.getState().noRoom).toBe(true);
  });

  it("works where storage is blocked", async () => {
    const blocked = { addEventListener: () => {} };
    for (const name of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(blocked, name, { get: () => { throw new DOMException("denied", "SecurityError"); } });
    }
    vi.stubGlobal("window", blocked);
    vi.stubGlobal("document", { addEventListener: () => {} });
    vi.resetModules();
    const { useDesk } = await import("@/lib/store");
    const { useRemembering } = await import("@/lib/saved");
    useDesk.getState().decide("RFQ-2041", "L1", { qty: 9 });
    expect(useDesk.getState().work["RFQ-2041"].decisions.L1.qty).toBe(9);
    expect(useRemembering.getState().noRoom).toBe(true);
  });
});

describe("a desk to play on", () => {
  const mine = () => put({ work: { "RFQ-2049": WORK }, quotes: [quoteWith("Q-10440")] });

  it("leaves the saved desk alone, also when the tab is closed in the middle", async () => {
    mine();
    const before = kept();
    const { desk, playOnCopy } = await openTab();
    playOnCopy();
    desk().decide("RFQ-2049", "L1", { removed: true });
    desk().decide("RFQ-2050", "L1", { qty: 5 });
    expect(kept()).toEqual(before);
    // A new tab knows nothing of it.
    const next = await openTab();
    expect(Object.keys(next.desk().work)).toEqual(["RFQ-2049"]);
    expect(next.desk().work["RFQ-2049"]).toEqual(WORK);
  });

  it("goes on after a reload, and gives the desk back with what other tabs did meanwhile", async () => {
    mine();
    const first = await openTab();
    first.playOnCopy();
    first.desk().decide("RFQ-2050", "L1", { qty: 5 });

    const other = await openTab();
    other.desk().decide("RFQ-2041", "L1", { qty: 8 });

    const again = await openTab(first.session);
    expect(again.desk().work["RFQ-2050"].decisions.L1.qty).toBe(5);
    expect(again.desk().work["RFQ-2041"]).toBeUndefined();
    again.backToOwn();
    expect(Object.keys(again.desk().work).sort()).toEqual(["RFQ-2041", "RFQ-2049"]);
    expect(again.desk().quotes.map((quote: Quote) => quote.id)).toEqual(["Q-10440"]);
    again.desk().decide("RFQ-2049", "L2", { qty: 2 });
    expect(Object.keys(kept().work).sort()).toEqual(["RFQ-2041", "RFQ-2049"]);
  });

  it("gives back a desk that nothing had been saved on", async () => {
    const first = await openTab();
    first.playOnCopy();
    first.desk().decide("RFQ-2050", "L1", { qty: 5 });
    const again = await openTab(first.session);
    again.backToOwn();
    expect(again.desk().work).toEqual({});
    expect(local.getItem(KEY)).toBeNull();
  });

  it("forgets the real desk too when the demo is reset", async () => {
    mine();
    const { desk, playOnCopy, backToOwn } = await openTab();
    playOnCopy();
    desk().resetDemo();
    backToOwn();
    expect(desk()).toMatchObject({ work: {}, quotes: [] });
    expect((await openTab()).desk().quotes).toEqual([]);
  });
});
