import { describe, expect, it } from "vitest";
import {
  anyOne,
  asClaim,
  asFinding,
  asFirstPerson,
  asInstruction,
  asOrder,
  asQuestion,
  asStakes,
  asStory,
  asTopic,
  asYouDo,
  assumedIn,
  coreOf,
  deny,
  figuresIn,
  fromFigure,
  fullSentence,
  makesClaims,
  nameIt,
  nameOf,
  neededIn,
  promiseIn,
  purposeOf,
  readBrief,
  readPhrase,
  spellNumber,
  subjectIn,
  thisOne,
  trimTail,
  type PhraseShape,
} from "@/lib/engine/brief";
import { readMaterial } from "@/lib/engine/brief/material";
import { readSpeaker } from "@/lib/engine/brief/speaker";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { MAYA } from "@/lib/fixtures/maya";
import { HARD_TEXTS, TEST_VOICES } from "../fixtures/voices";

const claim = (text: string) => readPhrase(text, { expect: "statement" });
const past = (text: string) => readPhrase(text, { expect: "past" });

describe("what kind of phrase it is", () => {
  const SHAPES: Record<Exclude<PhraseShape, "empty">, readonly string[]> = {
    thing: [
      "the AI planner that fills your whole content calendar",
      "a whole roast chicken in the air fryer",
      "meal prep for busy moms",
      "5 mistakes first-time buyers make",
      "things I wish I knew before 30",
      "the app I use every day",
      "a website built with one prompt",
      "roasted chicken thighs with lemon",
      "running shoes for flat feet",
      "reading glasses",
      "passive income",
      "SEO",
    ],
    doing: [
      "growing potatoes in a bag on a balcony",
      "getting out of debt",
      "cutting your own hair",
      "potty training a toddler in a weekend",
      "Growing Tomatoes In Texas On A Budget",
      "I want to make a video about saving for a house",
    ],
    clause: [
      "whether melatonin gummies help you sleep",
      "how to fix a leaky tap",
      "why your sourdough is flat",
      "what to charge for a logo",
      "how much protein you need",
      "HOW TO LOSE WEIGHT FAST",
    ],
    order: ["Stop buying meal kits", "Lose 10 pounds in a week!", "water the plants at night", "don't bother", "start with basil", "pay off your overdraft", "10x your productivity"],
    statement: [
      "one click gives you a month of posts",
      "you don't need a gym to get strong",
      "everyone says cardio burns fat",
      "the app that runs your meetings is free",
      "nobody has two hours on a Tuesday",
      "it wrote 30 posts, and 11 of them were the same tip",
      "that you have to wake up at 5am",
      "sourdough is easier than you think",
    ],
    question: ["Is oat milk bad for you?", "can you freeze cooked rice", "why is my bread so dense", "how do I get more clients"],
    action: ["ran it for a week", "saves you 10 hours a week", "will replace your accountant", "went viral"],
    quality: ["free forever"],
    loose: ["Bueno, hoy les cuento tres errores que cometí", "const x = () => {}", "asdf"],
  };

  it.each(Object.entries(SHAPES).flatMap(([shape, texts]) => texts.map((text) => [text, shape] as const)))("%s is a %s", (text, shape) => {
    expect(readPhrase(text).shape).toBe(shape);
  });

  it("reads the claim box as a claim and the story box as something that happened", () => {
    expect(readPhrase("puppies bite").shape).toBe("thing");
    expect(claim("puppies bite").shape).toBe("statement");
    expect(readPhrase("cut the sugar").shape).toBe("order");
    expect(past("cut my editing in half").shape).toBe("action");
  });

  it("knows when they're talking about themselves", () => {
    expect(readPhrase("I quit sugar for 30 days").firstPerson).toBe(true);
    expect(readPhrase("my morning routine").firstPerson).toBe(true);
    expect(readPhrase("your morning routine").firstPerson).toBe(false);
  });
});

