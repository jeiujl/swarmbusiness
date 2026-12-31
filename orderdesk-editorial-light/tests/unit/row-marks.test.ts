import { describe, expect, it } from "vitest";
import { linesOf, read, struckOf } from "./engine-lines";

/** What stands next to goods on their own row and says that they are not wanted. */

describe("a mark on a row", () => {
  it.each([
    ["4 QO130\n2 QO260 - NO\n1 QO330", "2 QO260 marked: NO"],
    ["4 QO130\n2 QO260 (skip)\n1 QO330", "2 QO260 marked: (skip)"],
    ["4 QO130\n1 QO330\n2 QO260 (on hold)", "2 QO260 marked: (on hold)"],
    ["4 QO130\n2 QO260 - cancelled\n1 QO330", "2 QO260 marked: cancelled"],
    ["4 QO130\n2 QO260 (rejected)\n1 QO330", "2 QO260 marked: (rejected)"],
    ["4 QO130\n2 QO260 - declined by GC\n1 QO330", "2 QO260 marked: declined by GC"],
    ["4 QO130\n2 QO260 not approved\n1 QO330", "2 QO260 marked: not approved"],
    ["4 QO130\nCANCELLED: 2 QO260\n1 QO330", "2 QO260 marked: CANCELLED:"],
    ["4 QO130\n(skip) 2 QO260\n1 QO330", "2 QO260 marked: (skip)"],
    ["4 QO130\n2 QO260 - no need, got plenty\n1 QO330", "2 QO260 marked: no need, got plenty"],
    ["4 QO130\n2 QO260 -- hold for now\n1 QO330", "2 QO260 marked: hold for now"],
    ["4 QO130\n2 QO260 (cancelado)\n1 QO330", "2 QO260 marked: (cancelado)"],
    ["4 QO130\n2 QO260 VOID\n1 QO330", "2 QO260 marked: VOID"],
    ["4 QO130\n2 QO260 on hold till the GC signs off\n1 QO330", "2 QO260 marked: on hold till the GC signs off"],
    ["4 QO130\n2 QO260 - none\n1 QO330", "2 QO260 marked: none"],
    ["4 QO130\n2 QO260 - ya no\n1 QO330", "2 QO260 marked: ya no"],
    ["4 QO130\n2 QO260: no\n1 QO330", "2 QO260 marked: no"],
    ["4 QO130\n2 QO260 (have)\n1 QO330 (need)", "2 QO260 marked: (have)"],
    ["4 QO130\n2 QO260 - already have\n1 QO330", "2 QO260 marked: already have"],
    ["4 QO130\n2 QO260 -- by others\n1 QO330", "2 QO260 marked: by others"],
    ["4 QO130\n2 QO260 (owner furnished)\n1 QO330", "2 QO260 marked: (owner furnished)"],
    ["4 QO130\n2 QO260 N.I.C.\n1 QO330", "2 QO260 marked: N.I.C"],
  ])("takes the line off and shows why: %s", (text, struck) => {
    expect(linesOf(text)).toEqual(["4 QO130", "1 QO330"]);
    expect(struckOf(text)).toEqual([struck]);
  });

  it("is about the goods right before it when a row has more than one", () => {
    expect(linesOf("4 QO130, 2 QO260 - NO")).toEqual(["4 QO130"]);
    expect(linesOf("4 QO130 (skip), 2 QO260, 1 QO330")).toEqual(["2 QO260", "1 QO330"]);
  });

  it("stands among yeses with or without a dash, in front or behind", () => {
    expect(linesOf("4 QO130 yes\n2 QO260 no\n1 QO330 yes")).toEqual(["4 QO130", "1 QO330"]);
    expect(linesOf("YES 4 QO130\nNO 2 QO260\nYES 1 QO330")).toEqual(["4 QO130", "1 QO330"]);
    expect(linesOf("Mike's reply is in CAPS:\n> 4 QO130 - YES\n> 2 QO260 - NO\n> 1 QO330 - YES, MAKE IT 2")).toEqual(["4 QO130", "2 QO330"]);
  });

  it("may be a column of a table", () => {
    expect(linesOf("Qty\tPart\tStatus\n4\tQO130\tApproved\n2\tQO260\tRejected\n1\tQO330\tApproved")).toEqual(["4 QO130", "1 QO330"]);
    expect(linesOf("| Part | Qty | Status |\n| QO130 | 4 | ok |\n| QO260 | 2 | on hold |\n| QO330 | 1 | ok |")).toEqual(["4 QO130", "1 QO330"]);
  });

  it("may head the rows below it", () => {
    expect(linesOf("Approved:\n4 QO130\n1 QO330\n\nNot approved:\n2 QO260\n3 QO230")).toEqual(["4 QO130", "1 QO330"]);
    expect(linesOf("On hold:\n2 QO260\n\nOrder now:\n4 QO130\n1 QO330")).toEqual(["4 QO130", "1 QO330"]);
    expect(linesOf("4 QO130\n1 QO330\n\nNOT APPROVED\n2 QO260\n3 QO230")).toEqual(["4 QO130", "1 QO330"]);
  });
});

