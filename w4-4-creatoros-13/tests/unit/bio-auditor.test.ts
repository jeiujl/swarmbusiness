import { describe, expect, it } from "vitest";
import { BIO_MAX_CHARS, BIO_RUBRIC } from "@/lib/engine/rubrics";
import { auditBio, scoreBio } from "@/lib/engine/skills/bio-auditor";
import { findTells } from "@/lib/engine/skills/humanizer";
import { figuresOf } from "@/lib/engine/skills/retention/script";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { countChars, findSlots, sum } from "@/lib/engine/text";
import type { BioAudit, BioInput, Score, VoiceProfile } from "@/lib/engine/types";
import { MAYA } from "@/lib/fixtures";
import { BEX, HARD_TEXTS, INES, THIN, TOMAS } from "../fixtures/voices";

const maya = cloneVoice({ creator: MAYA.creator, transcripts: MAYA.transcripts });
const bioOf = (displayName: string, bio: string, link = ""): BioInput => ({ displayName, handle: "someone.demo", bio, link });

/** One bio per field, with the range a careful person would give it. */
const FIELDS: readonly (readonly [string, number, number, BioInput])[] = [
  ["a running coach with a plan", 88, 100, bioOf("Sam Okoro | Running coach", "Running coach for busy parents. 214 first 5Ks since 2019.\nRun 3x a week, keep your weekends.\nFree 8-week plan ⬇️", "samruns.example/plan")],
  ["a sleep doctor", 88, 100, bioOf("Dr Ines Vale | Sleep doctor", "Sleep doctor, 14 years in practice.\nFor people who lie awake at 3am. Learn what to do about it tonight.\nRead the free guide below", "inesvale.example/guide")],
  ["an accountant", 88, 100, bioOf("Omar Haddad | Accountant", "Accountant for freelancers who hate spreadsheets. ACCA.\n£2.1m claimed back since 2016.\nBook a free call ↓", "omarhaddad.example/call")],
  ["a dentist", 72, 92, bioOf("Dr Priya Nair", "Dentist in Leeds 🦷 | Nervous patients welcome | BDS 2011 | Book online 👇", "leedssmiles.example/book")],
  ["a dog trainer", 78, 95, bioOf("Kit | Dog trainer", "Reactive dog? Same. 400 dogs trained, zero shouting.\nDM WALK for my lead guide")],
  ["a wedding photographer", 70, 90, bioOf("Lena Brandt Photography", "Wedding photographer, Yorkshire and beyond. 200+ weddings since 2014. Booking 2028 now 👇", "lenabrandt.example")],
  ["a plumber", 65, 88, bioOf("Reg's Plumbing", "Plumber in Croydon since 1998. Gas Safe. No call-out fee. Call 020 7946 0991")],
  ["a maths teacher", 68, 88, bioOf("Miss Ofori | GCSE maths", "GCSE maths teacher. 11 years, 900 students, one whiteboard.\nFor anyone who thinks they can't do fractions. New lesson every Tuesday.")],
  ["a potter", 58, 80, bioOf("Hana Moss", "Potter. Stoneware mugs and bowls, thrown in a shed in Falmouth.\nShop opens the first Sunday of the month ↓", "hanamoss.example")],
  ["a bakery", 60, 82, bioOf("Oak & Rye Bakery", "Sourdough, buns and proper coffee.\n14 Mill Street, Otley. Wed to Sun, 8 till 2.\nPre-order by Friday ↓", "oakandrye.example")],
  ["a charity", 55, 85, bioOf("Second Chance Greyhounds", "We rehome retired greyhounds in the north west. 312 so far.\nMeet the dogs ↓", "secondchance.example")],
  ["lower case, no stops", 50, 78, bioOf("bex", "i grow tomatoes on a balcony and show beginners how to do it in six pots")],
  ["an oven cleaner", 50, 80, bioOf("Spotless Sue", "I clean ovens so you don't have to. Stockport & nearby. Text SUE to 07700 900123")],
  ["a band", 40, 68, bioOf("Paper Lanterns", "four sad people from hull 🎸\nnew single 'Kettle' out now 👇", "listen.example/kettle")],
  ["a comedian", 35, 65, bioOf("Tunde A.", "Comedian. Tall. Touring 'Low Ceilings' until June. Tickets below", "tundea.example/tour")],
  ["too long to fit", 40, 70, bioOf("Rosa", "Interior designer helping families turn dark terraced houses into bright homes they actually want to spend a Sunday in, one room at a time, without knocking down a single wall or spending a fortune")],
  ["a student", 25, 55, bioOf("Amir", "Med student | 21 | London | coffee addict | sharing my journey")],
  ["shouting", 30, 58, bioOf("DAN", "FITNESS COACH. LOSE WEIGHT FAST!!! DM ME NOW")],
  ["lookalike letters", 15, 50, bioOf("𝓛𝓲𝓷𝓪", "𝓜𝓪𝓴𝓮𝓾𝓹 𝓪𝓻𝓽𝓲𝓼𝓽 💄 DM to book")],
  ["a pile of labels", 5, 40, bioOf("✨Jess✨", "🌸✨ Living my best life ✨🌸 👩‍👧 mama 💕 coffee ☕ wine 🍷 travel ✈️ fashion 👗 💌 collabs")],
  ["only hashtags", 10, 40, bioOf("FitWithDan", "#fitness #gym #motivation #health #lifestyle #grind")],
  ["a job title pile-up", 10, 35, bioOf("Marcus", "CEO | Founder | Entrepreneur | Visionary | Helping you level up 🚀 DM 'SUCCESS'")],
  ["a promise about money", 5, 32, bioOf("CryptoKing", "💰💰 Turning $100 into $10k 💰💰 Financial freedom 📈 DM me 'RICH' to start your journey 🚀🚀")],
  ["a quotation", 0, 20, bioOf("Grace", "Be the change you wish to see in the world")],
  ["two letters", 0, 12, bioOf("Al", "hi")],
];

