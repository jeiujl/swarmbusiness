import { describe, expect, it } from "vitest";
import { DEMO_BOOK } from "@/lib/book";
import { countsAgain } from "@/lib/engine/again";

const PAST = [
  { skuId: "SQD-QO120", qty: 10 },
  { skuId: "SWR-NMB-12-2-250", qty: 2 },
  { skuId: "RAC-2122", qty: 100 },
  { skuId: "SWR-THHN-12-STR-BLK-500", qty: 4 },
  { skuId: "ALD-EMT-050", qty: 25 },
];
const [BREAKER, ROMEX, CONNECTOR, THHN, EMT] = PAST.map(({ skuId }) => skuId);

/** Only what is different this time, and what a person has to settle. */
function changes(text: string): Record<string, number | string> {
  const counts = countsAgain({ text }, PAST, DEMO_BOOK);
  return Object.fromEntries(counts.flatMap(({ qty, why }, i) => (why === "same" ? [] : [[PAST[i].skuId, why === "said" ? qty : why]])));
}

describe("same as last time, but", () => {
  it.each<[string, Record<string, number | string>]>([
    ["Same as last time", {}],
    ["Same as last time but double the wire", { [ROMEX]: 4, [THHN]: 8 }],
    ["Hi Renee, same as last time but double the wire and no connectors. Deliver to the shop. Rick", { [ROMEX]: 4, [THHN]: 8, [CONNECTOR]: 0 }],
    ["Same as last order, but 40 of the breakers and no connectors", { [BREAKER]: 40, [CONNECTOR]: 0 }],
    ["Repeat our last order please. Make it 5 rolls of the 12/2 romex and skip the emt", { [ROMEX]: 5, [EMT]: 0 }],
    ["the usual but double everything", { [BREAKER]: 20, [ROMEX]: 4, [CONNECTOR]: 200, [THHN]: 8, [EMT]: 50 }],
    ["same order as before, 20 QO120 instead of 10", { [BREAKER]: 20 }],
    ["same as last time without the connectors", { [CONNECTOR]: 0 }],
    ["same as last time minus the black wire", { [THHN]: 0 }],
    ["same as last time, just no wire", { [ROMEX]: 0, [THHN]: 0 }],
    ["Same as last time but 50 connectors", { [CONNECTOR]: 50 }],
    ["Same as last time plus 10 more breakers", { [BREAKER]: 20 }],
    ["Same as last time but twice as much romex", { [ROMEX]: 4 }],
    ["the usual, but only 1 roll of romex", { [ROMEX]: 1 }],
  ])("%s", (text, expected) => {
    expect(changes(text)).toEqual(expected);
  });

  it("counts in the unit we sell", () => {
    expect(changes("Same as last time but 1000 ft of romex")).toEqual({ [ROMEX]: 4 });
  });

  it("rounds up when half of it is no whole number", () => {
    expect(changes("same as last month but half the emt")).toEqual({ [EMT]: 13 });
  });

  it("leaves an item to its own line when they name it with a count", () => {
    expect(changes("Same as last time but 20 QO120")).toEqual({ [BREAKER]: "own-line" });
    expect(changes("Same as last time plus 3 QO120")).toEqual({});
    expect(changes("Same as last time and add 3 QO230")).toEqual({});
  });

  it("leaves to a person what it cannot settle", () => {
    expect(changes("same as last time but with QO130 instead of QO120")).toEqual({ [BREAKER]: "unclear" });
    expect(changes("Same as last time except make the romex 14/2")).toEqual({ [ROMEX]: "unclear" });
  });

  it("takes a rush, a date or a rule about substitutes for what it is", () => {
    for (const text of ["same as last time, no rush", "Same as last time but we need it by Friday", "same as last time, no substitutions"]) expect(changes(text)).toEqual({});
  });

  it("changes nothing when they do not speak of an earlier order", () => {
    expect(changes("double the wire")).toEqual({});
    expect(changes("")).toEqual({});
  });
});
