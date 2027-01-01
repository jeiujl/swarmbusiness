import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import type { EngineResult } from "@/lib/types";

/** Letters that look like ours and are others: from another keyboard, a web page that makes its own bold, a PDF or a Mac. */

const read = (text: string): EngineResult => runEngine({ text, subject: "Order", receivedAt: "2027-01-12T10:30" });
const linesOf = ({ lines }: EngineResult) => lines.map(({ qty, match, issues }) => `${qty} ${match?.skuId ?? "none"}${issues.some(({ severity }) => severity !== "info") ? "?" : ""}`);

/** Every stretch of the text that the reading points at. */
function pointedAt(text: string): string[] {
  const { header, lines, ignored, remarks } = read(text);
  const fields = [header.po, header.job, header.needBy, header.rush, header.shipTo].flatMap((field) => field?.span ?? []);
  const ofLines = lines.flatMap(({ source, leftOff, said }) => [source, ...source.parts, ...(leftOff ? [leftOff] : []), ...(said ?? [])]);
  return [...fields, ...ofLines, ...ignored, ...remarks].map(({ start, end }) => text.slice(start, end));
}

const moved = (capital: number, small: number, digit: number) => (text: string) =>
  text.replace(/[A-Za-z\d]/g, (ch) => String.fromCodePoint(ch.charCodeAt(0) + (/[A-Z]/.test(ch) ? capital - 65 : /[a-z]/.test(ch) ? small - 97 : digit - 48)));
const STYLES: [string, (text: string) => string][] = [
  ["the wide letters of an Asian keyboard", moved(0xff21, 0xff41, 0xff10)],
  ["bold", moved(0x1d400, 0x1d41a, 0x1d7ce)],
  ["bold without serifs", moved(0x1d5d4, 0x1d5ee, 0x1d7ec)],
  ["typewriter", moved(0x1d670, 0x1d68a, 0x1d7f6)],
];

describe("letters in another dress", () => {
  const ORDER = "Hi Renee,\n\nPO 5512, job Harlem Rd\n10 QO120\n4 QO230 breakers @ $18.40\n2 HOM120\nScratch the HOM120.\nAre these UL listed?\nNeed them by Friday.\n\nThanks,\nGary";

  it.each(STYLES)("are read as the plain ones, and every mark stands where the words are written: %s", (_, dress) => {
    const [odd, plain] = [read(dress(ORDER)), read(ORDER)];
    expect(linesOf(plain)).toEqual(["10 SQD-QO120", "4 SQD-QO230", "2 SQD-HOM120"]);
    expect(linesOf(odd)).toEqual(linesOf(plain));
    expect(pointedAt(ORDER)).toEqual(expect.arrayContaining(["5512", "10 QO120", "Friday.", "Are these UL listed?", "Hi Renee,"]));
    expect(pointedAt(dress(ORDER))).toEqual(pointedAt(ORDER).map(dress));
    expect(odd.header.po?.value).toBe("5512");
    for (const { source } of odd.lines) expect(dress(ORDER).slice(source.start, source.end)).toBe(source.text);
  });

  it("are read in a subject line as well", () => {
    expect(runEngine({ text: "10 QO120", subject: STYLES[1][1]("PO 5512"), receivedAt: "2027-01-12T10:30" }).header.po?.value).toBe("5512");
  });

  it("keep their place on a line that was taken back, and in what they say of a line", () => {
    const [, bold] = STYLES[1];
    const text = `${bold("Morning")},\n10 QO120\n4 QO230\n${bold("Scratch the QO230")}\n${bold("Make the QO120 12")}`;
    const { lines } = read(text);
    expect(text.slice(lines[1].leftOff!.start, lines[1].leftOff!.end)).toContain(bold("Scratch"));
    expect(lines[0].qty).toBe(12);
    expect(lines[0].said!.map(({ start, end }) => text.slice(start, end)).join()).toContain(bold("12"));
  });
});

describe("signs that are more or less than one letter", () => {
  it.each([
    ["fi as one sign", "6 \ufb01lters 16x25x1 merv 8", "6 filters 16x25x1 merv 8"],
    ["ffi and fl", "2 o\ufb03ce \ufb02ex whips 1/2 6 ft", "2 office flex whips 1/2 6 ft"],
    ["an accent behind its letter", "10 conectores EMT de 1/2 a compresio\u0301n", "10 conectores EMT de 1/2 a compresión"],
    ["an accent in a part number", "10 QO\u0301120", "10 QO120"],
  ])("read as what they say: %s", (_, odd, plain) => {
    const [odds, plains] = [read(odd), read(plain)];
    expect(linesOf(odds)).toEqual(linesOf(plains));
    expect(odds.lines[0].match).not.toBeNull();
    expect(odds.lines[0].source.text).toBe(odd.slice(odds.lines[0].source.start, odds.lines[0].source.end));
  });
});

describe("letters of another alphabet that look like ours", () => {
  it.each([
    ["10 Q\u041e120", "10 SQD-QO120"],
    ["4 \u0412\u041a60\u041d", "4 BRO-BK60H"],
    ["3 \u041048", "3 GAT-A48"],
    ["6 \u0397\u039f\u039c120", "6 SQD-HOM120"],
  ])("are ours in a part number: %s", (text, line) => {
    expect(linesOf(read(text))).toEqual([line]);
  });

  it("are left alone in a word of their own", () => {
    expect(linesOf(read("\u041f\u0440\u0438\u0432\u0435\u0442, 10 QO120 \u0441\u043f\u0430\u0441\u0438\u0431\u043e"))).toEqual(["10 SQD-QO120"]);
  });
});

describe("a number that has to be guessed from its looks", () => {
  it.each([["10 Q0120", "SQD-QO120"], ["10 QOI2O", "SQD-QO120"], ["4 HOMl2O", "SQD-HOM120"], ["2 THQLII2O", "GEI-THQL1120"]])("is sure when most of it stands as printed: %s", (text, id) => {
    expect(read(text).lines[0].match).toMatchObject({ skuId: id });
    expect(read(text).lines[0].match!.confidence).toBeGreaterThanOrEqual(90);
  });

  it("is asked about when most of it does not", () => {
    for (const { match, issues } of read("4 021OQ").lines) {
      expect(match?.confidence ?? 0).toBeLessThan(90);
      expect(issues.some(({ severity }) => severity !== "info")).toBe(true);
    }
  });
});

describe("a long row of one sign", () => {
  const timed = (row: string) => {
    const started = performance.now();
    const { lines } = read(`10 QO120\n${row}\n4 QO230`);
    expect([lines[0], lines.at(-1)].map((line) => line?.match?.skuId)).toEqual(["SQD-QO120", "SQD-QO230"]);
    return performance.now() - started;
  };
  const LONG = 200_000;
  const PROSE = "Please have them ready by the north gate, and call me when they are. ";

  it.each([".", "-", "_", "=", "*"])("takes no longer to read than prose: %s", (sign) => {
    read("10 QO120");
    const prose = timed(PROSE.repeat(LONG / PROSE.length));
    expect(timed(sign.repeat(LONG))).toBeLessThan(prose + 500);
    expect(timed(`QO130 ${sign.repeat(LONG)} 6`)).toBeLessThan(prose + 500);
  });
});
