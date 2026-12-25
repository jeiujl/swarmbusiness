import { describe, expect, it } from "vitest";
import { readNumber } from "@/lib/engine/lexicons/numbers";
import { BEAT_LABELS, ON_SCREEN_MAX_WORDS, WORDS_PER_MINUTE } from "@/lib/engine/rubrics";
import { rankHooks } from "@/lib/engine/skills/hook-scorer";
import { findTells } from "@/lib/engine/skills/humanizer";
import { spokenText, writeReel } from "@/lib/engine/skills/reel-scriptwriter";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { countWords, findSlots, fold, speakingSeconds } from "@/lib/engine/text";
import type { ContentBrief, ReelScript, ReelSeconds, VoiceProfile } from "@/lib/engine/types";
import { MAYA } from "@/lib/fixtures/maya";
import { HARD_TEXTS, TEST_VOICES } from "../fixtures/voices";

interface Creator {
  voice: VoiceProfile;
  brief: ContentBrief;
  said: string;
}

const creator = (input: Parameters<typeof cloneVoice>[0], brief: ContentBrief): Creator => ({
  voice: cloneVoice(input),
  brief,
  said: input.transcripts.map((item) => item.text).join(" "),
});

const maya = creator({ creator: MAYA.creator, transcripts: MAYA.transcripts }, MAYA.brief);
const tomas = creator(TEST_VOICES.TOMAS.input, TEST_VOICES.TOMAS.brief);
const ines = creator(TEST_VOICES.INES.input, TEST_VOICES.INES.brief);
const bex = creator(TEST_VOICES.BEX.input, TEST_VOICES.BEX.brief);
const thin = creator(TEST_VOICES.THIN.input, TEST_VOICES.THIN.brief);
const EVERYONE: Record<string, Creator> = { maya, tomas, ines, bex, thin };
const LENGTHS: readonly ReelSeconds[] = [15, 30, 45, 60];
const TAKES = [0, 1, 2];
const CASES = Object.keys(EVERYONE).flatMap((name) => TAKES.map((variant) => [name, variant] as const));

/** The way the studio does it: the winning hook opens the reel. */
function reel(name: string, variant = 0, seconds: ReelSeconds = 45): ReelScript {
  const { voice, brief } = EVERYONE[name]!;
  const { hooks } = rankHooks({ voice, brief, variant });
  return writeReel({ voice, brief, seconds, variant, hook: hooks[0]!.text });
}
const everyLength = (name: string, variant: number) => LENGTHS.map((seconds) => reel(name, variant, seconds));

const maxWords = (seconds: number) => (seconds * WORDS_PER_MINUTE) / 60;
const beatFor = (script: ReelScript, role: string) => script.beats.find((beat) => beat.role === role);

/** Every number in a text, by value, so "eleven" and "11" are the same one. "One" is only a word. */
function numbersIn(text: string): number[] {
  const all = text.toLowerCase().replace(/[£$€]/g, " ").split(/\s+/).map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""));
  const found: number[] = [];
  for (let at = 0; at < all.length; at++) {
    const number = readNumber(all, at);
    if (!number) continue;
    if (number.value !== 1) found.push(number.value);
    at += number.length - 1;
  }
  return found;
}

