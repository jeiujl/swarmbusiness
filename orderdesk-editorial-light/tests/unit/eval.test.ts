import { describe, expect, it } from "vitest";
import type { Book, EngineResult, ExpectedLine, OrderLine, Sku } from "@/lib/types";
import {
  barePo,
  confidentlyWrong,
  locate,
  meets,
  pair,
  scoreCase,
  silentMistakes,
  summarise,
  TARGETS,
  type Case,
} from "../../scripts/eval/score";

/** The scorer decides whether we may trust the engine, so it is checked against answers worked out by hand. */

const sku = (id: string) => ({ id, mpn: id }) as Sku;
const BOOK: Book = { version: "test", customers: [], skus: ["A", "B", "C"].map(sku) };

/** An engine line over some words of the text. The first number is the quantity, the rest is the item. */
function read(body: string, words: string, more: Partial<OrderLine> & { sku?: string | null } = {}): OrderLine {
  const start = body.indexOf(words);
  if (start < 0) throw new Error(`"${words}" is not in the text`);
  const number = /\d+/.exec(words)!;
  const itemStart = start + number.index + number[0].length + 1;
  const { sku: match = "A", ...rest } = more;
  return {
    id: `L${start}`,
    source: {
      start,
      end: start + words.length,
      text: words,
      parts: [
        { kind: "qty", start: start + number.index, end: start + number.index + number[0].length },
        { kind: "item", start: itemStart, end: start + words.length },
      ],
    },
    qty: Number(number[0]),
    written: { qty: Number(number[0]), unit: null },
    conversion: null,
    requestedPrice: null,
    match: match ? { skuId: match, confidence: 97, method: "part-number", evidence: [] } : null,
    crossedFrom: null,
    alternatives: [],
    band: match ? "high" : "none",
    noSubs: false,
    substitute: null,
    issues: [],
    ...rest,
  };
}

function run(body: string, expected: ExpectedLine[], lines: OrderLine[], header: Partial<EngineResult["header"]> = {}) {
  const c: Case = {
    id: "T-1",
    kind: "email",
    input: { text: body, receivedAt: "2027-01-12T15:00:00.000Z" },
    customerId: "C-1",
    expected: { rush: false, lines: expected },
  };
  const result: EngineResult = {
    header: {
      customerId: "C-1",
      customerMatchedBy: null,
      contact: null,
      po: null,
      job: null,
      needBy: null,
      rush: null,
      shipTo: null,
      delivery: "delivery",
      noSubs: false,
      ...header,
    },
    lines,
    ignored: [],
    remarks: [],
    stages: [],
    ms: 0,
  };
  return scoreCase(c, result, 1, BOOK);
}

describe("finding the expected words in the text", () => {
  it("takes repeats in order and does not start inside a longer number", () => {
    const body = "12 AAA\n2 AAA\n2 AAA";
    const spans = locate(body, [
      { text: "2 AAA", skuId: "A", qty: 2 },
      { text: "2 AAA", skuId: "A", qty: 2 },
    ]);
    expect(spans.map((s) => s?.start)).toEqual([7, 13]);
  });

  it("goes back when the key is out of order, and says when words are not there at all", () => {
    const body = "4 AAA then 6 BBB";
    const lines = ["6 BBB", "4 AAA", "9 CCC"].map((text) => ({ text, skuId: "A", qty: 1 }));
    expect(locate(body, lines).map((s) => s?.start)).toEqual([11, 0, undefined]);
    expect(run(body, lines, []).notInText).toEqual(["9 CCC"]);
  });
});

describe("pairing", () => {
  it("tells apart two items read from the same row", () => {
    const body = "send 4 AAA and 6 BBB please";
    const row = { start: 0, end: body.length, text: body };
    const a = read(body, "4 AAA", { sku: "A" });
    const b = read(body, "6 BBB", { sku: "B" });
    a.source = { ...a.source, ...row };
    b.source = { ...b.source, ...row };
    const expected = [
      { text: "4 AAA", skuId: "A", qty: 4 },
      { text: "6 BBB", skuId: "B", qty: 6 },
    ];
    expect(pair(locate(body, expected), expected, [b, a])).toEqual([a, b]);
  });

  it("counts a row read twice as one line found and one false line", () => {
    const body = "4 AAA";
    const score = run(body, [{ text: "4 AAA", skuId: "A", qty: 4 }], [read(body, "4 AAA"), read(body, "4 AAA")]);
    expect(score.lines[0].got).not.toBeNull();
    expect(score.extra).toHaveLength(1);
  });

  it("takes a line that was struck out for one that is not on the order", () => {
    const body = "4 AAA\n6 BBB\nscratch the BBB";
    const struck = { ...read(body, "6 BBB", { sku: "B" }), leftOff: { start: 12, end: 27, text: "scratch the BBB", how: "taken-back" as const } };
    const four = { text: "4 AAA", skuId: "A", qty: 4 };
    expect(run(body, [four], [read(body, "4 AAA", { sku: "A" }), struck]).extra).toEqual([]);
    // And when they did want it, it was lost.
    expect(run(body, [four, { text: "6 BBB", skuId: "B", qty: 6 }], [read(body, "4 AAA", { sku: "A" }), struck]).lines[1]).toMatchObject({ got: null, item: "wrong" });
  });

  it("does not pair lines that merely sit next to each other", () => {
    const body = "4 AAA\n6 BBB";
    const score = run(body, [{ text: "4 AAA", skuId: "A", qty: 4 }], [read(body, "6 BBB")]);
    expect(score.lines[0]).toMatchObject({ got: null, item: "wrong", qty: false });
    expect(score.extra).toHaveLength(1);
  });
});