const PEOPLE: readonly (readonly [string, BioInput, VoiceProfile])[] = [
  ["maya", MAYA.bio, maya],
  ...[TOMAS, INES, BEX, THIN].map(({ input }): readonly [string, BioInput, VoiceProfile] => [input.creator.name || "nobody", { displayName: input.creator.name, handle: input.creator.handle, bio: "", link: "" }, cloneVoice(input)]),
];
const TAKES = [0, 1, 2];
const AUDITS = PEOPLE.flatMap(([who, bio, voice]) => TAKES.map((variant) => ({ who, bio, voice, variant, audit: auditBio({ bio, voice, variant }) })));

const checkOf = (score: Score, line: string, check: string) => score.lines.find((item) => item.id === line)!.checks.find((item) => item.id === check)!;
const texts = ({ rewrites }: BioAudit) => rewrites.map((item) => item.bio.bio);

function expectToAddUp(score: Score) {
  expect(score.total).toBe(sum(score.lines.map((line) => line.earned)));
  expect(score.lines.map((line) => line.id)).toEqual(BIO_RUBRIC.map((line) => line.id));
  for (const line of score.lines) {
    expect(line.earned).toBe(sum(line.checks.map((check) => check.earned)));
    for (const check of line.checks) {
      expect(Number.isInteger(check.earned)).toBe(true);
      expect(check.earned).toBeGreaterThanOrEqual(0);
      expect(check.earned).toBeLessThanOrEqual(check.max);
      expect(check.note).not.toBe("");
    }
  }
}

function expectCleanMarks({ before, marks }: BioAudit) {
  let end = 0;
  for (const mark of marks) {
    expect(mark.start).toBeGreaterThanOrEqual(end);
    expect(mark.end).toBeGreaterThan(mark.start);
    expect(mark.end).toBeLessThanOrEqual(before.bio.bio.length);
    expect(before.bio.bio.slice(mark.start, mark.end)).toBe(before.bio.bio.slice(mark.start, mark.end).trim());
    expect(mark.note).toMatch(/[.?]$/);
    end = mark.end;
  }
}