describe("words that only look like a mark", () => {
  it.each([
    ["2 aux contact blocks NO contact", 1],
    ["1 aux contact - NO", 1],
    ["2 contact blocks (NO)", 1],
    ["1 aux contact 1 NO 1 NC", 1],
    ["No. 12 THHN black, 500 ft", 1],
    ["PO NO 4471\n4 QO130", 1],
    ["4 QO130 - no subs", 1],
    ["4 QO130 - no rush", 1],
    ["4 QO130 (hold for pickup)", 1],
    ["4 QO130 (do not cancel)", 1],
    ["4 QO130 - not the plug-on kind", 1],
    ["4 QO130 (n/a at Menards)", 1],
    ["4 QO130, subs: no", 1],
    ["4 QO130 - rush: NO", 1],
    ["4 QO130 - don't need till Friday", 1],
    ["4 QO130 (not needed until the 15th)", 1],
    ["4 QO130 - skip if no stock", 1],
    ["4 QO130 - ok\n2 QO260 - ok", 2],
    ["4 QO130 (have you got them?)", 1],
    ["4 QO130 - have it ready by noon", 1],
    ["4 QO130 approved\n2 QO260 approved", 2],
  ])("leaves the line alone: %s", (text, lines) => {
    expect(struckOf(text)).toEqual([]);
    expect(linesOf(text)).toHaveLength(lines);
  });
});

describe("boxes", () => {
  it.each([
    "[x] 4 QO130\n[ ] 2 QO260\n[x] 1 QO330",
    "[X] 4 QO130\n[] 2 QO260\n[X] 1 QO330",
    "\u2611 4 QO130\n\u2610 2 QO260\n\u2611 1 QO330",
    "\u2705 4 QO130\n\u2b1c 2 QO260\n\u2705 1 QO330",
    "- [x] 4 QO130\n- [ ] 2 QO260\n- [x] 1 QO330",
    "(x) 4 QO130\n( ) 2 QO260\n(x) 1 QO330",
    "4 QO130 [x]\n2 QO260 [ ]\n1 QO330 [x]",
    "4 QO130\n\u274c 2 QO260\n1 QO330",
  ])("leave out what is not ticked among ticked ones: %s", (text) => {
    expect(linesOf(text)).toEqual(["4 QO130", "1 QO330"]);
    expect(read(text).lines.map(({ leftOff }) => leftOff?.how ?? null)).toEqual([null, "marked", null]);
  });

  it.each([
    "[ ] 4 QO130\n[ ] 2 QO260\n[ ] 1 QO330",
    "\u2610 4 QO130\n\u2610 2 QO260\n\u2610 1 QO330",
    "[x] 4 QO130\n[x] 2 QO260\n[x] 1 QO330",
    "\u25a1 4 QO130\n\u25a1 2 QO260\n\u25a1 1 QO330",
  ])("are a plain list when all of them look the same: %s", (text) => {
    expect(linesOf(text)).toEqual(["4 QO130", "2 QO260", "1 QO330"]);
  });
});

describe("words that are struck through", () => {
  it("take their goods with them", () => {
    expect(linesOf("4 QO130\n~~2 QO260~~\n1 QO330")).toEqual(["4 QO130", "1 QO330"]);
    expect(struckOf("4 QO130\n~~2 QO260~~\n1 QO330")).toEqual(["2 QO260 marked: ~~2 QO260~~"]);
    expect(linesOf("4 QO130\n~2 QO260~\n1 QO330")).toEqual(["4 QO130", "1 QO330"]);
    expect(linesOf("4 QO130, ~~2 QO260,~~ 1 QO330")).toEqual(["4 QO130", "1 QO330"]);
  });

  it("are no count when only the count is struck", () => {
    expect(linesOf("~~4~~ 6 QO130")).toEqual(["6 QO130"]);
    expect(linesOf("~~4 QO130~~ 6 QO130")).toEqual(["6 QO130"]);
  });

  it("are not what a single tilde stands for", () => {
    expect(linesOf("~4 QO130\n~2 QO260")).toEqual(["4 QO130", "2 QO260"]);
  });
});
