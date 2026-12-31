import { describe, expect, it } from "vitest";
import { CATALOG } from "@/data/catalog";
import { CUSTOMERS } from "@/data/customers";
import { DEMO_BOOK, indexBook } from "@/lib/book";
import { runEngine } from "@/lib/engine";
import type { Ours } from "@/lib/types";

/** Whose replies are ours is said by the book, so that every company reads its own as its own. */

const readFor = (ours: Ours | undefined, text: string) =>
  runEngine({ text, from: null, receivedAt: "2027-01-12T16:30:00.000Z" }, indexBook({ version: `ours ${JSON.stringify(ours)}`, skus: CATALOG, customers: CUSTOMERS, ours })).lines;
const reply = (from: string) => `We'll think about it.\n\nFrom: ${from}\nSent: Tuesday, January 5, 2027 9:14 AM\nTo: Jim Stroud\nSubject: RE: fuses\n\n12 FRN-R-30 @ 6.10\n3 D222N @ 210.00`;

describe("our own people", () => {
  const ours: Ours = { domains: ["northforksupply.example", "northforkcounter@gmail.com"], people: ["Ada Lindholm"] };

  it("are known by our domain, by a whole address and by name", () => {
    for (const from of ["Ada Lindholm", "Lindholm, Ada", "Somebody New <new@northforksupply.example>", "Counter <counter@mail.northforksupply.example>", "North Fork <northforkcounter@gmail.com>"]) {
      expect(readFor(ours, reply(from)), from).toEqual([]);
    }
  });

  it("are not everybody with the same kind of mailbox or half a name", () => {
    for (const from of ["Jim Stroud <jimstroud@gmail.com>", "Ada Price <ada@stroudhvac.example>", "Jim Stroud <jim@notnorthforksupply.example>", "Renee Kowalczyk"]) {
      expect(readFor(ours, reply(from)), from).toHaveLength(2);
    }
  });

  it("are never a free mail domain, even when somebody lists one", () => {
    expect(readFor({ domains: ["gmail.com"], people: [] }, reply("Jim Stroud <jimstroud@gmail.com>"))).toHaveLength(2);
  });

  it("are the demo company's in the demo, and nobody's in a book that does not say", () => {
    expect(DEMO_BOOK.ours?.people).toContain("Renee Kowalczyk");
    expect(readFor(DEMO_BOOK.ours, reply("Renee Kowalczyk"))).toEqual([]);
    expect(readFor(undefined, reply("Renee Kowalczyk"))).toHaveLength(2);
  });
});
