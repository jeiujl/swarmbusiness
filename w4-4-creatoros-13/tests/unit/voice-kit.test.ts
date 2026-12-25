import { describe, expect, it } from "vitest";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { contract, expand, inVoice, phraseFor, toneOf } from "@/lib/engine/voice-kit";
import { MAYA } from "@/lib/fixtures/maya";
import { TEST_VOICES } from "../fixtures/voices";

const maya = cloneVoice({ creator: MAYA.creator, transcripts: MAYA.transcripts });
const ines = cloneVoice(TEST_VOICES.INES.input);
const thin = cloneVoice(TEST_VOICES.THIN.input);

describe("contract", () => {
  it.each([
    ["I do not know, and you will not like it.", "I don't know, and you won't like it."],
    ["It is good that you are here. We cannot stay.", "It's good that you're here. We can't stay."],
    ["I have been there and they would go.", "I've been there and they'd go."],
    ["i am tired and i do not care", "i'm tired and i don't care"],
  ])("shortens %j", (long, short) => {
    expect(contract(long)).toBe(short);
  });

  it.each([
    "It costs what it is worth, because it is.",
    "Better on Wednesday than it is on Tuesday.",
    "I have mixed feelings.",
    "I know who you are and where it is now.",
    "DO NOT WALK OFF.",
    "Do NOT walk off.",
  ])("leaves %j alone, where the verb carries the weight", (text) => {
    expect(contract(text)).toBe(text);
  });

  it("uses the apostrophe the text already uses", () => {
    expect(contract("That\u2019s fine and it is good.")).toBe("That\u2019s fine and it\u2019s good.");
  });
});

describe("expand", () => {
  it.each([
    ["I can't and I won't.", "I cannot and I will not."],
    ["It's been a year and it's gone well.", "It has been a year and it has gone well."],
    ["Isn't it good? Why don't you try it?", "Is it not good? Why do you not try it?"],
    ["He'd been there. He'd go back.", "He had been there. He would go back."],
    ["Let's go, they're waiting.", "Let us go, they are waiting."],
    ["This one's for you. How's it going?", "This one is for you. How is it going?"],
  ])("spells out %j", (short, long) => {
    expect(expand(short)).toBe(long);
  });

  it("leaves possessives alone", () => {
    for (const text of ["Maya's laptop", "this one's colour", "the tool's fault"]) expect(expand(text)).toBe(text);
  });
});

describe("borrowing a voice", () => {
  it("shortens for a casual creator and spells out for a formal one", () => {
    expect(inVoice("It is not bad.", maya)).toBe("It isn't bad.");
    expect(inVoice("It isn't bad.", ines)).toBe("It is not bad.");
    expect(inVoice("I do not know.", undefined)).toBe("I don't know.");
  });

  it("hands over a phrase for a moment, or null and never somebody else's", () => {
    expect(phraseFor(maya, "opener")).toBe("Okay, so");
    expect(phraseFor(maya, "verdict", 3)).toBe("Fact or hype?");
    expect(phraseFor(ines, "opener")).toBeNull();
    expect(phraseFor(thin, "closer")).toBeNull();
    expect(phraseFor(undefined, "turn")).toBeNull();
  });

  it("sits in the middle when there is no profile", () => {
    expect(toneOf(undefined, "blunt")).toBe(50);
    expect(toneOf(ines, "casual")).toBeLessThan(35);
  });
});
