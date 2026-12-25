import { describe, expect, it } from "vitest";
import {
  average,
  capitalize,
  clamp,
  clock,
  countChars,
  countWords,
  decapitalize,
  draftId,
  fillSlots,
  findSlots,
  fold,
  hash,
  median,
  normalize,
  percent,
  pick,
  plural,
  sentences,
  speakingSeconds,
  stop,
  sum,
  thousands,
  unstop,
  words,
  wordSpans,
} from "@/lib/engine/text";
import { HARD_TEXTS } from "../fixtures/voices";

const split = (text: string) => sentences(text).map((sentence) => sentence.text);

describe("sentences", () => {
  it.each<[string, string[]]>([
    ["Do I boil it? No. The packet is wrong.", ["Do I boil it?", "No.", "The packet is wrong."]],
    ["Wait... what", ["Wait... what"]],
    ["I waited\u2026 Then it rang.", ["I waited\u2026", "Then it rang."]],
    ['"Are you okay?" she asked. Then she left.', ['"Are you okay?" she asked.', "Then she left."]],
    ['He said "no." Then he left.', ['He said "no."', "Then he left."]],
    ["It costs 3.5 pounds. Buy it.", ["It costs 3.5 pounds.", "Buy it."]],
    ["Dr. Vale said so, e.g. on Monday. I agreed.", ["Dr. Vale said so, e.g. on Monday.", "I agreed."]],
    ["Flour, sugar, etc. Then I mixed it.", ["Flour, sugar, etc.", "Then I mixed it."]],
    ["I run at 5 a.m. and sleep at ten. Really?!", ["I run at 5 a.m. and sleep at ten.", "Really?!"]],
    ["1. The one that writes your emails\n2. The one that edits", ["1. The one that writes your emails", "2. The one that edits"]],
    ["Visit maya.example today. Bye.", ["Visit maya.example today.", "Bye."]],
    ["One line\nAnother line", ["One line", "Another line"]],
    ["今日は三つの間違いについて話します。最初の間違いは高くつきました。", ["今日は三つの間違いについて話します。", "最初の間違いは高くつきました。"]],
    ["", []],
    ["?!...", ["?!..."]],
  ])("splits %j", (text, expected) => {
    expect(split(text)).toEqual(expected);
  });

  it("gives offsets into the original, whatever is pasted", () => {
    for (const text of [...Object.values(HARD_TEXTS), "  Hi there.  \r\n\r\n  \u201CYes.\u201D  Ok\u2026 "]) {
      let last = 0;
      for (const sentence of sentences(text)) {
        expect(text.slice(sentence.start, sentence.end)).toBe(sentence.text);
        expect(sentence.start).toBeGreaterThanOrEqual(last);
        last = sentence.end;
      }
    }
  });
});

describe("words", () => {
  it("counts the way a person would", () => {
    expect(words("Here's a well-known fact: 3.5 of 1,000 don\u2019t.")).toEqual(["Here's", "a", "well-known", "fact", "3.5", "of", "1,000", "don\u2019t"]);
    expect(countWords("🔥🔥 — ... !!!")).toBe(0);
    expect(countWords("café naïve नमस्ते")).toBe(3);
  });

  it("isn't split by invisible characters", () => {
    expect(words("he\u200Bllo wor\uFEFFld")).toHaveLength(2);
  });

  it("knows where each one is", () => {
    const text = "\u201CIt\u2019s fine,\u201D he said.";
    for (const word of wordSpans(text)) expect(text.slice(word.start, word.end)).toBe(word.text);
    expect(wordSpans(text).map((word) => word.start)).toEqual([1, 6, 13, 16]);
  });

  it("counts characters and not surrogate halves", () => {
    expect(countChars("hi 🔥")).toBe(4);
  });
});

describe("normalize and fold", () => {
  it("straightens quotes and spaces and keeps line breaks", () => {
    expect(normalize("  \u201CHi\u201D\u00A0there\u2019s \r\n\r\n\r\n\r\n two\u200B  spaces ")).toBe('"Hi" there\'s\n\ntwo spaces');
  });

  it("folds two ways of writing a phrase into one", () => {
    expect(fold("Here\u2019s THE thing!")).toBe(fold("here's the thing"));
    expect(fold("Game-changer.")).toBe("game changer");
  });
});

describe("case and stops", () => {
  it("capitalizes past an opening quote and leaves names and slots alone", () => {
    expect(capitalize("\u201Cokay")).toBe("\u201COkay");
    expect(capitalize("iPhone tips")).toBe("iPhone tips");
    expect(capitalize("[tool name] is fine")).toBe("[tool name] is fine");
  });

  it("lower-cases a first word unless it is a name", () => {
    expect(decapitalize("The pan")).toBe("the pan");
    for (const text of ["I tried", "I'm here", "AI tools", "Monday is fine", "Instagram is loud", "\"Quoted\""]) expect(decapitalize(text)).toBe(text);
  });

  it("ends on exactly one stop", () => {
    expect(stop("Save this")).toBe("Save this.");
    expect(stop("Save this, ")).toBe("Save this.");
    for (const text of ["Really?", "Go!", "Here:", "He said \"no.\"", "Love it 😂"]) expect(stop(text)).toBe(text);
    expect(stop("  ")).toBe("");
    expect(unstop("Done...")).toBe("Done");
    expect(unstop("Fact or hype?")).toBe("Fact or hype?");
  });
});

describe("fact slots", () => {
  it("finds gaps and not Markdown links or empty brackets", () => {
    const text = "I tried [tool name] on [ ] and [a link](https://x.example) and [Day 2].";
    expect(findSlots(text).map((slot) => slot.label)).toEqual(["tool name", "Day 2"]);
    for (const slot of findSlots(text)) expect(text.slice(slot.start, slot.end)).toBe(slot.token);
  });

  it("fills what is known and leaves the rest showing", () => {
    expect(fillSlots("[Tool Name] took [how long] and [tool name] broke.", { "tool name": "Planly", "how long": "  " })).toBe("Planly took [how long] and Planly broke.");
  });
});

describe("numbers, time and ids", () => {
  it("does the small sums", () => {
    expect([sum([]), average([]), median([])]).toEqual([0, 0, 0]);
    expect([average([2, 4]), median([9, 1, 5]), median([1, 2, 3, 4])]).toEqual([3, 5, 2.5]);
    expect([clamp(140), clamp(-3), clamp(5, 10, 20)]).toEqual([100, 0, 10]);
  });

  it("writes numbers the same on every machine", () => {
    expect([thousands(1400), thousands(999), thousands(1234567.5)]).toEqual(["1,400", "999", "1,234,567.5"]);
    expect([plural(1, "word"), plural(0, "word"), plural(1200, "reply", "replies")]).toEqual(["1 word", "0 words", "1,200 replies"]);
    expect([percent(0.384), clock(74), clock(-2)]).toEqual(["38%", "1:14", "0:00"]);
  });

  it("times speech at 160 words a minute", () => {
    expect(speakingSeconds("word ".repeat(80))).toBe(30);
    expect(speakingSeconds("")).toBe(0);
  });

  it("gives the same id to the same text and a new one after an edit", () => {
    expect(draftId("bio", "one")).toBe(draftId("bio", "one"));
    expect(draftId("bio", "one")).not.toBe(draftId("bio", "one."));
    expect(hash("")).toMatch(/^[a-z0-9]+$/);
  });

  it("picks by position and wraps round", () => {
    expect([pick(["a", "b", "c"], 4), pick(["a", "b", "c"], -1)]).toEqual(["b", "c"]);
    expect(() => pick([], 0)).toThrow();
  });
});
