import { describe, expect, it } from "vitest";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { sentences } from "@/lib/engine/text";
import type { PhraseRole, ToneAxisId, Transcript, VoiceInput, VoiceProfile } from "@/lib/engine/types";
import { MAYA as MAYA_SEED } from "@/lib/fixtures/maya";
import { HARD_TEXTS, TEST_VOICES } from "../fixtures/voices";

const MAYA: VoiceInput = { creator: MAYA_SEED.creator, transcripts: MAYA_SEED.transcripts };
const INPUTS = { MAYA, TOMAS: TEST_VOICES.TOMAS.input, INES: TEST_VOICES.INES.input, BEX: TEST_VOICES.BEX.input, THIN: TEST_VOICES.THIN.input };

const maya = cloneVoice(MAYA);
const tomas = cloneVoice(INPUTS.TOMAS);
const ines = cloneVoice(INPUTS.INES);
const bex = cloneVoice(INPUTS.BEX);
const thin = cloneVoice(INPUTS.THIN);
const EVERYONE: readonly (readonly [string, VoiceInput, VoiceProfile])[] = [
  ["Maya", MAYA, maya],
  ["Tomas", INPUTS.TOMAS, tomas],
  ["Ines", INPUTS.INES, ines],
  ["Bex", INPUTS.BEX, bex],
  ["Thin", INPUTS.THIN, thin],
];

const said = (id: string, text: string, title = ""): Transcript => ({ id, title, text });
const clone = (...texts: string[]) => cloneVoice({ creator: { name: "Sam", handle: "sam.demo" }, transcripts: texts.map((text, index) => said(`t${index + 1}`, text)) });
const tone = (profile: VoiceProfile, axis: ToneAxisId) => profile.tone.find((item) => item.id === axis)!;
const roleOf = (profile: VoiceProfile, text: string): PhraseRole | undefined => profile.phrases.find((phrase) => phrase.text === text)?.role;

