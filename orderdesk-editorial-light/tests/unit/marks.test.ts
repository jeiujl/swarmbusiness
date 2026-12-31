import { describe, expect, it } from "vitest";
import { cellsIn, gridOf, tableRuns } from "@/components/workbench/columns";
import { isBlank, layOut, type TextBlock } from "@/components/workbench/marks";
import type { EngineResult, LineSource } from "@/lib/types";

const textOf = (blocks: TextBlock[]) =>
  blocks
    .flatMap((block) => block.rows)
    .flatMap((row) => row.cells)
    .map((cell) => cell.runs.flatMap((run) => run.pieces.map((p) => p.text)).join("") + cell.gap)
    .join("");

const words = (row: string) => cellsIn(row).map(({ start, end }) => row.slice(start, end));

const source = (text: string, line: string, qty: string, item: string): LineSource => {
  const start = text.indexOf(line);
  const at = (needle: string) => {
    const from = text.indexOf(needle, start);
    return { start: from, end: from + needle.length };
  };
  return {
    start,
    end: start + line.length,
    text: line,
    parts: [
      { kind: "qty", ...at(qty) },
      { kind: "item", ...at(item) },
    ],
  };
};

const read = (
  sources: LineSource[],
  ignored: EngineResult["ignored"] = [],
  header: Partial<EngineResult["header"]> = {},
) =>
  ({
    header,
    ignored,
    remarks: [],
    lines: sources.map((s, i) => ({ id: `L${i + 1}`, source: s })),
  }) as unknown as EngineResult;

describe("finding columns", () => {
  it("splits on wide gaps, tabs and pipes, not on single spaces", () => {
    expect(words("12   EA    QO120 breaker   8.15")).toEqual(["12", "EA", "QO120 breaker", "8.15"]);
    expect(words("12\tQO120\tplug-on breaker")).toEqual(["12", "QO120", "plug-on breaker"]);
    expect(words("| 12 | QO120 |")).toEqual(["12", "QO120"]);
  });

  it("does not take two spaces after a full stop for a column", () => {
    expect(words("Need these Friday.  Call me when ready.")).toHaveLength(1);
    expect(tableRuns(["Need these Friday.  Call me.", "Same truck as before.  Thanks."])).toEqual([]);
  });

  it("still splits after a full stop when the row is in columns anyway", () => {
    expect(words("No.  Qty   Unit  Description")).toEqual(["No.", "Qty", "Unit", "Description"]);
  });

  it("keeps a missing cell empty instead of shifting the rest", () => {
    const rows = [
      "QTY   PART        PRICE",
      "12    QO120       8.15",
      "4     QO230",
      "1                 2.00",
    ];
    const grid = gridOf(rows)!;
    expect(grid.map((cells) => cells.map((c) => c !== null))).toEqual([
      [true, true, true],
      [true, true, true],
      [true, true, false],
      [true, false, true],
    ]);
  });

  it("puts right-aligned numbers in one column", () => {
    const grid = gridOf(["   2  QO120", " 140  QO230", "1200  QO115"])!;
    expect(grid.every((cells) => cells.length === 2)).toBe(true);
  });

  it("counts empty tab cells", () => {
    const grid = gridOf(["qty\tpart\tprice", "4\t\t2.00"])!;
    expect(grid[1].map((c) => c !== null)).toEqual([true, false, true]);
  });
});