describe("tidying", () => {
  it.each([
    ["My morning routine.", "my morning routine"],
    ["  The air fryer!!  ", "the air fryer"],
    ["Rightmove's new fees", "Rightmove's new fees"],
    ["NHS waiting lists", "NHS waiting lists"],
    ["ChatGPT", "ChatGPT"],
    ["STOP BUYING MEAL KITS", "stop buying meal kits"],
    ["#fitness motivation 💪", "fitness motivation"],
    ["## The **real** cost of `free`", "the real cost of free"],
    ["[my guide](https://example.com/a_(b)) to sourdough", "my guide to sourdough"],
    ["Notion | Obsidian | Roam", "notion, obsidian, roam"],
    ["a reel about my first marathon", "my first marathon"],
    ["melatonin gummies (10mg)", "melatonin gummies"],
  ])("%s", (typed, tidy) => {
    expect(readPhrase(typed).text).toBe(tidy);
  });

  it("gets past the run-up to the point", () => {
    expect(readPhrase("so i was thinking about how nobody ever tells you this but the first draft is always bad").text).toBe("the first draft is always bad");
    expect(readPhrase("What I've learned is that slow is fast").text).toBe("slow is fast");
    expect(readPhrase("i keep wondering whether melatonin helps").text).toBe("whether melatonin helps");
    expect(readPhrase("I was wondering how to fix a tap").text).toBe("how to fix a tap");
    expect(readPhrase("The thing is, sourdough takes patience").text).toBe("sourdough takes patience");
    // These say something the short version wouldn't.
    expect(readPhrase("the thing is broken").text).toBe("the thing is broken");
    expect(readPhrase("I thought it was broken").text).toBe("I thought it was broken");
    expect(readPhrase("I think about food all day").text).toBe("I think about food all day");
  });

  it("keeps a name's capital wherever it lands, in every box", () => {
    const { found, claim: said } = readBrief({ topic: "selling my flat", claim: "Rightmove takes most of the fee", found: "I put it on Rightmove and nobody rang" });
    expect(said.text).toBe("Rightmove takes most of the fee");
    expect(found.text).toBe("I put it on Rightmove and nobody rang");
  });

  it("drops who said it, because the writers say who", () => {
    expect(readBrief({ topic: "cardio", claim: "Everyone says cardio burns fat" }).claim.text).toBe("cardio burns fat");
  });
});

describe("asking", () => {
  it.each([
    ["whether melatonin gummies help you sleep", "Do melatonin gummies help you sleep?"],
    ["one click gives you a month of posts", "Does one click give you a month of posts?"],
    ["why your sourdough is flat", "Why is your sourdough flat?"],
    ["why the numbers don't add up", "Why don't the numbers add up?"],
    ["why the tap runs dry", "Why does the tap run dry?"],
    ["how to fix a leaky tap", "How do you fix a leaky tap?"],
    ["how much protein you need", "How much protein do you need?"],
    ["I was thinking about how much protein you need", "How much protein do you need?"],
    ["growing potatoes in a bag", "Can you grow potatoes in a bag?"],
    ["getting paid late", "What do you do about getting paid late?"],
    ["renting vs buying", "Renting or buying?"],
    ["can you freeze cooked rice", "Can you freeze cooked rice?"],
    ["the best time to post", "What's the best time to post?"],
  ])("%s", (typed, question) => {
    expect(asQuestion(readPhrase(typed))).toBe(question);
  });

  it("leans on the doubt without changing what's asked", () => {
    expect(asQuestion(claim("you need an oven for a proper roast"), "really")).toBe("Do you really need an oven for a proper roast?");
    expect(asQuestion(claim("you only need sunscreen in summer"), "really")).toBe("Do you really only need sunscreen in summer?");
    expect(asQuestion(claim("AI can write like you"), "really")).toBe("Can AI really write like you?");
  });

  it("says so when there's no question to be had", () => {
    for (const typed of ["the AI planner", "I quit sugar for 30 days", "nobody has two hours on a Tuesday", "how I edit my videos"]) {
      expect(asQuestion(readPhrase(typed))).toBeNull();
    }
  });

  it("finds what a why-question takes for granted", () => {
    const assumed = (typed: string) => assumedIn(readPhrase(typed));
    expect(assumed("why do cats knead")).toBe("cats knead");
    expect(assumed("why does my bread go flat?")).toBe("my bread goes flat");
    expect(assumed("Why is my bread so dense?")).toBe("my bread is so dense");
    expect(assumed("why does screen time upset toddlers")).toBe("screen time upsets toddlers");
    expect(assumed("can you freeze rice")).toBeNull();
  });

  it("turns a belief round only when 'not' would be fair", () => {
    expect(deny(claim("you need an oven for a proper roast"))).toBe("you do not need an oven for a proper roast");
    expect(deny(claim("cardio burns fat"))).toBe("cardio does not burn fat");
    expect(deny(claim("everyone needs a planner"))).toBeNull();
    expect(deny(claim("you don't need a gym"))).toBeNull();
  });
});