describe("set phrases", () => {
  it("finds how Maya opens, turns, lands it and signs off", () => {
    expect(roleOf(maya, "Okay, so")).toBe("opener");
    expect(roleOf(maya, "Here's the thing")).toBe("turn");
    expect(roleOf(maya, "Fact or hype?")).toBe("verdict");
    expect(roleOf(maya, "Save this")).toBe("closer");
  });

  it("finds Tomas's, which are nothing like hers", () => {
    expect(roleOf(tomas, "Listen")).toBe("opener");
    expect(roleOf(tomas, "Here's what we're doing")).toBe("turn");
    expect(["verdict", "closer"]).toContain(roleOf(tomas, "That's dinner"));
    expect(roleOf(tomas, "Tell me what")).toBe("closer");
  });

  it("keeps the longest useful form of a formal speaker's phrase", () => {
    expect(ines.phrases.map((phrase) => phrase.text)).toEqual(
      expect.arrayContaining(["What I would encourage you to do is", "Be patient with yourself"]),
    );
    expect(ines.phrases.some((phrase) => /'|okay|listen/i.test(phrase.text))).toBe(false);
  });

  it("hears phrases in captions with no punctuation", () => {
    expect(bex.phrases.map((phrase) => phrase.text)).toContain("So what I do is");
  });

  it("counts transcripts and never lists a fragment of a phrase it already has", () => {
    for (const [, input, profile] of EVERYONE) {
      const texts = profile.phrases.map((phrase) => ` ${phrase.text.toLowerCase().replace(/[?.,]/g, "")} `);
      texts.forEach((text, index) => expect(texts.some((other, at) => at !== index && other.includes(text))).toBe(false));
      for (const phrase of profile.phrases) {
        expect(phrase.transcripts).toBeGreaterThan(1);
        expect(phrase.transcripts).toBeLessThanOrEqual(input.transcripts.length);
        expect(phrase.count).toBeGreaterThanOrEqual(phrase.transcripts);
        expect(phrase.text).not.toMatch(/\.$/);
        expect(phrase.text).toMatch(/^[^a-z]/);
        expect(input.transcripts.some((item) => item.text.includes(phrase.example))).toBe(true);
      }
    }
  });

  it("ignores runs of words anybody would say", () => {
    const profile = clone(
      "I went to the shop in the morning. It was in the middle of town and you have a look at it.",
      "She lives in the city. You have a dog in the garden and I think it is in the way.",
      "They sat in the car. You have a point, and we met in the park at the end of it.",
    );
    expect(profile.phrases.map((phrase) => phrase.text.toLowerCase())).not.toEqual(expect.arrayContaining([expect.stringMatching(/^(?:in the|you have a|it was)/)]));
  });

  it("lets the creator strike a phrase off", () => {
    const profile = cloneVoice({ ...MAYA, overrides: { phrasesRemoved: ["here's the thing"] } });
    expect(profile.phrases.map((phrase) => phrase.text)).not.toContain("Here's the thing");
    expect(roleOf(profile, "Okay, so")).toBe("opener");
  });

  it("never gives one of Maya's phrases to somebody else", () => {
    for (const profile of [tomas, ines, bex, thin]) {
      const all = JSON.stringify(profile.phrases);
      for (const hers of ["Okay, so", "Here's the thing", "Fact or hype"]) expect(all).not.toContain(hers);
    }
  });
});

describe("tone", () => {
  it("tells four people apart", () => {
    expect(tone(ines, "casual").measured).toBeLessThan(35);
    expect(tone(ines, "punchy").measured).toBeLessThan(35);
    expect(tone(ines, "playful").measured).toBeLessThan(20);
    expect(tone(tomas, "blunt").measured).toBeGreaterThan(65);
    expect(tone(tomas, "punchy").measured).toBeGreaterThan(65);
    expect(tone(maya, "casual").measured).toBeGreaterThan(65);
    expect(tone(maya, "skeptical").measured).toBeGreaterThan(65);
    expect(tone(maya, "playful").measured).toBeGreaterThan(60);
    expect(tone(maya, "skeptical").measured).toBeGreaterThan(tone(tomas, "skeptical").measured + 30);
    expect(tone(tomas, "blunt").measured).toBeGreaterThan(tone(ines, "blunt").measured + 30);
  });

  it("always has all five axes, in order, with the counts behind them", () => {
    for (const [, , profile] of EVERYONE) {
      expect(profile.tone.map((axis) => axis.id)).toEqual(["casual", "playful", "blunt", "skeptical", "punchy"]);
      for (const axis of profile.tone) {
        expect(axis.evidence).toMatch(/\d/);
        expect(axis.measured).toBeGreaterThanOrEqual(0);
        expect(axis.measured).toBeLessThanOrEqual(100);
        expect(Number.isInteger(axis.measured)).toBe(true);
      }
    }
  });

  it("puts the creator's setting in value and leaves the measurement alone", () => {
    const profile = cloneVoice({ ...MAYA, overrides: { tone: { blunt: 12, punchy: 400 } } });
    expect(tone(profile, "blunt")).toMatchObject({ value: 12, overridden: true, measured: tone(maya, "blunt").measured });
    expect(tone(profile, "punchy")).toMatchObject({ value: 100, overridden: true });
    expect(tone(profile, "casual")).toMatchObject({ overridden: false, value: tone(maya, "casual").measured });
  });

  it("stays near the middle when there is too little to count", () => {
    for (const axis of thin.tone) expect(Math.abs(axis.measured - 50)).toBeLessThanOrEqual(10);
  });
});

describe("rhythm and point of view", () => {
  it("measures short talkers and long talkers", () => {
    expect(maya.rhythm.avgWords).toBeLessThan(9);
    expect(ines.rhythm.avgWords).toBeGreaterThan(14);
    expect(tomas.rhythm.shortShare).toBeGreaterThan(0.4);
    expect(ines.rhythm.longShare).toBeGreaterThan(0.3);
    expect(maya.rhythm.questionShare).toBeGreaterThan(0);
  });

  it("lists the first transcript's sentence lengths in the order spoken", () => {
    expect(maya.rhythm.lengths.slice(0, 4)).toEqual([12, 2, 5, 7]);
    expect(maya.rhythm.lengths.length).toBeLessThan(maya.sources.sentences);
  });

  it("still finds lines in captions with no full stops, and says they are a guess", () => {
    expect(bex.sources.sentences).toBeGreaterThan(15);
    expect(bex.rhythm.avgWords).toBeGreaterThan(4);
    expect(bex.rhythm.avgWords).toBeLessThan(16);
    expect(bex.rhythm.pattern).toMatch(/guess/i);
  });

  it("knows who the sentences are about", () => {
    expect(ines.pov.person).toBe("second");
    expect(bex.pov.person).toBe("first");
    expect(maya.pov.person).toBe("mixed");
    for (const { pov } of [maya, tomas, ines, bex]) expect(pov.firstShare + pov.secondShare).toBeCloseTo(1);
    expect(clone("Rain fell on the harbour. The boats stayed in.").pov.person).toBe("third");
  });
});

describe("words, habits and humor", () => {
  it("splits what they talk about from how they say it, without junk", () => {
    const topics = (profile: VoiceProfile) => profile.vocabulary.filter((term) => term.kind === "topic").map((term) => term.word);
    expect(topics(ines)).toContain("sleep");
    expect(topics(tomas)).toContain("dinner");
    expect(topics(maya)).toContain("prompt");
    expect(maya.vocabulary.find((term) => term.word === "hype")?.kind).toBe("flavor");
    for (const [, , profile] of EVERYONE) {
      const words = profile.vocabulary.map((term) => term.word.toLowerCase());
      expect(words).not.toEqual(expect.arrayContaining([expect.stringMatching(/^(?:the|and|you|your|this|that|with|have|thing|things|really)$/)]));
      expect(new Set(words).size).toBe(words.length);
    }
  });

  it("spots the moves people repeat", () => {
    const habits = (profile: VoiceProfile) => profile.habits.map((habit) => habit.id);
    expect(habits(maya)).toEqual(expect.arrayContaining(["echo", "either-or", "comparison", "command"]));
    expect(habits(tomas)).toEqual(expect.arrayContaining(["command", "confession"]));
    expect(habits(ines)).not.toContain("comparison");
  });

  it("hears an order that follows a condition, with or without the comma", () => {
    const orders = (text: string) => clone(text).tone.find((axis) => axis.id === "blunt")!.evidence;
    expect(orders("If you cringe, cut it. The rest can stay as it was.")).toMatch(/^1 plain order in 2 sentences/);
    expect(orders("If it rains I stay in. When I can do it I will.")).toMatch(/^0 plain orders/);
    expect(bex.habits.find((habit) => habit.id === "command")?.transcripts).toBe(2);
  });

  it("quotes jokes and never describes one that isn't there", () => {
    expect(ines.humor).toMatchObject({ present: false, examples: [] });
    for (const [, input, profile] of EVERYONE) {
      expect(profile.humor.present).toBe(profile.humor.examples.length > 0);
      for (const joke of profile.humor.examples) expect(input.transcripts.some((item) => item.text.includes(joke))).toBe(true);
    }
    expect(maya.humor.examples.join(" ")).toContain("blazer");
    expect(tomas.humor.examples.join(" ")).toContain("bin soup");
    expect(bex.humor.present).toBe(true);
  });

  it("doesn't call plain description a joke", () => {
    const profile = clone(
      "This one looks like a small plate. My therapist calls it catastrophising. The clients are committed and the students were nervous.",
      "I would like a bigger table. It sounds like a train. Sing it lying down and feel your stomach move.",
    );
    expect(profile.humor.examples).toEqual([]);
  });
});

describe("avoid list", () => {
  const terms = (profile: VoiceProfile, source?: string) => profile.avoid.filter((item) => !source || item.source === source).map((item) => item.term);

  it("lists the words Maya quotes to laugh at, and names the transcript", () => {
    expect(terms(maya, "mocked").sort()).toEqual(["elevate", "game-changer"]);
    for (const item of maya.avoid.filter(({ source }) => source === "mocked")) expect(item.reason).toContain("I let AI write my captions");
  });

  it("doesn't mistake a claim she is testing for a word she mocks", () => {
    expect(terms(maya).join(" ")).not.toMatch(/runs your meetings|one prompt/);
  });

  it("adds at most eight machine words they never say", () => {
    for (const [, , profile] of EVERYONE) {
      expect(terms(profile, "never-used").length).toBeLessThanOrEqual(8);
      expect(new Set(terms(profile)).size).toBe(profile.avoid.length);
    }
    expect(terms(tomas, "never-used")).toContain("delve");
    const leverages = clone("I leverage my freezer. You should leverage yours. Leverage the ice cubes too.");
    expect(terms(leverages)).not.toContain("leverage");
  });

  it("follows the creator's additions and removals", () => {
    const profile = cloneVoice({ ...MAYA, overrides: { avoidAdded: ["hustle", " "], avoidRemoved: ["Delve", "elevate"] } });
    expect(profile.avoid.find((item) => item.term === "hustle")).toMatchObject({ source: "creator", reason: expect.stringContaining("Maya") });
    expect(terms(profile)).not.toContain("delve");
    expect(terms(profile)).not.toContain("elevate");
    expect(terms(profile)).toContain("game-changer");
  });
});

describe("niche and audience", () => {
  it("gives each creator the label a person would use", () => {
    expect(maya.niche.label).toBe("AI tools");
    expect(tomas.niche.label).toBe("family cooking");
    expect(ines.niche.label).toBe("sleep");
    expect(bex.niche.label).toBe("balcony gardening");
  });

  it("turns 'if you…' into people", () => {
    expect(maya.niche.audience).toBe("people who run a small business");
    expect(maya.niche.audienceEvidence).toBe("if you run a small business");
    expect(tomas.niche.audience).toBe("people feeding a family");
    expect(ines.niche.audience).toBe("people who have been sleeping badly");
    expect(bex.niche.audience).toBe("beginners");
  });

  it.each([
    ["If you run a small shop, find one supplier who answers the phone.", "people who run a small shop"],
    ["Quick one for anyone learning English. Say it out loud.", "people learning English"],
    ["If you're new to the game, talk to the old man first.", "people who are new to the game"],
    ["If you're a new teacher, stop marking everything.", "new teachers"],
    ["If you have sensitive skin, skip the foaming one.", "people who have sensitive skin"],
    ["If you're watching this on a train, hello.", null],
    ["If you want a biscuit, take one.", null],
  ])("reads %j", (text, audience) => {
    expect(clone(text).niche.audience).toBe(audience);
  });

  it.each([
    ["coffee", "Your espresso is sour because the grind is too coarse. Go two clicks finer. I weigh the beans, eighteen grams in, thirty six out, in about twenty eight seconds. And clean the machine. Yesterday's milk is not a flavour note."],
    ["knitting and crochet", "I dropped a stitch in row nine and I didn't notice until row forty. We don't frog on this channel. Use a bigger needle to cast on and your edge will stop pulling. This yarn was three pounds a ball and it's softer than my cat."],
    ["running", "I ran my first marathon at 51 and I walked four miles of it. Nobody checks. Your easy runs should be slow enough to complain on. Buy the right shoes, forget the watch, and do your long run on a Sunday. The 5k will look after itself."],
    ["spreadsheets", "Stop scrolling sideways. Freeze the top row. I run a whole hospital rota in one spreadsheet and it's because of three formulas. Lookup, sum if, and a pivot table. Name your columns like a human being. Merged cells are how spreadsheets die."],
    ["curly hair", "Curly hair doesn't want to be brushed dry. Ever. Detangle it in the shower with conditioner, scrunch out the water, and then leave it alone. I plop mine in a t-shirt. If your curls are flat, it's probably build-up, so clarify once a month."],
    ["cars", "That noise is your brake pads. It's a forty quid part and an hour on the drive. Jack it up on the sill, not the floor pan. I've been a mechanic for sixteen years and people drive in with bald tyres and ask about the radio. Check your oil."],
  ])("knows %s from one transcript", (label, text) => {
    expect(clone(text).niche.label).toBe(label);
  });

  it("would rather say nothing than guess", () => {
    expect(thin.niche).toEqual({ label: "", keywords: [], audience: null, audienceEvidence: null });
    const day = "So today was a lot. I got up late, I missed the bus, and then I had a really good sandwich. That's the update. I don't have a point. I just think we should all say when we have a good sandwich. Tell me about your day, I'll read all of them.";
    expect(clone(day).niche.label).toBe("");
  });

  it("falls back on the subject they keep coming back to", () => {
    const profile = clone(
      "I clean old accordions for a living. An accordion has more leather in it than you think. The accordion on my bench came from a barn, and there was a mouse in the bellows.",
      "People bring me an accordion and say it was their dad's. So I open the accordion slowly. The reeds were brown. The accordion plays now, and I cried a bit.",
      "Never store an accordion upright. The accordion sags. Lay it flat, keep it dry, and play the accordion once a month even if you only know one tune.",
    );
    expect(profile.niche.label).toBe("accordion");
  });

  it("lets the creator set both", () => {
    const { niche } = cloneVoice({ ...MAYA, overrides: { niche: "honest AI reviews", audience: "shop owners" } });
    expect(niche).toMatchObject({ label: "honest AI reviews", audience: "shop owners", audienceEvidence: null });
    expect(niche.keywords[0]).toBe("honest AI reviews");
  });
});

describe("facts", () => {
  const facts = (profile: VoiceProfile) => profile.facts.map((fact) => fact.text);

  it("rewrites what they said about themselves so it can be reused", () => {
    expect(facts(maya)).toContain("41 AI tools tested this year");
    expect(facts(ines)).toEqual(["14 years of practice"]);
    expect(facts(tomas)).toEqual(expect.arrayContaining(["3 kids", "No stock cube bought since March"]));
    expect(facts(thin)).toEqual([]);
  });

  it("leaves other people's boasts alone", () => {
    expect(facts(maya).join(" ")).not.toMatch(/whole website|in an hour/);
  });

  it.each([
    ["So I paid off £18,000 of debt in three years on a teacher's salary.", "£18,000 of debt paid off in 3 years"],
    ["I've coached over 300 beginners and most fix it on the first set.", "Over 300 beginners coached"],
    ["Last month we shipped 1,400 candles.", "1,400 candles shipped last month"],
    ["We started this in my mum's garage in 2019 with one pan.", "Started in my mum's garage in 2019"],
    ["I've taught over 900 students online and I remember most of them.", "Over 900 students taught online"],
    ["I photographed weddings for twelve years before I understood light.", "12 years photographing weddings"],
    ["I'm a licensed esthetician and I need you to stop.", "Licensed esthetician"],
    ["I've been a mechanic for sixteen years and I still like it.", "16 years as a mechanic"],
    ["I learned English at 24 from a bus driver.", "Learned English at 24"],
    ["I did three years of receipts in one afternoon.", "3 years of receipts done in one afternoon"],
  ])("reads %j", (text, fact) => {
    expect(facts(clone(text))).toEqual([fact]);
  });

  it.each([
    "I want to sell 40 houses this year.",
    "If I baked 200 cakes I would cry.",
    "He says he sold 40 houses last year.",
    "Have I sold 40 houses this year?",
    "She told me, \"I've coached 300 beginners.\"",
    "My neighbour has been a nurse for ten years.",
    "I gave it five of my calls.",
    "This phone costs nine hundred pounds.",
  ])("doesn't take %j for a fact", (text) => {
    expect(facts(clone(text))).toEqual([]);
  });

  it("proves every fact with a sentence from the transcript it names", () => {
    for (const [, input, profile] of EVERYONE) {
      for (const fact of profile.facts) {
        expect(input.transcripts.find((item) => item.id === fact.transcriptId)?.text).toContain(fact.quote);
        if (fact.number) expect(fact.text).toContain(fact.number);
      }
    }
  });
});

describe("pencil marks", () => {
  const textOf = (input: VoiceInput, id: string) => input.transcripts.find((item) => item.id === id)!.text;

  it("land on whole words, in order, and never overlap", () => {
    for (const [name, input, profile] of EVERYONE) {
      const last = new Map<string, number>();
      for (const mark of profile.marks) {
        const text = textOf(input, mark.transcriptId);
        const marked = text.slice(mark.start, mark.end);
        expect(marked, name).toMatch(/^\S[\s\S]*\S$/);
        expect(/[\p{L}\p{N}]/u.test(text[mark.start - 1] ?? " ") && /[\p{L}\p{N}]/u.test(marked[0]!)).toBe(false);
        expect(/[\p{L}\p{N}]/u.test(text[mark.end] ?? " ") && /[\p{L}\p{N}]/u.test(marked.at(-1)!)).toBe(false);
        expect(mark.start).toBeGreaterThanOrEqual(last.get(mark.transcriptId) ?? 0);
        last.set(mark.transcriptId, mark.end);
        expect(mark.note).not.toBe("");
      }
    }
  });

  it("mark the words the profile is talking about", () => {
    const marked = maya.marks.map((mark) => `${mark.kind}: ${textOf(MAYA, mark.transcriptId).slice(mark.start, mark.end)}`);
    expect(marked).toEqual(
      expect.arrayContaining(["opener: Okay, so", "turn: Here's the thing", "verdict: Fact or hype?", "verdict: fact or hype?", "mocked: elevate", "mocked: game-changer", "audience: if you run a small business"]),
    );
    expect(marked.filter((item) => item === "opener: Okay, so")).toHaveLength(3);
  });

  it("point into the pasted text, whatever was in it", () => {
    const messy = (extra: string) => `\u201CRight, listen\u201D, she said.\u00A0\u00A0It\u2019s a lamp.\r\n\r\nI\u2019ve  sold 40\u200B chairs this year\u2026 ${extra}\n\tThat\u2019s  the   trick.`;
    const input: VoiceInput = { creator: { name: "Jo", handle: "jo.demo" }, transcripts: [said("a", messy("Good.")), said("b", messy("Fine. Really."))] };
    const profile = cloneVoice(input);
    const marked = profile.marks.map((mark) => textOf(input, mark.transcriptId).slice(mark.start, mark.end));
    expect(profile.phrases.map((phrase) => phrase.text)).toContain("That\u2019s the trick");
    expect(profile.facts.map((fact) => fact.text)).toEqual(["40 chairs sold this year"]);
    expect(marked).toContain("I\u2019ve  sold 40\u200B chairs this year");
    expect(marked.filter((words) => words === "That\u2019s  the   trick")).toHaveLength(2);
  });

  it("skip timestamps, sound tags and speaker labels", () => {
    const profile = clone(
      "[00:00] Good morning from the studio. [Music] Today is pouring day. [00:21] Last month we shipped 1,400 candles.",
      "[00:00] Good morning from the studio. [Laughter] Forty jars arrived in pieces. [00:12] I counted them.",
    );
    expect(roleOf(profile, "Good morning from the studio")).toBe("opener");
    expect(JSON.stringify(profile.vocabulary)).not.toMatch(/music|laughter/i);
  });
});

describe("confidence", () => {
  it("is high with three clear transcripts and says what is still shaky", () => {
    expect(maya.confidence.level).toBe("high");
    expect(maya.confidence.reason).toContain("Save this");
  });

  it.each([
    ["one short transcript", thin, "low", /add two more transcripts/],
    ["captions with no full stops", bex, "medium", /guess/],
    ["nothing at all", clone(), "low", /paste three transcripts/],
    ["two transcripts", cloneVoice({ ...MAYA, transcripts: MAYA.transcripts.slice(0, 2) }), "low", /add one more/],
  ])("drops for %s and says what to add", (_, profile, level, reason) => {
    expect(profile.confidence.level).toBe(level);
    expect(profile.confidence.reason).toMatch(reason);
  });

  it("gives its reason in one sentence", () => {
    for (const [, , { confidence }] of EVERYONE) expect(sentences(confidence.reason)).toHaveLength(1);
  });

  it("drops when no wording repeats", () => {
    const texts = [
      "The kiln was cold when I got in, so I made tea and stacked the shelves. Glaze is a gamble. This bowl was meant to be blue, and it came out the colour of a pond. A man bought it anyway.",
      "Somebody asked how long a mug takes. Two weeks, if the weather behaves. You throw it, you wait, you turn it, you wait again. Most of pottery is waiting with wet hands.",
      "My first forty pots are in the garden holding slugs. Keep yours. When a student cries over a cracked handle I show them the slugs. Clay forgives people faster than people do.",
    ];
    const profile = clone(...texts);
    expect(profile.phrases).toEqual([]);
    expect(profile.confidence).toMatchObject({ level: "medium", reason: expect.stringContaining("No wording repeats") });
  });

  it("doesn't pretend to read a language it has no word lists for", () => {
    for (const text of [HARD_TEXTS.spanish!, HARD_TEXTS.arabic!, HARD_TEXTS.japanese!]) {
      const profile = clone(text, text, text);
      expect(profile.confidence.level).toBe("low");
      expect(profile.confidence.reason).toMatch(/English/);
      expect(profile.humor.present).toBe(false);
      expect(profile.facts).toEqual([]);
      expect(profile.niche.label).toBe("");
      for (const axis of profile.tone) expect(axis.measured).toBe(50);
    }
  });
});

describe("anything people paste", () => {
  it.each(Object.entries(HARD_TEXTS))("survives %s", (_, text) => {
    const started = performance.now();
    const profile = cloneVoice({ creator: { name: "", handle: "" }, transcripts: [said("x", text)] });
    expect(performance.now() - started).toBeLessThan(400);
    expect(profile.tone).toHaveLength(5);
    expect(profile.confidence.reason).toMatch(/\.$/);
    for (const mark of profile.marks) expect(text.slice(mark.start, mark.end).trim()).not.toBe("");
  });

  it("gives the same answer every time", () => {
    expect(cloneVoice(MAYA)).toEqual(maya);
    expect(cloneVoice(INPUTS.BEX)).toEqual(bex);
  });
});
