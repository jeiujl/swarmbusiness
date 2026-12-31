import { describe, expect, it } from "vitest";
import { linesOf, read } from "./engine-lines";

describe("a change of mind", () => {
  it.each([
    ["scratch that last one", "4 QO120\n2 QO230\nscratch that last one", ["4 QO120"]],
    ["wait, no", "4 QO120, 2 QO230, wait no QO230", ["4 QO120"]],
    ["hold that one", "4 QO120\n2 QO230 - hold that one", ["4 QO120"]],
    ["forget those", "4 HOM120. QO120 dual function? forget those", ["4 HOM120"]],
  ])("%s takes a line back", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });

  it("in a reply changes the list below it", () => {
    const reply = "Make the QO120 6 instead of 4.\n\nOn Tue, Jan 12, 2027 at 8:02 AM Pat Doe <pat@doe.example> wrote:\n> 4 QO120\n> 2 QO230";
    expect(linesOf(reply)).toEqual(["6 QO120", "2 QO230"]);
  });
});

describe("what is no line", () => {
  it.each([
    ["a letterhead and a form title", "Larkmoor Foods, Plant 2\nREQUEST FOR QUOTE\n\n12 QO120"],
    ["phone numbers and gate codes", "12 QO120\n\nGate code 4471, call 555-0142 when you get there"],
    ["drawings and sheets", "Per drawing E-101 rev 3, sheet 2 of 6:\n12 QO120"],
    ["a word about the typing", "Typing this with gloves on.\n\n12 QO120"],
    ["a disclaimer", "12 QO120\n\nThis message may contain confidential information. If you received it in error, delete it within 14 days."],
  ])("%s", (_, text) => {
    expect(linesOf(text)).toEqual(["12 QO120"]);
  });
});

describe("goods named once", () => {
  it.each([
    ["in a heading", "QO breakers:\n6 - 1 pole 20\n2 - 2 pole 30", ["6 QO120", "2 QO230"]],
    ["with the pipe that goes with the fittings", "EMT stuff, all set screw:\n1/2 connectors 100\nAnd the pipe: 40 sticks of 1/2", ["100 2122", "40 EMT-050"]],
    ["for bends", "black pipe 3/4:\n6 90s\n3 tees", ["6 BI-90-075", "3 BI-T-075"]],
    ["for refrigerants by number", "410a x4\n22 x1\n404 x2", ["4 R410A-25", "1 R22-30", "2 R404A-24"]],
  ])("%s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });
});

describe("goods told as a story", () => {
  it.each([
    ["The contactor is welded shut. It's a 3 pole 40 amp with a 24 volt coil. Can you get me two of them so I have a spare?", ["2 C340A"]],
    ["Do you have a multimeter in stock? The Fluke 116. Just one.", ["1 FLUKE-116"]],
    ["They have 1/2 EMT set screw connectors at $62.00/C and #12 stranded THHN at $178/M. Can you match that on 300 connectors, 4 reels black and 2 reels white?", ["300 2122", "4 THHN-12-STR-BLK-500", "2 THHN-12-STR-WHT-500"]],
  ])("%j", (text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });

  it("puts the price they were given on the line it was given for", () => {
    const { lines } = read("I was quoted $1.10 for QO120 and $14.20 for QO230. Can you do that on 40 of the 20s and 10 of the 30s?");
    expect(lines.map(({ qty, requestedPrice }) => [qty, requestedPrice])).toEqual([[40, 1.1], [10, 14.2]]);
  });
});

describe("damaged part numbers", () => {
  it.each([
    ["5 1451-W2", "5 1451-2W"],
    ["12 Q0120", "12 QO120"],
    ["12 qo 120", "12 QO120"],
    ["6 L1D25G7", "6 LC1D25G7"],
  ])("%s", (text, line) => {
    expect(linesOf(text)).toEqual([line]);
  });
});

describe("something they can only point at", () => {
  it("is a line of its own when it is in a picture", () => {
    expect(linesOf("can you do 2 of this one (photo)\n4 QO120")).toEqual(["2 ?", "4 QO120"]);
  });

  it("stays on the order next to things we know", () => {
    expect(linesOf("2 QO120\nneed 3 of these")).toEqual(["2 QO120", "3 ?"]);
    expect(linesOf("2 QO120\n3 of the ones in the photo")).toEqual(["2 QO120", "3 ?"]);
  });

  it("is what stands right below", () => {
    expect(linesOf("I need 2 of these:\nQO120")).toEqual(["2 QO120"]);
  });
});

describe("goods we have no word for", () => {
  it("stay on the order", () => {
    expect(linesOf("need 2 ladders and 6 HOM120")).toEqual(["2 ?", "6 HOM120"]);
    expect(linesOf("6 HOM120\n1 ladder\n3 gizmo")).toEqual(["6 HOM120", "1 ?", "3 ?"]);
  });

  it.each(["2 days", "1 more thing", "3 guys on site", "2nd floor"])("are not %s", (talk) => {
    expect(linesOf(`6 HOM120\n${talk}`)).toEqual(["6 HOM120"]);
  });
});

describe("an order behind a label", () => {
  it.each(["Needed", "Need by Friday", "Quote", "Attn Mike", "PO #4471", "Job #2231"])("is read after %s:", (label) => {
    expect(linesOf(`${label}: 4 QO120 and 6 QO230`)).toEqual(["4 QO120", "6 QO230"]);
  });

  it("ends the name of the job", () => {
    const { header, lines } = read("Job: Oak St remodel needs 4 QO120");
    expect(header.job?.value).toBe("Oak St remodel");
    expect(lines).toHaveLength(1);
  });

  it("is not made up from the name of a job", () => {
    expect(linesOf("Job: Building 7 boiler room, unit 4 pump\n\n4 QO120")).toEqual(["4 QO120"]);
  });
});

describe("the head of a request", () => {
  it("stays empty when nothing is said", () => {
    const { header } = read("4 QO120\n2 QO230");
    expect(header).toMatchObject({ customerId: null, po: null, needBy: null, rush: null, noSubs: false });
  });

  it("knows a pickup by the driver they send", () => {
    expect(read("4 QO120. I am sending a truck now.").header.delivery).toBe("will-call");
  });

  it("reads a scanned PO label", () => {
    expect(read("P.0. NO. 77120\n\n4 QO120").header.po?.value).toBe("77120");
  });

  it("does not take the date a price holds for the date they need it", () => {
    expect(read("4 QO120. Orders placed by January 22 will be honored at current pricing.").header.needBy).toBeNull();
  });
});

describe("a page of nothing but junk", () => {
  /** Anybody can mail us one, and the engine serves everybody in turn. */
  const SIZE = 60_000;

  it.each(["z ", "x ", "1 ", "1. ", "4,", "needed: 4 x\n", "<td>4</td>"])("does not hold up the desk: %j", (bit) => {
    const start = performance.now();
    read(bit.repeat(SIZE / bit.length));
    expect(performance.now() - start).toBeLessThan(5000);
  }, 60_000);
});
