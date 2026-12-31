import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import { isUnclear } from "@/lib/no-match";

const NOTHING_SAID = "They do not say what they want here. Ask what they need.";
const IN_A_PICTURE = "They do not say what it is, only that it is in a picture. Ask for the part number.";

/** Each line as "2 SQD-QO120", or "3 ?" with what we have to ask, or "2 SQD-QO120 (or 4)" when they wrote two counts. */
const read = (text: string) =>
  runEngine({ text, receivedAt: "2027-01-12T15:00:00.000Z" }).lines.map((line) => {
    const said = line.issues.map((issue) => issue.message);
    if (!line.match) return `${line.qty} ? ${isUnclear(line) ? said.join(" ") : "no item"}`;
    const other = said.join(" ").match(/They (?:wrote|also wrote) “?(\d+)(?: more”)?(?: as well|\.)/)?.[1];
    return `${line.qty} ${line.match.skuId}${other ? ` (or ${other})` : ""}`;
  });

describe("something they ask for without naming it", () => {
  it.each([
    ["2 QO120\nneed 3 of these", 3],
    ["2 QO120\nand I need two like this one", 2],
    ["10 QO120 and a couple of these", 2],
    ["2 QO120\nneed 3 of these, 4 HOM120", 3],
  ])("keeps a line for %j", (text, qty) => {
    const lines = read(text);
    expect(lines).toContain(`${qty} ? ${NOTHING_SAID}`);
    expect(lines[0]).toMatch(/^\d+ SQD-QO120$/);
  });

  it.each([
    ["2 QO120\n3 of the ones in the photo", 3],
    ["Hi Renee,\nneed 2 QO120 and 4 of these (photo)\nthx", 4],
    ["Need 2 QO120 plus one like the picture", 1],
    ["2 QO120\n1 of whatever is in the picture", 1],
    ["2 QO120\nplus the one in the pic", 1],
    ["Need this one too (photo attached)\n2 QO120", 1],
    ["2 QO120, need 5 like the attached photo", 5],
    ["2 QO120\ncan you match the part in the picture? need 1", 1],
  ])("asks for the part number when it is in a picture: %j", (text, qty) => {
    expect(read(text).sort()).toEqual(["2 SQD-QO120", `${qty} ? ${IN_A_PICTURE}`].sort());
  });

  it.each([
    ["2 QO120\n2 of the one attached", 2],
    ["2 QO120 plus the attached list", 1],
  ])("asks for it when it is in a file that did not come along: %j", (text, qty) => {
    expect(read(text)).toEqual(["2 SQD-QO120", `${qty} ? They do not say what it is, only that it is attached. Ask for the part number.`]);
  });

  it("says so when that is all they wrote", () => {
    expect(read("need a dozen of them")).toEqual([`12 ? ${NOTHING_SAID}`]);
  });
});

describe("a photo that was read", () => {
  it("answers what the message says about it", () => {
    expect(read("1 TRCFD455 and what is in the photo\n\nIMG_2231.jpg\n12 QO120\n3 QO230")).toEqual(["1 PKD-TRCFD455", "12 SQD-QO120", "3 SQD-QO230"]);
    expect(read("need 2 of the one in the photo\n\nIMG_2231.jpg\nQO230")).toEqual(["2 SQD-QO230"]);
  });

  it("leaves a count open that it does not bear out", () => {
    expect(read("need 2 of the one in the photo\n\nIMG_2231.jpg\n12 QO120\n3 QO230")).toContain(`2 ? ${IN_A_PICTURE}`);
  });
});

describe("a second count for something they did name", () => {
  it.each([
    ["Can you send 2 QO120 and another one of those", 2, 1],
    ["need 2 QO120. Need 4 of those at the Elm St job too", 2, 4],
    ["2 QO120\nneed 5 more of the same", 2, 5],
    ["need 2 QO120 and 6 more", 2, 6],
    ["2 QO120\nand 12 rolls", 2, 12],
    ["2 QO120\nalso need 4", 2, 4],
    ["need 2 of these: QO120 x4", 4, 2],
  ])("is asked about, not dropped: %j", (text, qty, other) => {
    expect(read(text)).toEqual([`${qty} SQD-QO120 (or ${other})`]);
  });
});

describe("a count in front of the part it belongs to", () => {
  it.each([
    ["need 2 of these QO120", 2],
    ["please quote 6 of this: QO120", 6],
    ["I need 12 of this - QO120", 12],
    ["2 of these:\nQO120", 2],
    ["Do you have QO120? need 12 of those", 12],
  ])("is the quantity: %j", (text, qty) => {
    expect(read(text)).toEqual([`${qty} SQD-QO120`]);
  });
});

describe("words that ask for nothing", () => {
  it.each([
    "2 QO120\nwe have 3 of these already",
    "2 QO120\nI have 3 of these on the truck",
    "The 3 of these I got last week were bad, send 2 QO120",
    "2 QO120, need them by 3",
    "do you have any of these in stock?\n2 QO120",
  ])("add nothing to the order: %j", (text) => {
    expect(read(text)).toEqual(["2 SQD-QO120"]);
  });

  it("does not take the list they announce for one more item", () => {
    expect(read("we need these:\n2 QO120\n4 HOM120")).toEqual(["2 SQD-QO120", "4 SQD-HOM120"]);
    expect(read("3 of each of these\nQO120\nQO130")).toEqual(["3 SQD-QO120", "3 SQD-QO130"]);
  });
});
