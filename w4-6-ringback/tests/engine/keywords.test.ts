import { describe, expect, it } from "vitest";
import { matchKeywords, splitByKeywords } from "@/lib/keywords";

const PLUMBING = ["burst", "flood", "leak", "sewage", "backing up", "no water", "gas smell"];

/** What counts towards urgency, as typed. */
const hits = (text: string, keywords: readonly string[] = PLUMBING) =>
  matchKeywords(text, keywords)
    .filter((match) => !match.negated)
    .map((match) => match.text);

const negated = (text: string, keywords: readonly string[] = PLUMBING) =>
  matchKeywords(text, keywords)
    .filter((match) => match.negated)
    .map((match) => match.text);

describe("finding a keyword", () => {
  it("reports the keyword, the text as typed and where it sits", () => {
    const text = "Pipe BURST under my sink";
    expect(matchKeywords(text, PLUMBING)).toEqual([
      { keyword: "burst", text: "BURST", start: 5, end: 10, negated: false },
    ]);
    expect(text.slice(5, 10)).toBe("BURST");
  });

  it.each([
    ["it leaks", "leaks"],
    ["it leaked all night", "leaked"],
    ["still leaking", "leaking"],
    ["basement is flooding", "flooding"],
    ["the pipe's burst", "burst"],
    ["pipe bursting!!", "bursting"],
    ["burst-pipe in the crawlspace", "burst"],
    ["it is backed up", "backed up"],
    ["drain backs up", "backs up"],
    ["gas smells in the hall", "gas smells"],
  ])("accepts common endings: %s", (text, expected) => {
    expect(hits(text)).toEqual([expected]);
  });

  it.each([
    ["dripping", "drip", "dripping"],
    ["the breaker tripped", "trip", "tripped"],
    ["smoking a bit", "smoke", "smoking"],
    ["it collapsed", "collapse", "collapsed"],
    ["two batteries", "battery", "batteries"],
    ["pipes gushing", "gush", "gushing"],
    ["it flooded", "flooding", "flooded"],
    ["water leaks", "leaking", "leaks"],
    ["roof caved in", "caving in", "caved in"],
  ])("follows spelling changes: %s for %s", (text, keyword, expected) => {
    expect(hits(text, [keyword])).toEqual([expected]);
  });

  it.each([
    ["an outburst of anger", "burst"],
    ["floodlight is out", "flood"],
    ["a leaky tap", "leak"],
    ["leeks for soup", "leak"],
    ["who cares, nobody cared", "car"],
    ["a fir came down", "fire"],
    ["bleach", "blea"],
    ["we'll be home", "well"],
  ])("does not reach into other words: %s", (text, keyword) => {
    expect(matchKeywords(text, [keyword])).toEqual([]);
  });

  it("leaves repeated letters alone", () => {
    expect(matchKeywords("leaaaking", ["leak"])).toEqual([]);
  });

  it("matches a phrase only when its words sit together", () => {
    expect(hits("we have no   water")).toEqual(["no   water"]);
    expect(hits("no, water is fine")).toEqual([]);
    expect(hits("no. Water is fine")).toEqual([]);
    expect(hits("no hot water")).toEqual([]);
  });

  it("prefers the longest keyword at the same spot", () => {
    expect(matchKeywords("gas leak in the hall", ["leak", "gas leak", "gas"])).toMatchObject([
      { keyword: "gas leak", text: "gas leak" },
    ]);
  });

  it("treats curly, straight and missing apostrophes alike", () => {
    for (const typed of ["won't light", "won’t light", "wont light"]) {
      expect(hits(`pilot ${typed}`, ["won't light"])).toEqual([typed]);
      expect(hits(`pilot ${typed}`, ["wont light"])).toEqual([typed]);
      expect(hits(`pilot ${typed}`, ["won’t light"])).toEqual([typed]);
    }
  });

  it("works with accents and other scripts", () => {
    expect(hits("il y a un DÉGÂT d'eau", ["dégât"])).toEqual(["DÉGÂT"]);
    expect(hits("ਪਾਣੀ ਲੀਕ ਹੋ ਰਿਹਾ", ["ਲੀਕ"])).toEqual(["ਲੀਕ"]);
  });

  it("finds every mention in order", () => {
    expect(hits("burst pipe, basement flooding, sewage smell")).toEqual([
      "burst",
      "flooding",
      "sewage",
    ]);
  });
});