describe("the clock", () => {
  it.each(CASES)("%s, take %i: beats touch, start at nought and match the words", (name, variant) => {
    for (const script of everyLength(name, variant)) {
      expect(script.beats[0]!.start).toBe(0);
      script.beats.forEach((beat, index) => {
        expect(beat.end).toBeGreaterThan(beat.start);
        if (index > 0) expect(beat.start).toBe(script.beats[index - 1]!.end);
        expect(Math.abs(beat.end - beat.start - speakingSeconds(beat.spoken))).toBeLessThanOrEqual(0.11);
      });
      expect(script.words).toBe(script.beats.reduce((sum, beat) => sum + countWords(beat.spoken), 0));
      expect(script.seconds).toBe(script.beats.at(-1)!.end);
      expect(script.seconds).toBeCloseTo((script.words / WORDS_PER_MINUTE) * 60, 0);
      expect(script.words).toBeLessThanOrEqual(maxWords(script.targetSeconds));
    }
  });

  it("gets longer by saying more, not by padding", () => {
    const [shortest, , longer] = everyLength("maya", 0);
    expect(longer!.beats.length).toBeGreaterThan(shortest!.beats.length);
    for (const script of [...everyLength("maya", 1), ...everyLength("tomas", 1)]) {
      const lines = script.beats.map((beat) => fold(beat.spoken));
      expect(new Set(lines).size).toBe(lines.length);
    }
  });

  it("stays short when the brief is short, and says what would fill it", () => {
    const script = reel("maya", 0, 60);
    expect(script.seconds).toBeLessThan(45);
    expect(script.notes.join(" ")).toMatch(/not 60, because that's all your brief has in it/);
    expect(reel("bex", 0, 45).notes.join(" ")).toMatch(/Add what happened and what you did to your brief/);
  });
});

describe("in their own voice", () => {
  it("opens, turns, judges and closes Maya's the way she does", () => {
    for (const variant of TAKES) {
      const script = reel("maya", variant);
      const spoken = spokenText(script);
      expect(spoken).toMatch(/^Okay, so /);
      expect(spoken).toContain("Here's the thing.");
      expect(beatFor(script, "verdict")!.spoken).toMatch(/^Fact or hype\? .*\bfact\b.*\bhype\b/i);
      expect(script.beats.at(-1)!.spoken).toMatch(/^Save this /);
      expect(script.usedPhrases).toEqual(expect.arrayContaining(["Okay, so", "Here's the thing", "Fact or hype?", "Save this"]));
    }
  });

  it("echoes the short word she'd echo", () => {
    expect(spokenText(reel("maya", 1))).toContain("one click gives you a month of posts. One click.");
  });

  it("gives Tomas his orders and his sign-off", () => {
    for (const variant of TAKES) {
      const spoken = spokenText(reel("tomas", variant));
      expect(spoken).toMatch(/^Listen\. /);
      expect(spoken).toContain("Here's what we're doing.");
      expect(spoken).toContain("That's dinner.");
      expect(spoken).toMatch(/Tell me what [^.]+\.$/);
    }
  });

  it("only says 'that's dinner' about dinner", () => {
    const { voice } = tomas;
    const script = writeReel({ voice, brief: { topic: "fixing a leaky tap", did: "I changed the washer", found: "it stopped dripping" }, seconds: 45 });
    expect(spokenText(script)).not.toMatch(/dinner/i);
  });

  it("lets Ines speak in whole, unhurried sentences", () => {
    for (const variant of TAKES) {
      const script = reel("ines", variant);
      const spoken = spokenText(script);
      expect(spoken).not.toMatch(/\p{L}'(?:s|re|ll|t|ve|d)\b/u);
      expect(spoken).toContain("What I would encourage you to do is to");
      expect(spoken).toMatch(/Be patient with yourself\.$/);
      const lengths = script.beats.map((beat) => countWords(beat.spoken));
      expect(Math.max(...lengths)).toBeGreaterThan(14);
    }
  });

  it("runs Bex's together the way she talks", () => {
    for (const variant of TAKES) {
      const spoken = spokenText(reel("bex", variant));
      expect(spoken).toMatch(/^So /);
      expect(spoken).toContain("So what I do is I ");
    }
  });

  it("never lends one creator's phrases to another", () => {
    const own: Record<string, RegExp> = {
      maya: /okay, so|here's the thing|fact or hype|save this before/i,
      tomas: /^listen\b|here's what we're doing|that's dinner/i,
      ines: /what i would encourage|be patient with yourself/i,
      bex: /so what i do is/i,
    };
    for (const [name, variant] of CASES) {
      const script = reel(name, variant);
      const everything = `${spokenText(script)}\n${script.caption}`;
      for (const [owner, phrases] of Object.entries(own)) if (owner !== name) expect(everything).not.toMatch(phrases);
    }
  });

  it("tells it three ways, not one way with a word swapped", () => {
    for (const name of ["maya", "tomas", "ines", "bex"]) {
      const lines = TAKES.map((variant) => reel(name, variant).beats.map((beat) => fold(beat.spoken)));
      const shared = (a: string[], b: string[]) => a.filter((line) => b.includes(line)).length / Math.min(a.length, b.length);
      expect(shared(lines[0]!, lines[1]!)).toBeLessThan(0.5);
      expect(shared(lines[1]!, lines[2]!)).toBeLessThan(0.5);
      expect(new Set(lines.map((all) => all[0])).size).toBe(3);
    }
  });
});

describe("what it says", () => {
  it.each(CASES)("%s, take %i: no tells, no broken joins, nothing made up", (name, variant) => {
    const { voice, brief, said } = EVERYONE[name]!;
    const known = new Set(numbersIn(`${said} ${Object.values(brief).join(" ")}`));
    for (const script of everyLength(name, variant)) {
      const everything = [spokenText(script), ...script.beats.map((beat) => beat.onScreen), script.caption].join("\n");
      expect(findTells(everything, voice)).toEqual([]);
      expect(everything).not.toMatch(/undefined|null|\?\?|\.\.|\?\.| ,| {2}|\bi\b(?! )/);
      for (const number of numbersIn(everything)) expect(known).toContain(number);
    }
  });

  it("leaves a slot for what the brief doesn't say, and asks for it", () => {
    const script = reel("bex");
    const gaps = findSlots(spokenText(script)).map((slot) => slot.token);
    expect(gaps).toContain("[what happened]");
    for (const gap of gaps) {
      expect(gap).toBe(gap.toLowerCase());
      expect(script.notes[0]).toContain(gap);
    }
    expect(findSlots(spokenText(reel("maya")))).toEqual([]);
  });

  it("owns up to what it decided and what it remembered", () => {
    const notes = reel("maya", 0).notes.join(" ");
    expect(notes).toContain('Calling "one click" hype is my reading');
    expect(notes).toMatch(/comes from an old transcript/);
  });

  it("answers an either-or question with the other word when it goes well", () => {
    const { voice } = maya;
    const good = writeReel({
      voice,
      brief: { topic: "the AI planner", claim: "it plans your week", did: "I gave it my real calendar", found: "it found a clash I'd missed" },
      seconds: 45,
    });
    expect(beatFor(good, "verdict")!.spoken).toMatch(/^Fact or hype\? .*\bfact\.$/);
    const bare = writeReel({ voice, brief: { topic: "the AI planner", claim: "it plans your week" }, seconds: 45 });
    expect(beatFor(bare, "verdict")!.spoken).toBe("Fact or hype? [your verdict]");
  });

  it("leaves the verdict open when the brief doesn't settle it, and doesn't get it backwards", () => {
    const { voice } = maya;
    const verdict = (brief: ContentBrief) => beatFor(writeReel({ voice, brief, seconds: 45 }), "verdict")!.spoken;
    expect(verdict({ topic: "cold showers", claim: "they boost your immune system", did: "had one every morning", found: "I was cold" })).toBe("Fact or hype? [your verdict]");
    expect(verdict({ topic: "selling my flat", claim: "you have to use an agent", did: "sold it myself", found: "saved £4,200" })).toMatch(/hype\.$/i);
  });

  it("keeps their audience and their years out of somebody else's subject", () => {
    const script = writeReel({ voice: ines.voice, brief: { topic: "getting out of debt" }, seconds: 45 });
    expect(`${spokenText(script)} ${script.caption} ${script.beats.map((beat) => beat.onScreen).join(" ")}`).not.toMatch(/sleeping badly|fourteen years/i);
    expect(script.hashtags.join(" ")).not.toMatch(/sleep|insomnia/);
  });

  it("uses the hook it's given, word for word", () => {
    const { voice, brief } = tomas;
    const own = "You don't need a rack, a tray or a prayer.";
    expect(writeReel({ voice, brief, seconds: 30, hook: own }).beats[0]!.spoken).toBe(`Listen. ${own}`);
    const long = `${own} ${"I have cooked this every single week since the oven broke. ".repeat(4)}`;
    const script = writeReel({ voice, brief, seconds: 30, hook: long });
    expect(countWords(script.beats[0]!.spoken)).toBeLessThan(30);
    expect(script.notes.join(" ")).toMatch(/hook was longer than anyone can say/);
  });

  it("doesn't say twice what the hook already gave away", () => {
    const { voice, brief } = maya;
    const script = writeReel({ voice, brief, seconds: 60, hook: "It wrote 30 posts, and 11 of them were the same tip." });
    const rest = script.beats.slice(1).map((beat) => beat.spoken).join(" ");
    expect(rest).not.toMatch(/11 of|eleven of|wrote 30/i);
  });
});

describe("the screen and the shot", () => {
  it.each(CASES)("%s, take %i: short, silent-proof, and never the same twice", (name, variant) => {
    for (const script of everyLength(name, variant)) {
      const screens = script.beats.map((beat) => fold(beat.onScreen));
      expect(new Set(screens).size).toBe(screens.length);
      script.beats.forEach((beat, index) => {
        expect(beat.label).toBe(BEAT_LABELS[beat.role]);
        expect(countWords(beat.onScreen)).toBeGreaterThan(0);
        expect(countWords(beat.onScreen)).toBeLessThanOrEqual(ON_SCREEN_MAX_WORDS);
        // A slot on its own is the headline: only the creator knows what goes there.
        if (!/^\[.+\]$/.test(beat.onScreen)) expect(fold(beat.spoken).startsWith(fold(beat.onScreen))).toBe(false);
        expect(beat.shot).not.toMatch(/drone|crew|studio light|dolly|\{it\}/i);
        if (index > 0) expect(beat.shot).not.toBe(script.beats[index - 1]!.shot);
      });
    }
  });

  it("films a recipe in a kitchen and an app on a screen", () => {
    const shots = (script: ReelScript) => script.beats.map((beat) => beat.shot).join(" ");
    expect(shots(reel("tomas"))).toMatch(/counter|worktop|plate/);
    expect(shots(reel("maya"))).toMatch(/laptop|screen/i);
  });
});

describe("the caption", () => {
  it.each(CASES)("%s, take %i: a line, some substance, one ask", (name, variant) => {
    const { caption, hashtags, beats } = reel(name, variant);
    const [first, middle, ask, ...extra] = caption.split("\n\n");
    expect(extra).toEqual([]);
    expect(countWords(first!)).toBeGreaterThan(1);
    expect(middle!.split("\n").length).toBeLessThanOrEqual(3);
    expect(countWords(ask!)).toBeGreaterThan(2);
    expect(beats.at(-1)!.role).toBe("cta");
    expect(caption).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(hashtags.length).toBeLessThanOrEqual(5);
    for (const tag of hashtags) expect(tag).toMatch(/^#[\p{Ll}\p{N}]+$/u);
    expect(new Set(hashtags).size).toBe(hashtags.length);
  });

  it("takes its hashtags from the subject", () => {
    expect(reel("tomas").hashtags).toEqual(expect.arrayContaining(["#roastchicken", "#airfryer"]));
    expect(reel("maya").hashtags.join(" ")).toMatch(/ai/);
  });
});

describe("anything at all", () => {
  const SHAPES: readonly ContentBrief[] = [
    { topic: "sourdough" },
    { topic: "Stop buying meal kits." },
    { topic: "growing potatoes in a bag", did: "planted them in april", found: "got four kilos" },
    { topic: "whether melatonin helps", found: "no difference" },
    { topic: "I quit sugar for 30 days", found: "slept better" },
    { topic: "the £20 armchair", claim: "it only needs a new cover", did: "took the cover off", found: "the frame was split", takeaway: "you should always check the frame" },
    { topic: "5 mistakes first-time buyers make", stakes: "losing your deposit" },
    { topic: "Is oat milk bad for you?", claim: "everyone says it spikes your sugar", takeaway: "read the label" },
    { topic: "my morning routine", did: "getting up at 6", stakes: "time and money" },
    { topic: "HOW TO LOSE WEIGHT FAST", takeaway: "don't" },
  ];

  it.each(SHAPES.map((brief) => [brief.topic, brief] as const))("makes a script out of: %s", (_, brief) => {
    const known = numbersIn(Object.values(brief).join(" "));
    for (const { voice, said } of Object.values(EVERYONE)) {
      const heard = new Set([...known, ...numbersIn(said)]);
      for (const variant of TAKES) {
        const script = writeReel({ voice, brief, seconds: 45, variant });
        const everything = `${spokenText(script)}\n${script.caption}`;
        expect(script.beats.length).toBeGreaterThanOrEqual(3);
        expect(everything).not.toMatch(/undefined|null|\?\?|\.\.|\?\.| {2}/);
        expect(everything).not.toMatch(/(?:^|[.?!] )\p{Ll}/u);
        expect(findTells(everything, voice)).toEqual([]);
        for (const number of numbersIn(everything)) expect(heard).toContain(number);
      }
    }
  });

  it.each(Object.entries(HARD_TEXTS))("takes %s as any part of the brief, or as the hook", (_, text) => {
    for (const { voice } of Object.values(EVERYONE)) {
      const runs = [
        writeReel({ voice, brief: { topic: text }, hook: text, seconds: 30 }),
        writeReel({ voice, brief: { topic: "bread", claim: text, did: text, found: text, stakes: text, takeaway: text }, seconds: 45, variant: 1 }),
      ];
      for (const script of runs) {
        expect(script.beats.length).toBeGreaterThanOrEqual(2);
        expect(script.words).toBeLessThan(200);
        expect(script.title).not.toMatch(/[<>]/);
        expect(script.title.length).toBeGreaterThan(0);
        expect(spokenText(script)).not.toMatch(/undefined|<script|\{/);
      }
    }
  });

  it("writes the same script every time", () => {
    expect(reel("maya", 2)).toEqual(reel("maya", 2));
    for (const odd of [-1, Number.NaN, 1e12, 2.5]) expect(reel("maya", odd).beats.length).toBeGreaterThan(3);
  });
});