describe("Maya's bio", () => {
  it("scores exactly 37, with or without her voice profile", () => {
    expect(scoreBio(MAYA.bio, maya).total).toBe(37);
    expect(scoreBio(MAYA.bio).total).toBe(37);
  });

  it("loses the points a person would take off", () => {
    const score = scoreBio(MAYA.bio, maya);
    expect(Object.fromEntries(score.lines.map((line) => [line.id, line.earned]))).toEqual({ clarity: 11, niche: 11, proof: 0, audience: 5, cta: 6, keywords: 4 });
    expect(checkOf(score, "clarity", "no-filler").note).toContain("Helping you unlock your potential");
    expect(checkOf(score, "cta", "verb").note).toContain("talks to brands");
  });

  it("gets marked up the way an editor would", () => {
    const { marks } = auditBio({ bio: MAYA.bio, voice: maya });
    const marked = marks.map((mark) => `${mark.kind}: ${MAYA.bio.bio.slice(mark.start, mark.end)}`);
    expect(marked).toEqual(expect.arrayContaining(["fix: AI enthusiast", "cut: Helping you unlock your potential", "cut: Content creator", "cut: Coffee lover", "fix: DM for collabs"]));
  });

  it("comes back as three bios worth having, from facts she gave", () => {
    const { rewrites, fixes } = auditBio({ bio: MAYA.bio, voice: maya });
    expect(rewrites[0]!.score.total).toBeGreaterThanOrEqual(90);
    expect(rewrites[0]!.bio.bio).toContain("I test AI tools");
    for (const { bio } of rewrites) {
      expect(bio.bio).toContain("41");
      // What's left of a struck phrase isn't a line: "With AI."
      expect(bio.bio).not.toMatch(/^(?:with|and|to|of|in)\b/im);
      expect(bio.displayName).toBe("Maya | AI tools");
      expect(bio.bio).not.toMatch(/unlock|potential|coffee lover|link/i);
    }
    expect(fixes[0]).toMatchObject({ line: "proof", gain: 17 });
    expect(fixes[0]!.fix).toContain("41 so far this year");
  });
});

