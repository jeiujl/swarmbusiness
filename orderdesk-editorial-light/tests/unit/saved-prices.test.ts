import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PriceRow } from "@/lib/price-file";
import type { Sku } from "@/lib/types";

/** Costs from a price file, after a reload and in the other tabs. */

const KEY = "orderdesk-prices";

function box(limit = Infinity) {
  const held = new Map<string, string>();
  return {
    held,
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, text: string) => {
      if (text.length > limit) throw new DOMException("full", "QuotaExceededError");
      held.set(key, text);
    },
    removeItem: (key: string) => void held.delete(key),
  };
}

let local: ReturnType<typeof box>;

async function openTab() {
  const heard: ((event: { key: string }) => void)[] = [];
  vi.stubGlobal("window", {
    localStorage: local,
    sessionStorage: box(),
    addEventListener: (_: string, listener: (event: { key: string }) => void) => heard.push(listener),
  });
  vi.stubGlobal("document", { addEventListener: () => {}, visibilityState: "visible" });
  vi.resetModules();
  const [prices, store, { applyPriceFile }, { DEMO_BOOK }, { useRemembering }] = await Promise.all([
    import("@/lib/price-list"),
    import("@/lib/store"),
    import("@/lib/price-file"),
    import("@/lib/book"),
    import("@/lib/saved"),
  ]);
  const desk = store.useDesk.getState;
  /** Imports a file that sets one cost, and one that brings an item we never had. */
  const importFile = (at: string, id: string, cost: number, fresh?: string) => {
    const { book } = desk();
    const before = book.sku(id)!;
    const rows = [{ kind: "changed", after: { ...before, cost } }] as PriceRow[];
    if (fresh) rows.push({ kind: "new", after: { ...before, id: fresh, mpn: fresh } as Sku } as PriceRow);
    const list = { book: applyPriceFile(book, rows, `import-${at}`), name: "costs.csv", at, changed: 1, added: fresh ? 1 : 0, before: book };
    return prices.startUsing(list);
  };
  return { ...prices, ...store, desk, DEMO_BOOK, importFile, useRemembering, hear: () => heard.forEach((listener) => listener({ key: KEY })) };
}

const MONDAY = "2027-01-11T09:00:00.000Z";
const TUESDAY = "2027-01-12T09:00:00.000Z";
const [A, B] = ["SQD-QO120", "SQD-QO130"];

beforeEach(() => {
  local = box();
});
afterEach(() => vi.unstubAllGlobals());

describe("costs from a price file", () => {
  it("are back after a reload, with what several files brought", async () => {
    const tab = await openTab();
    tab.importFile(MONDAY, A, 41, "NEW-1");
    const { kept } = tab.importFile(TUESDAY, B, 52);
    expect(kept).toBe(true);

    const { desk, DEMO_BOOK } = await openTab();
    const { book } = desk();
    expect([book.sku(A)!.cost, book.sku(B)!.cost]).toEqual([41, 52]);
    expect(book.sku("NEW-1")!.mpn).toBe("NEW-1");
    expect(book.sku(A)!.aliases).toEqual(DEMO_BOOK.sku(A)!.aliases);
    expect(book.version).toBe(tab.desk().book.version);
    expect(book.skus.length).toBe(DEMO_BOOK.skus.length + 1);
  });

  it("are the old ones again once the import is undone, one file at a time", async () => {
    const tab = await openTab();
    tab.importFile(MONDAY, A, 41);
    tab.importFile(TUESDAY, B, 52).undo();
    const { book } = (await openTab()).desk();
    expect([book.sku(A)!.cost, book.sku(B)!.cost === 52]).toEqual([41, false]);

    const last = await openTab();
    last.backToDemoCatalog();
    expect(local.getItem(KEY)).toBeNull();
    expect((await openTab()).desk().book.version).toBe("demo");
  });

  it("come back when going back to the demo catalog is undone, for good", async () => {
    const tab = await openTab();
    tab.importFile(MONDAY, A, 41);
    const undo = tab.backToDemoCatalog();
    expect(tab.desk().book.version).toBe("demo");
    undo();
    expect(tab.desk().book.sku(A)!.cost).toBe(41);
    expect((await openTab()).desk().book.sku(A)!.cost).toBe(41);
  });

  it("reach the other tabs, and leave them the same way", async () => {
    const [first, other] = [await openTab(), await openTab()];
    first.importFile(MONDAY, A, 41);
    other.hear();
    expect(other.desk().book.sku(A)!.cost).toBe(41);
    first.backToDemoCatalog();
    other.hear();
    expect(other.desk().book.version).toBe("demo");
  });

  it("last until the tab is closed when they do not fit, and the desk is saved all the same", async () => {
    const tab = await openTab();
    local = Object.assign(local, box(100_000));
    const { book } = tab.desk();
    const many = Array.from({ length: 3000 }, (_, i) => ({ kind: "new", after: { ...book.skus[0], id: `X-${i}`, mpn: `X-${i}` } }) as PriceRow);
    const { applyPriceFile } = await import("@/lib/price-file");
    const { kept } = tab.startUsing({ book: applyPriceFile(book, many, "import-big"), name: "all.csv", at: MONDAY, changed: 0, added: 3000, before: book });
    expect(kept).toBe(false);
    expect(tab.desk().book.sku("X-7")).not.toBeNull();
    expect(tab.useRemembering.getState().noRoom).toBe(false);
    tab.desk().decide("RFQ-2041", "L1", { qty: 3 });
    expect(tab.useRemembering.getState().noRoom).toBe(false);
  });

  it("are left out where they cannot be read, and the others stay", async () => {
    const tab = await openTab();
    tab.importFile(MONDAY, A, 41);
    const saved = JSON.parse(local.getItem(KEY)!);
    saved.items.push({ id: B, cost: "free" }, { id: "NEW-2" }, null);
    local.setItem(KEY, JSON.stringify(saved));
    const { book } = (await openTab()).desk();
    expect(book.sku(A)!.cost).toBe(41);
    expect(typeof book.sku(B)!.cost).toBe("number");
    expect(book.sku("NEW-2")).toBeNull();
    local.setItem(KEY, "{oops");
    expect((await openTab()).desk().book.version).toBe("demo");
  });

  it("tried out in a show go with it", async () => {
    const tab = await openTab();
    tab.importFile(MONDAY, A, 41);
    tab.playOnCopy();
    tab.importFile(TUESDAY, A, 99);
    expect((await openTab()).desk().book.sku(A)!.cost).toBe(41);
    tab.backToOwn();
    tab.backToOwnPrices();
    expect(tab.desk().book.sku(A)!.cost).toBe(41);
  });
});