describe("placing a phrase in a sentence", () => {
  it("makes a claim fit after 'says'", () => {
    expect(asClaim(claim("one click gives you a month of posts"))).toBe("one click gives you a month of posts");
    expect(asClaim(claim("saves you 10 hours a week"))).toBe("it saves you 10 hours a week");
    expect(asClaim(claim("free forever"))).toBe("it's free forever");
    expect(asClaim(claim("lose 10 pounds in a week"))).toBe("you can lose 10 pounds in a week");
    expect(asClaim(claim("don't bother"))).toBeNull();
  });

  it("tells a story in the first person, past tense", () => {
    expect(asStory(past("ran it for a week"))).toBe("I ran it for a week.");
    expect(asStory(past("I put a whole chicken in upside down, then flipped it"))).toBe("I put a whole chicken in upside down, then flipped it.");
    expect(asStory(past("the red one"))).toBeNull();
  });

  it("gives what happened to whoever it happened to", () => {
    expect(asFinding(past("saved 3 hours"))).toBe("It saved 3 hours.");
    expect(asFinding(past("lost three kilos"))).toBe("I lost three kilos.");
    expect(asFinding(past("no difference"))).toBe("No difference.");
  });

  it("says what's at stake", () => {
    expect(asStakes(readPhrase("wasting $200 a month"))).toBe("You could be wasting $200 a month.");
    expect(asStakes(readPhrase("lose your deposit"))).toBe("You could lose your deposit.");
    expect(asStakes(readPhrase("your followers can tell when you post filler"))).toBe("Your followers can tell when you post filler.");
    expect(asStakes(readPhrase("time and money"))).toBeNull();
  });

  it("turns advice and method round", () => {
    expect(asOrder(readPhrase("you should start small"))).toBe("start small");
    expect(asOrder(readPhrase("you should not start small"))).toBeNull();
    expect(asOrder(readPhrase("trying a cheaper blender"))).toBe("try a cheaper blender");
    expect(asInstruction(past("I put it in upside down, then flipped it"))).toBe("put it in upside down, then flip it");
    expect(asInstruction(past("lost my temper"))).toBeNull();
    expect(asYouDo(past("I quit sugar for 30 days"))).toBe("quit sugar for 30 days");
    expect(asFirstPerson("write the posts yourself before you book your slot")).toBe("write the posts myself before I book my slot");
    expect(asFirstPerson("whether melatonin gummies help you sleep")).toBe("whether melatonin gummies help me sleep");
    expect(asFirstPerson("buy less than you think you need")).toBe("buy less than I think I need");
  });

  it("takes a word it has never seen as the verb straight after 'it'", () => {
    expect(asQuestion(claim("it zhuzhes your hair"), "really")).toBe("Does it really zhuzh your hair?");
    expect(readPhrase("did it every morning in january", { expect: "past" }).text).toBe("did it every morning in January");
    expect(asStory(past("did it every morning in january"))).toBe("I did it every morning in January.");
  });

  it("only offers a topic that works after 'about'", () => {
    expect(asTopic(readPhrase("growing potatoes in a bag"))).toBe("growing potatoes in a bag");
    expect(asTopic(readPhrase("best budget microphones"))).toBe("the best budget microphones");
    expect(asTopic(readPhrase("one click gives you a month of posts"))).toBeNull();
    expect(subjectIn("the truth about retinol")).toBe("retinol");
    expect(subjectIn("the first year of teaching")).toBe("the first year of teaching");
  });

  it("shortens at a natural break or not at all", () => {
    expect(trimTail("11 of them were the same tip in a different hat", 7)).toBe("11 of them were the same tip");
    expect(trimTail("I ran it for a bakery", 4, true)).toBeNull();
    expect(trimTail("nobody has a proper answer", 3)).toBeNull();
  });
});