describe("laying out a document", () => {
  const text = [
    "Hi,",
    "",
    "need 12 QO120 and 4 QO230 by friday",
    "",
    "QTY   PART        PRICE",
    "-----------------------",
    "2     QO115       6.90",
    "10    QO250",
    "",
    "Mike  |  815-555-0113",
    "",
    "> old message",
  ].join("\n");

  it("never loses or changes a character", () => {
    const at = text.indexOf("Mike");
    const result = read(
      [source(text, "12 QO120", "12", "QO120"), source(text, "2     QO115       6.90", "2", "QO115")],
      [{ start: at, end: text.length, reason: "Signature" }],
      { needBy: { value: "2027-01-15", span: { start: text.indexOf("friday"), end: text.indexOf("friday") + 6 } } },
    );
    expect(textOf(layOut(text, null))).toBe(text);
    expect(textOf(layOut(text, result))).toBe(text);
    for (const odd of ["", "\n", "a\r\nb\r\n", "\n\n a\t\tb \nc\t d\n", "   ", "x"]) {
      expect(textOf(layOut(odd, null))).toBe(odd);
    }
  });

  it("marks two lines read from one sentence, each once", () => {
    const result = read([
      source(text, "12 QO120", "12", "QO120"),
      source(text, "4 QO230", "4", "QO230"),
    ]);
    const runs = layOut(text, result).flatMap((b) => b.rows.flatMap((r) => r.cells.flatMap((c) => c.runs)));
    expect(runs.filter((r) => r.lineId).map((r) => [r.lineId, r.first])).toEqual([
      ["L1", true],
      ["L2", true],
    ]);
    const first = runs.find((r) => r.lineId === "L1")!;
    expect(first.pieces.map((p) => [p.part, p.text])).toEqual([
      ["qty", "12"],
      [null, " "],
      ["item", "QO120"],
    ]);
  });

  it("knows a table row belongs to one line, and keeps a typed rule inside its table", () => {
    const line = "2     QO115       6.90";
    const blocks = layOut(text, read([source(text, line, "2", "QO115")]));
    expect(blocks.map((b) => b.kind)).toEqual(["prose", "table", "prose"]);
    const [heading, rule, ...rows] = blocks[1].rows;
    expect(isBlank(heading)).toBe(false);
    expect(isBlank(rule)).toBe(true);
    expect(rows.map((row) => row.lineId)).toContain("L1");
  });

  it("draws a rule between paragraphs as a rule", () => {
    const kinds = layOut("From: Mike\n----------\nneed 12 QO120", null).map((b) => b.kind);
    expect(kinds).toEqual(["prose", "rule", "prose"]);
  });

  it("says why a block was left out and keeps the blank rows inside it", () => {
    const at = text.indexOf("Mike");
    const blocks = layOut(text, read([], [{ start: at, end: text.length, reason: "Signature" }]));
    const last = blocks.at(-1)!;
    expect(last.ignored).toBe("Signature");
    expect(last.rows).toHaveLength(3);
  });

  it("gives the reason once for a stretch that was left out for one reason", () => {
    const pitch = "Hello there,\nwe sell leads.\n\nA         B\n1         2\n3         4\n\nBuy now.";
    const reason = "A sales message to us, not a request";
    const at = pitch.indexOf("we sell");
    const blocks = layOut(pitch, read([], [
      { start: 0, end: 12, reason: "Greeting" },
      { start: at, end: pitch.length, reason },
    ]));
    expect(blocks.length).toBeGreaterThan(3);
    expect(blocks.filter((block) => block.ignored === reason).length).toBeGreaterThan(1);
    expect(blocks.map((block) => block.note).filter(Boolean)).toEqual(["Greeting", reason]);
  });

  it("does not count the mark in front of a quoted row as one of its words", () => {
    const thread = "cancel all of it\n> 4 QO120\n>\n> 2 QO230\n> \nthanks";
    const reason = "Older message in the thread";
    const [said, quoted, ...rest] = layOut(thread, read([], [{ start: thread.indexOf("4 QO120"), end: thread.indexOf("\nthanks"), reason }]));
    expect([said.ignored, said.rows.length]).toEqual([null, 1]);
    expect([quoted.ignored, quoted.note, quoted.rows.length]).toEqual([reason, reason, 4]);
    expect(rest.map((block) => block.ignored)).toEqual([null]);
  });

  it("gives it again when something else stands between", () => {
    const thread = "> old\nneed 2 hom120\n> older";
    const blocks = layOut(thread, read([], [
      { start: 0, end: 5, reason: "Quoted message" },
      { start: thread.indexOf("> older"), end: thread.length, reason: "Quoted message" },
    ]));
    expect(blocks.map((block) => block.note)).toEqual(["Quoted message", null, "Quoted message"]);
  });

  it("gives words added by hand their own line, also inside a longer one", () => {
    const long = "4 hom120 and the usual wire nuts";
    const words = "the usual wire nuts";
    const result = read([
      source(long, long, "4", "hom120"),
      { ...source(long, words, "the", "usual wire nuts") },
    ]);
    const runs = layOut(long, result).flatMap((b) => b.rows.flatMap((r) => r.cells.flatMap((c) => c.runs)));
    expect(runs.map((run) => [run.lineId, run.pieces.map((p) => p.text).join("")])).toEqual([
      ["L1", "4 hom120 and "],
      ["L2", words],
    ]);
  });

  // It takes some 60 ms on a quiet machine. The limit is for a mistake that makes it take minutes.
  it("gives words that stand for several lines to all of them", () => {
    const text = "same as last time\n2 QO120";
    const said = { start: 0, end: 17, text: "same as last time", parts: [{ kind: "item", start: 0, end: 17 }] };
    const result = {
      header: {},
      ignored: [],
      remarks: [],
      lines: ["L1", "A1", "A2"].map((id) => ({ id, source: said })).concat([
        { id: "L2", source: source(text, "2 QO120", "2", "QO120") as typeof said },
      ]),
    } as unknown as EngineResult;
    const [first, second] = layOut(text, result)[0].rows;
    const runs = first.cells[0].runs.filter((run) => run.lineId);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ lineId: "L1", others: ["A1", "A2"], first: true });
    expect(first).toMatchObject({ lineId: "L1", others: ["A1", "A2"] });
    expect(second).toMatchObject({ lineId: "L2", others: [] });
  });

  it("lays out sixty thousand characters quickly", () => {
    const long = `${text}\n`.repeat(Math.ceil(60_000 / text.length));
    const started = performance.now();
    layOut(long, null);
    expect(performance.now() - started).toBeLessThan(3000);
  });
});