describe("marking a line", () => {
  const body = "4 AAA";
  const one = (expected: Partial<ExpectedLine>, line: Partial<OrderLine> & { sku?: string | null }) =>
    run(body, [{ text: "4 AAA", skuId: "A", qty: 4, ...expected }], [read(body, "4 AAA", line)]).lines[0];
  const other = { skuId: "A", confidence: 40, method: "description" as const, evidence: [] };

  it("accepts the right item, or another a person would also accept", () => {
    expect(one({}, {}).item).toBe("first");
    expect(one({ alsoAcceptable: ["B"] }, { sku: "B" }).item).toBe("first");
    expect(one({}, { sku: "B" }).item).toBe("wrong");
    expect(one({}, { sku: "B", alternatives: [other] }).item).toBe("listed");
  });

  it("wants no match at all for something we do not carry", () => {
    expect(one({ skuId: null }, { sku: null }).item).toBe("first");
    expect(one({ skuId: null }, { sku: "B" }).item).toBe("wrong");
    expect(one({ skuId: null, alsoAcceptable: ["B"] }, { sku: "B" }).item).toBe("first");
  });

  it("leaves out items the catalog does not have yet", () => {
    expect(one({ skuId: "LATER" }, {})).toMatchObject({ item: "untested", qty: null });
  });

  it("checks named prices to the cent and notices invented ones", () => {
    expect(one({ requestedPrice: 1.1 }, { requestedPrice: 1.1 }).price).toBe(true);
    expect(one({ requestedPrice: 1.1 }, { requestedPrice: 1.12 }).price).toBe(false);
    expect(one({ requestedPrice: 1.1 }, {}).price).toBe(false);
    expect(one({}, { requestedPrice: 1.1 }).price).toBe(false);
    expect(one({}, {}).price).toBeNull();
  });

  it("calls out a wrong answer only when the engine was sure of it", () => {
    expect(confidentlyWrong(one({}, { sku: "B" }))).toBe(true);
    expect(confidentlyWrong(one({}, { sku: "B", band: "low" }))).toBe(false);
    expect(confidentlyWrong(one({}, {}))).toBe(false);
  });

  it("holds a wrong count against it as much as a wrong item", () => {
    expect(confidentlyWrong(one({}, { qty: 6 }))).toBe(true);
    expect(confidentlyWrong(one({}, { qty: 6, band: "check" }))).toBe(false);
  });
});

describe("mistakes nobody is told about", () => {
  const body = "4 AAA\nsuite 210 BLVD";
  const quiet = (more: Partial<OrderLine> & { sku?: string | null }, extra: OrderLine[] = []) => {
    const { misread, invented } = silentMistakes(run(body, [{ text: "4 AAA", skuId: "A", qty: 4 }], [read(body, "4 AAA", more), ...extra]));
    return [misread.length, invented.length];
  };
  const issue = (severity: "check" | "info") => ({ code: "qty-unclear" as const, severity, message: "" });

  it("are wrong items and wrong counts with nothing to look at", () => {
    expect(quiet({})).toEqual([0, 0]);
    expect(quiet({ sku: "B" })).toEqual([1, 0]);
    expect(quiet({ qty: 6 })).toEqual([1, 0]);
  });

  it("are none once the line asks for a look, and a note in passing is no such thing", () => {
    expect(quiet({ qty: 6, issues: [issue("check")] })).toEqual([0, 0]);
    expect(quiet({ sku: "B", band: "check" })).toEqual([0, 0]);
    expect(quiet({ qty: 6, issues: [issue("info")] })).toEqual([1, 0]);
  });

  it("are also lines nobody asked for", () => {
    expect(quiet({}, [read(body, "210 BLVD", { sku: "B" })])).toEqual([0, 1]);
    expect(quiet({}, [read(body, "210 BLVD", { sku: "B", band: "low" })])).toEqual([0, 0]);
  });
});

describe("the header", () => {
  it("reads purchase order numbers the way accounting would compare them", () => {
    for (const written of ["PO# 4417-B", "P.O. 4417-B", "po 4417b", "Purchase Order No. 4417-B", "4417-B"]) {
      expect(barePo(written)).toBe("4417B");
    }
    expect(barePo("POLK-22")).toBe("POLK22");
  });

  it("compares need-by dates as days from the day the request arrived", () => {
    const { header } = run("x", [], [], { needBy: { value: "2027-01-14", span: null } });
    expect(header.needBy).toEqual({ want: null, got: "2", right: false });
    expect(header.po).toEqual({ want: null, got: null, right: true });
  });
});

describe("totals", () => {
  it("counts a missed line against everything, and false lines against what came back", () => {
    const body = "4 AAA\n6 BBB\n8 CCC\nsuite 210 BLVD";
    const score = run(
      body,
      [
        { text: "4 AAA", skuId: "A", qty: 4 },
        { text: "6 BBB", skuId: "B", qty: 6 },
        { text: "8 CCC", skuId: "C", qty: 8 },
      ],
      [read(body, "4 AAA"), read(body, "6 BBB", { sku: "C" }), read(body, "210 BLVD", { sku: "B", band: "low" })],
    );
    const summary = summarise([score]);
    expect(summary).toMatchObject({
      found: { right: 2, of: 3 },
      falseLines: { right: 1, of: 3 },
      item: { right: 1, of: 3 },
      qty: { right: 2, of: 3 },
    });
    expect(summary.bands.high).toEqual({ right: 1, of: 2 });
    expect(summary.silent).toEqual({ right: 1, of: 3 });
    expect(TARGETS.filter((t) => meets(t, summary))).toEqual([]);
  });

  it("holds up on nothing at all", () => {
    expect(TARGETS.every((t) => meets(t, summarise([])))).toBe(true);
  });
});