describe("naming the thing", () => {
  it("finds a short name, or admits there isn't one", () => {
    expect(nameOf(readPhrase("the AI planner that fills your whole content calendar"))).toBe("the AI planner");
    expect(nameOf(readPhrase("the truth about protein powder"))).toBe("protein powder");
    expect(nameOf(readPhrase("whether melatonin gummies help you sleep"))).toBe("melatonin gummies");
    expect(nameOf(readPhrase("the best time to post"))).toBeNull();
    expect(nameOf(readPhrase("stop buying meal kits"))).toBeNull();
  });

  it("gets the small words right around it", () => {
    expect(thisOne("the AI planner")).toBe("this AI planner");
    expect(thisOne("the best CRM")).toBe("the best CRM");
    expect(thisOne("my laptop")).toBe("my laptop");
    expect([anyOne("the AI planner"), anyOne("the hour"), anyOne("the SEO tool"), anyOne("the unicorn"), anyOne("the noise-cancelling headphones")]).toEqual([
      "an AI planner",
      "an hour",
      "an SEO tool",
      "a unicorn",
      "noise-cancelling headphones",
    ]);
  });

  it("swaps 'it' for the name only when 'it' means the thing", () => {
    expect(nameIt("I ran it for a bakery", "this AI planner")).toBe("I ran this AI planner for a bakery");
    expect(nameIt("It took three weeks", "this AI planner")).toBe("It took three weeks");
    expect(nameIt("The frame was split and somebody had fixed it", "this armchair")).toBe("The frame was split and somebody had fixed it");
  });

  it("knows a product that makes promises from a thing that doesn't", () => {
    expect(makesClaims("the AI planner")).toBe(true);
    expect(makesClaims("a whole roast chicken")).toBe(false);
    expect(purposeOf(readPhrase("the AI planner that fills your whole content calendar"))).toBe("fill your whole content calendar");
  });
});

describe("the part worth quoting", () => {
  it.each([
    ["one click gives you a month of posts", "one click"],
    ["it will run your meetings for you", "runs your meetings"],
    ["you never need a designer again", null],
    ["free forever", "free forever"],
    ["a stronger gummy works better", "a stronger gummy works better"],
    ["posting at the right time of day matters more than anything you could say", null],
  ])("%s", (typed, core) => {
    expect(coreOf(claim(typed))).toBe(core);
  });

  it("takes a promise apart", () => {
    expect(promiseIn(claim("one click gives you a month of posts"))).toEqual({ from: "one click", to: "a month of posts" });
    expect(promiseIn(claim("a stronger gummy works better"))).toBeNull();
    expect(neededIn(claim("you need an oven for a proper roast"))).toBe("an oven");
    expect(neededIn(claim("you need to rinse rice"))).toBeNull();
  });

  it("reads numbers with the thing they count", () => {
    expect(figuresIn("it wrote 30 posts, and 11 of them were the same").map((figure) => figure.text)).toEqual(["30 posts", "11 of them"]);
    expect(fromFigure("Buying cost me £214 more a month for the first five years")).toBe("£214 more a month");
    expect(fromFigure("Day three was worse than day one")).toBeNull();
    expect([spellNumber("11"), spellNumber("30")]).toEqual(["eleven", "30"]);
  });
});