describe("what was pushed to the right edge by hand", () => {
  const QUOTE = [
    "Quotation 55172                                          Page 1 of 1",
    "",
    "Ln  Qty  Item                  Description                     Unit price  Extended",
    "1   1    HOM3060M200PC         Load center 200A main breaker       189.00    189.00",
    "2   8    HOM120                Breaker 1 pole 20A                    5.79     46.32",
    "",
    "                                                         Merchandise total   235.32",
    "Prices firm for 10 days.",
  ].join("\n");
  const wordsOf = (cells: TextBlock["rows"][0]["cells"]) =>
    cells.map((cell) => cell.runs.flatMap((run) => run.pieces.map((piece) => piece.text)).join("").trim());
  const aside = (text: string, tables?: boolean) =>
    layOut(text, null, { tables }).flatMap(({ rows }) => rows.filter((row) => row.aside).map((row) => wordsOf(row.cells)));

  it("is a piece of its own, and nothing of the text is lost", () => {
    expect(aside(QUOTE)).toEqual([["Quotation 55172", "Page 1 of 1"], ["", "Merchandise total   235.32"]]);
    expect(textOf(layOut(QUOTE, null))).toBe(QUOTE);
  });

  it("stays where it is on a page in typewriter letters", () => {
    expect(aside(QUOTE, false)).toEqual([]);
  });

  it("is no indented list and no second column further left", () => {
    expect(aside("Need these:\n        12 QO120\n        4 QO230\nThanks")).toEqual([]);
    expect(aside("Ship to:          14 Mill Rd\nThis is a sentence that is quite a bit longer than the row above it.")).toEqual([]);
  });
});

describe("sentences no line uses", () => {
  it("are marked where they stand, also over a line break, and lose nothing of the text", () => {
    const text = "10 QO120\nand call me before\nthe truck leaves\n";
    const start = text.indexOf("call me");
    const end = text.indexOf("\n", text.indexOf("truck"));
    const result = { ...read([source(text, "10 QO120", "10", "QO120")]), remarks: [{ start, end, topic: "delivery" }] } as EngineResult;
    const blocks = layOut(text, result);
    const pieces = blocks.flatMap(({ rows }) => rows.flatMap(({ cells }) => cells.flatMap(({ runs }) => runs.flatMap((run) => run.pieces))));
    expect(pieces.filter(({ remark }) => remark).map((piece) => piece.text).join("")).toBe(text.slice(start, end));
    expect(pieces.find(({ remark }) => remark)!.remark).toBe(`said-${start}`);
    expect(textOf(blocks)).toBe(text);
  });
});