describe("negation", () => {
  it.each([
    "not flooding",
    "it's not leaking",
    "no leak",
    "no leaks here",
    "isn't burst",
    "isn’t burst",
    "isnt burst",
    "stopped leaking",
    "it finally stopped flooding",
    "we stopped the leak",
    "never leaks",
    "no longer leaking",
    "no more leaks",
    "no active leak",
    "no sign of a leak",
    "not actually leaking",
    "it has not flooded",
    "it hasn't been leaking",
    "I don't think it's leaking",
    "I dont see any leaks",
    "didn't find any leaks",
    "I don't think that it's leaking",
    "can't find any leaks",
    "can't see any flooding",
    "nothing is leaking",
    "it isn't a flood",
    "not like it's flooding",
    "no sewage",
  ])("is caught: %s", (text) => {
    expect(hits(text)).toEqual([]);
    expect(negated(text)).toHaveLength(1);
  });

  it("covers both halves of an or", () => {
    expect(hits("no leaks or flooding")).toEqual([]);
    expect(hits("not burst or leaking")).toEqual([]);
    expect(hits("no smell or leak that I can see")).toEqual([]);
    expect(hits("no gas smell or leaks")).toEqual([]);
    expect(hits("draining fine. smell or leak in the hall")).toEqual(["leak"]);
  });

  it.each([
    ["won't stop leaking", "leaking"],
    ["it hasn't stopped leaking", "leaking"],
    ["it never stopped leaking", "leaking"],
    ["can't stop the leak", "leak"],
    ["how do I stop the flooding", "flooding"],
    ["please stop the leak", "leak"],
    ["can't find the leak", "leak"],
    ["your guy didn't fix the leak", "leak"],
    ["not sure where the leak is", "leak"],
    ["not sure if it's burst", "burst"],
    ["not just a leak", "leak"],
    ["can't flush without it flooding", "flooding"],
  ])("does not hide a problem that is still there: %s", (text, expected) => {
    expect(hits(text)).toEqual([expected]);
  });

  it.each([
    ["No, it's flooding", "flooding"],
    ["No its flooding", "flooding"],
    ["no there's a leak", "leak"],
    ["not draining, flooding the laundry room", "flooding"],
    ["Not good. Pipe burst", "burst"],
    ["not flooding but leaking", "leaking"],
    ["water is not on and pipe burst", "burst"],
    ["sink not draining leaking underneath", "leaking"],
    ["toilet won't flush leaking everywhere", "leaking"],
    ["not home - pipe burst", "burst"],
    ["not again 😩 leaking", "leaking"],
  ])("stays inside its own clause: %s", (text, expected) => {
    expect(hits(text)).toEqual([expected]);
  });

  describe("when the keyword itself says no", () => {
    const HEAT = ["no heat", "no power", "sparks", "burning smell", "leak"];

    it.each([
      ["we have no heat", ["no heat"]],
      ["there's no heat and it's -20", ["no heat"]],
      ["we dont have no heat", ["no heat"]],
      ["no heat, burning smell", ["no heat", "burning smell"]],
      ["no power sparks from the panel", ["no power", "sparks"]],
      ["no heat or power, leak by the furnace", ["no heat", "leak"]],
      ["furnace not working burning smell", ["burning smell"]],
    ])("still counts: %s", (text, expected) => {
      expect(hits(text, HEAT)).toEqual(expected);
    });

    it("is not triggered by the bare noun", () => {
      expect(hits("the heat is on", HEAT)).toEqual([]);
    });
  });
});

describe("robustness", () => {
  it("ignores blank, duplicate and symbol-only keywords", () => {
    expect(matchKeywords("burst", ["", "   ", "!!!", "(.*", "burst", "Burst"])).toHaveLength(1);
    expect(matchKeywords("burst", [])).toEqual([]);
    expect(matchKeywords("", PLUMBING)).toEqual([]);
  });

  it("never treats a keyword as a pattern", () => {
    expect(matchKeywords("anything at all", [".*", "a|b", "[a-z]+", "\\w", "(", "*"])).toEqual([]);
    expect(hits("call c++ guy", ["c++"])).toEqual(["c"]);
  });

  it("survives text nobody should send", () => {
    for (const text of ["\uD800", "’’’", "'", "\n\n", "🔥🔥", "no", "not not not", "\u0000leak"]) {
      expect(() => splitByKeywords(text, PLUMBING)).not.toThrow();
    }
  });

  it("follows a list that changes", () => {
    const keywords = ["leak"];
    expect(hits("burst and leaking", keywords)).toEqual(["leaking"]);
    keywords.push("burst");
    expect(hits("burst and leaking", keywords)).toEqual(["burst", "leaking"]);
  });

  it("is quick on a long message", () => {
    const long = "the pipe is not leaking but the ceiling is flooding ".repeat(2000);
    const started = performance.now();
    expect(matchKeywords(long, PLUMBING)).toHaveLength(4000);
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("splitting a message for display", () => {
  it("alternates plain and matched parts", () => {
    expect(splitByKeywords("Pipe burst, not flooding", PLUMBING)).toEqual([
      { text: "Pipe ", match: null },
      { text: "burst", match: expect.objectContaining({ keyword: "burst", negated: false }) },
      { text: ", not ", match: null },
      { text: "flooding", match: expect.objectContaining({ keyword: "flood", negated: true }) },
    ]);
  });

  it("always adds up to the original text", () => {
    for (const text of [
      "",
      "burst",
      "leak leak",
      "  spaced  out  leak ",
      "no match here",
      "é🔥leak",
    ]) {
      expect(
        splitByKeywords(text, PLUMBING)
          .map((part) => part.text)
          .join(""),
      ).toBe(text);
    }
  });

  it("highlights a stored message from its own keywords", () => {
    // Messages keep keywords the way the caller typed them.
    expect(splitByKeywords("Leaking bad", ["Leaking"])[0]?.match?.text).toBe("Leaking");
  });
});