describe("what the writers get to work with", () => {
  const voiceOf = (name: keyof typeof TEST_VOICES) => cloneVoice(TEST_VOICES[name].input);

  it("counts the same sentence once, however many boxes it's pasted into", () => {
    const line = "the first draft is always bad";
    const m = readMaterial({ topic: line, claim: line, did: line, found: line, stakes: line, takeaway: line }, voiceOf("TOMAS"));
    expect(m.promise).toBe(line);
    expect([m.story, m.risk, m.advice, m.findings]).toEqual([null, null, null, []]);
  });

  it("moves an answer to the box it belongs in", () => {
    expect(readMaterial({ topic: "I quit sugar for 30 days" }, voiceOf("BEX")).story).toBe("I quit sugar for 30 days.");
    expect(readMaterial({ topic: "Stop buying meal kits" }, voiceOf("TOMAS")).advice).toBe("stop buying meal kits");
    const mixedUp = readMaterial({ topic: "the planner", claim: "I've been using it for 3 months" }, voiceOf("TOMAS"));
    expect(mixedUp.promise).toBeNull();
    expect(mixedUp.story).toBe("I've been using it for 3 months.");
  });

  it("only calls out their audience on their own subject", () => {
    const ines = voiceOf("INES");
    expect(readMaterial(TEST_VOICES.INES.brief, ines).speaker.callout).toBe("if you have been sleeping badly");
    const elsewhere = readMaterial({ topic: "getting out of debt" }, ines);
    expect([elsewhere.speaker.callout, elsewhere.audience]).toEqual([null, null]);
  });

  it("hears what each creator's set phrases are for", () => {
    const tomas = readSpeaker(voiceOf("TOMAS"));
    expect(tomas.opener).toMatchObject({ text: "Listen", follows: "nothing" });
    expect(tomas.method).toMatchObject({ text: "Here's what we're doing", follows: "nothing" });
    expect(tomas.landings.map((phrase) => phrase.text)).toContain("That's dinner");
    expect(readSpeaker(voiceOf("INES"))).toMatchObject({ formal: true, method: { follows: "to-order" }, signOff: { text: "Be patient with yourself" } });
    expect(readSpeaker(voiceOf("BEX"))).toMatchObject({ style: "run-on", method: { follows: "i-clause" } });
    expect(readSpeaker(voiceOf("THIN"))).toMatchObject({ style: "plain", opener: null, eitherOr: null });
  });
});

describe("anything at all", () => {
  const BRIEFS = [MAYA.brief, ...Object.values(TEST_VOICES).map((voice) => voice.brief)];
  const PLACERS = { asTopic, asClaim, asOrder, asStory, asFinding, asStakes, asInstruction, asYouDo, fullSentence, asQuestion, assumedIn, deny, nameOf, coreOf, neededIn };

  it.each(Object.entries(HARD_TEXTS))("copes with %s in any box", (_, text) => {
    for (const expected of ["anything", "past", "statement"] as const) {
      const phrase = readPhrase(text, { expect: expected });
      for (const place of Object.values(PLACERS)) expect(place(phrase) ?? "").not.toMatch(/undefined|null|\.\.|\?\?| {2}/);
      expect(phrase.text.length).toBeLessThanOrEqual(1200);
    }
  });

  it("has nothing to say about an empty box", () => {
    expect(readPhrase(undefined).shape).toBe("empty");
    expect(readPhrase("").sentences).toEqual([]);
    expect(readPhrase(HARD_TEXTS.emojiOnly).shape).toBe("empty");
  });

  it("reads every brief in the fixtures without a loose end", () => {
    for (const brief of BRIEFS) {
      for (const phrase of Object.values(readBrief(brief))) expect(phrase.shape).not.toBe("loose");
    }
  });
});
