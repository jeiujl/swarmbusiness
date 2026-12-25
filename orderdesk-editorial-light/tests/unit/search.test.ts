import { describe, expect, it } from "vitest";
import { indexBook } from "@/lib/book";
import { searchAccounts, searchItems } from "@/lib/search";
import type { Customer, Sku } from "@/lib/types";

const item = (id: string, brand: string, description: string, change: Partial<Sku> = {}): Sku => ({
  id,
  mpn: id.slice(id.indexOf("-") + 1),
  brand,
  description,
  kind: "breaker",
  category: "breakers",
  attrs: {},
  uom: "EA",
  cost: 1,
  list: 2,
  stock: { RFD: 1, MSN: 0, DBQ: 0 },
  leadDays: 1,
  aliases: [],
  subs: [],
  replaces: [],
  ...change,
});

const account = (id: string, name: string, change: Partial<Customer> = {}): Customer => ({
  id,
  name,
  trade: "Electrical contractor",
  tier: "standard",
  contacts: [],
  domains: [],
  branch: "RFD",
  terms: "Net 30",
  taxExempt: false,
  address: [],
  lastPaid: {},
  ...change,
});

const book = indexBook({
  version: "search",
  skus: [
    item("SQD-QO120", "Square D", "BREAKER 1P 20A 120/240V 10KAIC QO PLUG-ON", { aliases: ["qo 20 amp single pole"], stock: { RFD: 40, MSN: 0, DBQ: 0 } }),
    item("SQD-QO1200", "Square D", "BREAKER 1P 200A MADE UP"),
    item("SQD-QO220", "Square D", "BREAKER 2P 20A 120/240V 10KAIC QO PLUG-ON"),
    item("BUS-FRN-R-30", "Bussmann", "FUSE 30A 250V TIME DELAY RK5", { kind: "fuse", category: "fuses", replaces: [{ brand: "Littelfuse", mpn: "FLNR030" }] }),
    item("RAC-232", "Raco", 'BOX STEEL 4" SQ 2-1/8" DEEP', { kind: "box", category: "boxes", aliases: ["1900 box deep"] }),
    item("SWR-NMB122250", "Southwire", "CABLE NM-B 12/2 W/GRD 250FT COIL YELLOW", { kind: "cable", category: "wire", aliases: ["romex 12/2"] }),
    item("AOS-ORM5456", "A.O. Smith", "MOTOR COND FAN 1/4HP 1075RPM 208/230V", { kind: "motor", category: "hvac-motors" }),
  ],
  customers: [
    account("C-1042", "Dorsey Mechanical", { trade: "HVAC contractor", address: ["Rockford, IL"], contacts: [{ name: "Mike Dorsey", email: "mike@dorseymech.example", phone: "" }] }),
    account("C-2000", "Rock Valley Electric"),
  ],
});

const ids = (query: string) => searchItems(book, query).map((hit) => hit.sku.id);

describe("finding items", () => {
  it.each(["QO120", "qo-120", "sqd qo120", "QO 120", "SQD-QO120"])("%s is one breaker, exact first", (query) => {
    expect(ids(query)[0]).toBe("SQD-QO120");
  });

  it("offers everything a half-typed number could become, exact and stocked first", () => {
    expect(ids("QO12")).toEqual(["SQD-QO120", "SQD-QO1200"]);
  });

  it("treats 30 and 030 as the same size, and says whose number it was", () => {
    expect(ids("FRN-R-030")).toEqual(["BUS-FRN-R-30"]);
    expect(searchItems(book, "FLNR30")[0]).toMatchObject({ via: "Littelfuse FLNR030" });
  });

  it("reads a scanned zero as an O when nothing else fits", () => {
    expect(ids("Q0220")).toEqual(["SQD-QO220"]);
  });

  it("knows slang, and shows which words it went by", () => {
    expect(searchItems(book, "1900 box")[0]).toMatchObject({ sku: { id: "RAC-232" }, via: "1900 box deep" });
    expect(ids("romex 12/2")).toEqual(["SWR-NMB122250"]);
  });

  it("takes words and sizes in any order, said any way", () => {
    expect(ids("20 amp two pole breaker")).toEqual(["SQD-QO220"]);
    expect(ids("breakers 20a 1p")[0]).toBe("SQD-QO120");
    expect(ids("motors 1/4 hp")).toEqual(["AOS-ORM5456"]);
    expect(ids("square d fuses")).toEqual([]);
  });

  it("finds nothing for nothing", () => {
    expect(ids("")).toEqual([]);
    expect(ids("  - ")).toEqual([]);
    expect(ids("zebra")).toEqual([]);
  });

  it("answers for a full-size catalog between two keystrokes", () => {
    const big = indexBook({
      version: "big",
      customers: [],
      skus: Array.from({ length: 10_000 }, (_, i) => item(`SQD-X${i}`, "Square D", `BREAKER ${i}A 120/240V`)),
    });
    searchItems(big, "warm up");
    const start = performance.now();
    expect(searchItems(big, "x9999")[0].sku.id).toBe("SQD-X9999");
    expect(performance.now() - start).toBeLessThan(120);
  });
});

describe("finding accounts", () => {
  it("goes by name first, then by who and where", () => {
    expect(searchAccounts(book, "rock").map((c) => c.id)).toEqual(["C-2000", "C-1042"]);
    expect(searchAccounts(book, "mike")[0].id).toBe("C-1042");
    expect(searchAccounts(book, "1042")[0].id).toBe("C-1042");
    expect(searchAccounts(book, "")).toEqual([]);
  });
});
