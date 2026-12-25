import { describe, expect, it } from "vitest";
import { speller } from "./spelling";
import { readText } from "./text";

const plain = (text: string) => readText(text).plain;

describe("readText", () => {
  it.each([
    ["A/C is OUT!! 84 upstairs", "ac is out . 84 upstairs"],
    ["6,200 sq. ft. CPA office", "6200 sq ft cpa office"],
    ["about 5k sq ft, 3x a week", "about 5000 sq ft 3 x a week"],
    ["they said $4.5k", "they said $4500"],
    ["Option ends Friday 5pm.", "option ends friday 5 pm ."],
    ["hit a deer on 71 last nite, how soon can u look", "hit a deer on 71 last night how soon can you look"],
    ["it's 61 in here w a 4 month old", "its 61 in here with a 4 month old"],
    ["¿Hablan español?", "hablan espanol ?"],
    ["f-150 or CR-V", "f 150 or cr v"],
    ["Carol Dettweiler, D-E-T-T-W-E-I-L-E-R.", "carol dettweiler dettweiler ."],
    ["open 7 a.m. til 3 P.M.", "open 7 am til 3 pm"],
    ["leak on the 2nd floor", "leak on the 2nd floor"],
    ["🙏🙏 help?!", "help ?"],
    ["", ""],
  ])("reads %j", (typed, expected) => expect(plain(typed)).toBe(expected));

  it("knows where each word came from", () => {
    const typed = "Roof is LEAKING, b/c of the 9,000 lb tree";
    const text = readText(typed);
    const at = (word: string) => {
      const from = text.plain.indexOf(word);
      const { start, end } = text.spanOf(from, from + word.length);
      return typed.slice(start, end);
    };
    expect(at("leaking")).toBe("LEAKING");
    expect(at("because")).toBe("b/c");
    expect(at("9000")).toBe("9,000");
    expect(at("leaking because of")).toBe("LEAKING, b/c of");
  });
});

describe("speller", () => {
  const respell = speller(["leaking", "insurance", "appointment", "furnace", "freezing", "laser"]);
  it.each([
    ["leeking", "leaking"],
    ["laeking", "leaking"],
    ["insurence", "insurance"],
    ["apointmint", "appointment"],
    ["furnance", "furnace"],
    ["freeezing", "freezing"],
    ["helppp", "help"],
  ])("fixes %s", (typed, meant) => expect(respell(typed)).toBe(meant));

  it.each(["leaving", "later", "house", "roof", "proof", "furniture"])("leaves %s alone", (word) =>
    expect(respell(word)).toBe(word),
  );
});