describe("the score", () => {
  it.each(FIELDS)("is fair to %s", (_, low, high, bio) => {
    const score = scoreBio(bio);
    expectToAddUp(score);
    expect(score.total).toBeGreaterThanOrEqual(low);
    expect(score.total).toBeLessThanOrEqual(high);
  });

  it("gives an empty bio nothing, and somewhere to start", () => {
    const score = scoreBio(bioOf("Someone", ""));
    expect(score.total).toBe(0);
    expectToAddUp(score);
    expect(checkOf(score, "clarity", "says-what").note).toContain("what you do");
  });

  it("gives an empty slot nothing", () => {
    expect(scoreBio(bioOf("", "[what you do] [who it's for] [one number from your work]")).total).toBe(0);
    const plain = "Potter in Falmouth. Order a mug by Friday.";
    expect(checkOf(scoreBio(bioOf("Hana", `[how many mugs] so far. ${plain}`)), "proof", "number").earned).toBe(0);
  });

  it("knows who a line is talking to without a \"for\"", () => {
    const who = (bio: string) => checkOf(scoreBio(bioOf("Sam", bio)), "audience", "who").earned;
    expect(who("I test AI tools before your small business pays for them.")).toBe(9);
    expect(who("I test AI tools so small businesses don't have to.")).toBe(9);
    expect(who("Easy dinners for people feeding a family.")).toBe(9);
    expect(who("Helping you grow.")).toBeLessThanOrEqual(3);
  });

  it("counts a dated streak and a priced dinner as proof, short of a full number", () => {
    const number = (bio: string) => checkOf(scoreBio(bioOf("Sam", bio)), "proof", "number").earned;
    expect(number("41 AI tools tested this year.")).toBe(10);
    expect(number("A curry for 4 pounds that feeds 5.")).toBe(8);
    expect(number("No split tomato since June.")).toBe(5);
    expect(number("Mum of 3. Baker.")).toBe(4);
  });

  it("ends a count where the reason starts, and finds the subject in a question", () => {
    const score = scoreBio(bioOf("Maya", "About to pay for an AI tool?\nI've tested 41 this year so small businesses can skip the duds."));
    expect(checkOf(score, "proof", "result").note).toContain('"41 this year"');
    expect(checkOf(score, "niche", "topic").earned).toBe(8);
    expect(checkOf(scoreBio(bioOf("Maya", "I test AI tools. 41 so far this year.")), "proof", "number").note).toContain('"41 so far this year"');
  });

  it("quotes the bio in its notes", () => {
    const [, , , bio] = FIELDS[3]!;
    expect(scoreBio(bio).lines.flatMap((line) => line.checks).filter((check) => /"(?:Dentist|Nervous|BDS|Book|Leeds|leeds)/.test(check.note)).length).toBeGreaterThan(5);
  });
});

describe("the pencil marks", () => {
  it.each(FIELDS)("sit exactly on the words for %s", (_, _low, _high, bio) => {
    expectCleanMarks(auditBio({ bio }));
  });

  it("praise what works", () => {
    const [, , , bio] = FIELDS[0]!;
    const kept = auditBio({ bio }).marks.filter((mark) => mark.kind === "keep").map((mark) => bio.bio.slice(mark.start, mark.end));
    expect(kept).toEqual(expect.arrayContaining(["Running coach", "214 first 5Ks since 2019"]));
  });

  it("strike what won't fit from the start of a word", () => {
    const bio = bioOf("Rosa", `${"Interior designer for dark terraced houses. ".repeat(4)}Book now.`);
    const last = auditBio({ bio }).marks.at(-1)!;
    expect(last.kind).toBe("cut");
    expect(bio.bio.slice(last.start - 1, last.start)).toBe(" ");
  });
});

describe("three versions", () => {
  it.each(AUDITS)("$who, take $variant: three that fit, best first", ({ audit, voice }) => {
    const { rewrites } = audit;
    expect(rewrites).toHaveLength(3);
    expect(new Set(texts(audit)).size).toBe(3);
    expect(rewrites.map((item) => item.score.total)).toEqual(rewrites.map((item) => item.score.total).sort((a, b) => b - a));
    for (const item of rewrites) {
      expect(item.chars).toBe(countChars(item.bio.bio));
      expect(item.chars).toBeLessThanOrEqual(BIO_MAX_CHARS);
      expect(item.score).toEqual(scoreBio(item.bio, voice));
      expectToAddUp(item.score);
    }
  });

  it.each(AUDITS)("$who, take $variant: nothing made up, nothing machine-made", ({ audit, voice, bio }) => {
    const known = figuresOf([bio.bio, ...voice.facts.flatMap((fact) => [fact.text, fact.quote])].join(" "));
    for (const text of texts(audit)) {
      for (const value of figuresOf(text)) expect(known).toContain(value);
      expect(findTells(text, voice)).toEqual([]);
      expect(text).not.toMatch(/\blinks?\b|\bbelow\b/i);
    }
  });

  it("open on three different things for everyone with something to say", () => {
    for (const { audit, who } of AUDITS.filter((item) => item.who !== "nobody")) {
      expect(new Set(texts(audit).map((text) => text.split("\n")[0])).size, who).toBe(3);
    }
  });

  it("change from one take to the next", () => {
    for (const [who] of PEOPLE) {
      const all = AUDITS.filter((item) => item.who === who).flatMap((item) => texts(item.audit));
      expect(new Set(all).size, who).toBe(9);
    }
  });

  it("never put one creator's words in another's bio", () => {
    for (const { audit, who } of AUDITS.filter((item) => item.who !== "maya")) {
      expect(texts(audit).join("\n"), who).not.toMatch(/fact or hype|here's the thing|okay, so|small business|laptop/i);
    }
  });

  it("use the creator's own facts and lines", () => {
    const [tomas, ines, bex] = [TOMAS, INES, BEX].map(({ input }) => texts(auditBio({ bio: bioOf(input.creator.name, ""), voice: cloneVoice(input) })).join("\n"));
    expect(tomas).toContain("If it needs two pans, I'm not making it.");
    expect(tomas).toContain("A curry for 4 pounds that feeds 5.");
    expect(ines).toContain("Insomnia help from 14 years of practice.");
    expect(ines).not.toMatch(/\bDM\b|n't\b/);
    expect(bex).toContain("No split tomato since June.");
  });

  it("ask for the missing facts when there's nothing to go on", () => {
    const { rewrites, fixes } = auditBio({ bio: bioOf("", ""), voice: cloneVoice(THIN.input) });
    for (const { bio } of rewrites) expect(findSlots(bio.bio).length).toBeGreaterThanOrEqual(2);
    expect(rewrites[0]!.score.total).toBeLessThan(40);
    expect(fixes.some((fix) => fix.fix.startsWith("Only you can fill in ["))).toBe(true);
  });
});

describe("working from the bio they already have", () => {
  const audited = (bio: BioInput, voice?: VoiceProfile) => auditBio({ bio, voice });

  it.each(FIELDS)("gives %s three that fit", (_, _low, _high, bio) => {
    const audit = audited(bio);
    expect(audit.rewrites).toHaveLength(3);
    expect(new Set(texts(audit)).size).toBe(3);
    for (const { chars } of audit.rewrites) expect(chars).toBeLessThanOrEqual(BIO_MAX_CHARS);
    expect(audit.rewrites[0]!.score.total).toBeGreaterThanOrEqual(audit.before.score.total);
  });

  it("keeps what's good and says so when it's already strong", () => {
    const [, , , bio] = FIELDS[0]!;
    const audit = audited(bio);
    expect(audit.before.angle).toContain("already good");
    for (const text of texts(audit)) {
      expect(text).toContain("Running coach for busy parents.");
      expect(text).toContain("214 first 5Ks since 2019.");
      expect(findSlots(text)).toEqual([]);
    }
  });

  it("joins their job to the people their videos speak to", () => {
    const all = texts(audited(bioOf("Tomas Reed", "Home cook | Food lover | DM for collabs"), cloneVoice(TOMAS.input))).join("\n");
    expect(all).toContain("Home cook for people feeding a family.");
    expect(all).not.toMatch(/food lover|collabs/i);
  });

  it("doesn't borrow facts from a profile about something else", () => {
    const all = texts(audited(FIELDS[3]![3], maya)).join("\n");
    expect(all).toContain("Dentist in Leeds.");
    expect(all).not.toMatch(/AI|41|Fact or hype/);
  });

  it("only sends people to a link that exists", () => {
    const coach = "Running coach for busy parents. Link in bio";
    expect(texts(audited(bioOf("Sam", coach))).join("\n")).not.toMatch(/link/i);
    expect(texts(audited(bioOf("Sam", "Running coach for busy parents. Free 8-week plan below", "sam.example/plan"))).join("\n")).toContain("Get the free 8-week plan.");
  });

  /** Each of these once came out broken: a bio, words every version has to keep, and words none may have. */
  const EASY_TO_BREAK: readonly (readonly [string, BioInput, readonly string[], RegExp])[] = [
    ["a word that's only filler on its own", bioOf("Tash", "Helping new mums feel human again | Postnatal PT | 4 classes a week in Bristol"), ["Helping new mums feel human again."], /feel\./],
    ["a sentence with family in it", bioOf("Jess", "Just a mum who codes. Teaching kids python in 10 min a day"), ["Just a mum who codes."], /^who codes/im],
    ["a one-word credential", bioOf("Nadia | UX", "UX designer. Ex-Spotify. Portfolio reviews every Friday, free. Send me yours."), ["Ex-Spotify.", "Send me yours."], /DM me/],
    ["a one-word aside", bioOf("Kit | Dog trainer", "Reactive dog? Same. 400 dogs trained, zero shouting."), ["Reactive dog? Same."], /^Same/m],
    ["an arrow at the start of a line", bioOf("Anika", "1,400 essays read. 3 cried over.\n⬇️ free personal statement checklist", "anika.example/checklist"), ["Get the free personal statement checklist."], /⬇/],
    ["a count that needs the line before it", bioOf("Fergus", "One bird a day, drawn before breakfast. 611 so far."), ["One bird a day, drawn before breakfast. 611 so far."], /^611/m],
    ["news about a shop", bioOf("Hana", "Potter. Stoneware mugs and bowls.\nShop opens the first Sunday of the month ↓", "hana.example"), ["Shop opens the first Sunday of the month. Link below."], /↓/],
    ["a phone number", bioOf("Rick, Realtor", "Realtor serving Austin, TX | $84M sold | Call/text 512-555-0134"), ["Call/text 512-555-0134."], /sold\. Call/],
    ["shouting", bioOf("LOUD", "WE MAKE POSTERS. BIG ONES. SCREEN PRINTED IN GLASGOW."), ["We make posters. Big ones.", "Glasgow"], /POSTERS/],
  ];

  it.each(EASY_TO_BREAK)("doesn't trip over %s", (_, bio, kept, broken) => {
    for (const text of texts(audited(bio))) {
      for (const words of kept) expect(text).toContain(words);
      expect(text).not.toMatch(broken);
    }
  });

  it("drops a promise about money nobody can check", () => {
    const all = texts(audited(bioOf("CryptoKing", "Turning $100 into $10k. Financial freedom. DM me 'RICH' to start your journey"))).join("\n");
    expect(all).not.toMatch(/\$|RICH|freedom/);
  });

  it("leaves lower case alone", () => {
    for (const text of texts(audited(bioOf("bex", "i grow tomatoes on a balcony and show beginners how to do it in six pots")))) expect(text).toBe(text.toLowerCase());
  });

  it("moves lines it can't read, and adds nothing to them", () => {
    const { rewrites, marks } = audited(bioOf("Panadería Sol", "Panadería en Madrid. Pan de masa madre cada día. Pide por mensaje."));
    expect(rewrites[0]!.bio.bio).toBe("Panadería en Madrid.\nPan de masa madre cada día.\nPide por mensaje.");
    expect(marks).toEqual([]);
  });
});

describe("what to fix first", () => {
  it.each(AUDITS)("$who, take $variant: the gains are real, biggest first", ({ audit }) => {
    const { before, rewrites, fixes } = audit;
    expect(fixes.map((fix) => fix.gain)).toEqual(fixes.map((fix) => fix.gain).sort((a, b) => b - a));
    for (const { line, gain, problem, fix } of fixes) {
      const at = before.score.lines.findIndex((item) => item.id === line);
      expect(gain).toBe(Math.max(0, rewrites[0]!.score.lines[at]!.earned - before.score.lines[at]!.earned));
      expect(problem).not.toBe("");
      expect(fix).not.toBe("");
    }
  });
});

describe("anything somebody might paste", () => {
  it.each(Object.entries(HARD_TEXTS))("%s", (_, text) => {
    for (const voice of [undefined, maya]) {
      const audit = auditBio({ bio: { displayName: text, handle: text, bio: text, link: text }, voice, variant: 1 });
      expectToAddUp(audit.before.score);
      expectCleanMarks(audit);
      for (const { chars, score } of audit.rewrites) {
        expect(chars).toBeLessThanOrEqual(BIO_MAX_CHARS);
        expectToAddUp(score);
      }
    }
  });

  it("gives the same answer twice", () => {
    expect(auditBio({ bio: MAYA.bio, voice: maya })).toEqual(auditBio({ bio: MAYA.bio, voice: maya }));
  });
});
