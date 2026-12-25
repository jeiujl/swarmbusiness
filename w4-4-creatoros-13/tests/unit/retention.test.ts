import { describe, expect, it } from "vitest";
import { RETENTION_ISSUES } from "@/lib/engine/rubrics";
import { editForRetention } from "@/lib/engine/skills/retention";
import { holdingCurve, type CurveLine } from "@/lib/engine/skills/retention/curve";
import { figuresOf, keysOf } from "@/lib/engine/skills/retention/script";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { sum } from "@/lib/engine/text";
import type { RetentionPass, RetentionReport } from "@/lib/engine/types";
import { MAYA } from "@/lib/fixtures";
import { BEX, HARD_TEXTS, INES, THIN, TOMAS } from "../fixtures/voices";

const maya = cloneVoice({ creator: MAYA.creator, transcripts: MAYA.transcripts });
const VOICES = { maya, tomas: cloneVoice(TOMAS.input), ines: cloneVoice(INES.input), bex: cloneVoice(BEX.input), thin: cloneVoice(THIN.input) };

const DOORBELL =
  "Hi everyone, so today I wanted to talk about something a lot of you have been asking me about, which is dogs going mad when the doorbell goes. So basically what happens is the bell rings and the dog barks and then somebody comes in, and your dog thinks the barking is what opened the door. And that's the thing, he thinks his barking opened it. So what I did with Biscuit, my sister's terrier, is I recorded the doorbell on my phone and played it really quietly, and every time it went I dropped a bit of chicken on his bed. Just on his bed. I did that for four days. And by the end of it the bell would go and he'd run to his bed. Not the door. The bed. So it's really about consistency and patience and building good habits. Start quieter than you think you need to. So yeah, hopefully that was useful, let me know if you've got any questions, don't forget to like and follow for more tips, and I'll see you in the next one.";
const DEBT =
  "Hey guys, welcome back to my channel, my name is Sam and today I'm going to show you how I paid off $18,000 in two years. So basically, I was a teacher, I was on $41,000, and I had four credit cards. Four. What I ended up doing was I listed every single thing I bought for a month, and I realised I was spending $340 a month on food I threw away. If you're drowning in debt right now, start with the smallest one, because you need the win. So yeah, that's basically it from me. If you found this helpful give it a like and don't forget to subscribe. Bye!";
const INSPECTION =
  "Good morning everyone, I hope you're all having a great week. So I get asked a lot about home inspections, and I wanted to share a few thoughts. I was with a couple on Saturday, and they loved this house, and they wanted to skip the inspection because there were six other offers. I told them not to. They got the inspection. It found a crack in the foundation that would have cost $60,000 to fix. They walked away. Thanks for watching, follow me for more real estate tips, and call me if you're thinking about buying or selling.";
const CHICKEN =
  "Your chicken is dry because you cook it by the clock. Buy a thermometer. Mine cost nine pounds. Take the breast out at 63 degrees, not 74, and leave it alone for five minutes. It keeps cooking while it rests. Cut it then. That's it. Save this before Sunday.";

const RAMBLES = { maya: MAYA.roughScript, doorbell: DOORBELL, debt: DEBT, inspection: INSPECTION };

const everything = (): [string, RetentionReport, string][] => [
  ...Object.entries(RAMBLES).map(([name, script]): [string, RetentionReport, string] => [name, editForRetention({ script, voice: name === "maya" ? maya : undefined }), script]),
  ...[MAYA, TOMAS.input, INES.input, BEX.input, THIN.input].flatMap(({ creator, transcripts }) =>
    transcripts.map(({ id, text }): [string, RetentionReport, string] => [id, editForRetention({ script: text, voice: cloneVoice({ creator, transcripts }) }), text]),
  ),
  ["chicken", editForRetention({ script: CHICKEN }), CHICKEN],
];

const issuesOf = (pass: RetentionPass) => pass.lines.flatMap((line) => line.issues.map((issue) => issue.id));

describe("the rambling first take", () => {
  const report = editForRetention({ script: MAYA.roughScript, voice: maya });

  it("opens on the 30 posts and says what made them", () => {
    expect(report.after.lines[0]!.text).toBe("An AI content planner gave me 30 posts.");
    expect(report.after.lines[1]!.text).toBe("In ten seconds.");
  });

  it("loses more than half the time and keeps every number", () => {
    expect(report.after.seconds).toBeLessThan(report.before.seconds / 2);
    expect(new Set(figuresOf(report.after.text))).toEqual(new Set(figuresOf(report.before.text)));
  });

  it("drops the hello, the wind-up and the goodbye, and keeps the jokes", () => {
    expect(report.after.text).not.toMatch(/welcome back|basically|been thinking about|my thoughts|like and follow|see you/i);
    expect(report.after.text).toContain("the same tip in a different hat. The same tip. Eleven times.");
    expect(report.after.lines.at(-1)!.text).toBe("Let me know what you think.");
  });

  it("holds more people, and says why each line went", () => {
    expect(report.after.watchThrough).toBeGreaterThan(report.before.watchThrough * 2);
    expect(issuesOf(report.before)).toEqual(expect.arrayContaining(["slow-open", "filler", "long-line", "late-payoff", "long-goodbye"]));
    expect(issuesOf(report.after)).toEqual([]);
    expect(report.summary).toContain("the 30 posts");
  });
});

describe("other people's rambles", () => {
  const after = (script: string) => editForRetention({ script }).after.lines.map((line) => line.text);

  it("turns an announcement into the thing it announced", () => {
    expect(after(DEBT)[0]).toBe("I paid off $18,000 in two years.");
  });

  it("moves a late result up and names what it's about", () => {
    expect(after(INSPECTION)[0]).toBe("A home inspection found a crack in the foundation that would have cost $60,000 to fix.");
  });

  it("leaves a late result where it is when it needs the story first, and says so", () => {
    const report = editForRetention({ script: DOORBELL });
    expect(report.after.lines[0]!.text).toBe("The bell rings and the dog barks and then somebody comes in.");
    expect(issuesOf(report.after)).toContain("late-payoff");
    expect(report.summary).toContain("One for you");
  });

  it("cuts what was already said, but not the echo that makes the joke", () => {
    const { cuts, after: edited } = editForRetention({ script: DOORBELL });
    expect(cuts.find((cut) => cut.before.startsWith("And that's the thing"))?.after).toBe("");
    expect(edited.text).toContain("Not the door. The bed.");
  });

  it("keeps the one ask that's theirs", () => {
    expect(after(INSPECTION).at(-1)).toBe("Call me if you're thinking about buying or selling.");
    expect(after(DEBT).at(-1)).toBe("Subscribe.");
  });

  it("works without full stops, and leaves the capitals out", () => {
    const report = editForRetention({ script: BEX.input.transcripts[0]!.text, voice: VOICES.bex });
    expect(report.before.lines.length).toBeGreaterThan(6);
    expect(report.after.lines[0]!.text).toBe("i have not had a split tomato since june");
  });
});

describe("a script that's already tight", () => {
  it("comes back as it was", () => {
    const report = editForRetention({ script: CHICKEN });
    expect(report.after.text).toBe(CHICKEN);
    expect(report.cuts).toEqual([]);
    expect(report.summary).toMatch(/already tight/i);
  });

  it.each([...MAYA.transcripts, ...TOMAS.input.transcripts])("leaves $title alone, near enough", ({ text }) => {
    const report = editForRetention({ script: text, voice: maya });
    expect(report.cuts.length).toBeLessThanOrEqual(1);
    expect(report.before.words - report.after.words).toBeLessThanOrEqual(1);
  });

  it("never takes somebody's own phrase for filler", () => {
    const script = `So what I do is I water before work. ${CHICKEN}`;
    expect(editForRetention({ script, voice: VOICES.bex }).after.text).toContain("So what I do is");
  });
});

describe("every report adds up", () => {
  it.each(everything())("%s", (_, report, script) => {
    for (const [pass, source] of [[report.before, script], [report.after, report.after.text]] as const) {
      let clock = 0;
      let left = 1;
      for (const line of pass.lines) {
        expect(source.slice(line.start, line.end)).toBe(line.text);
        expect(line.startSecond).toBe(clock);
        expect(line.holding).toBeLessThanOrEqual(left);
        expect(line.holding).toBeGreaterThan(0);
        clock = line.endSecond;
        left = line.holding;
        for (const issue of line.issues) expect(RETENTION_ISSUES).toContainEqual(issue);
      }
      expect(pass.seconds).toBe(clock);
      expect(pass.watchThrough).toBe(left);
    }
    expect(report.after.seconds).toBeLessThanOrEqual(report.before.seconds);
    expect(report.after.watchThrough).toBeGreaterThanOrEqual(report.before.watchThrough);
    expect(sum(report.cuts.map((cut) => cut.secondsSaved))).toBeCloseTo(report.before.seconds - report.after.seconds, 5);
    for (const cut of report.cuts) {
      expect(report.before.lines.find((line) => line.id === cut.lineId)?.text).toBe(cut.before);
      expect(cut.secondsSaved).toBeGreaterThanOrEqual(0);
      expect(cut.reason).toMatch(/[.!?]$/);
    }
  });

  it.each(everything())("%s keeps every number and adds no words", (_, report) => {
    expect(new Set(figuresOf(report.after.text))).toEqual(new Set(figuresOf(report.before.text)));
    // Naming the subject turns "planners" into "a planner". Nothing else may be new.
    const said = new Set(keysOf(report.before.text).flatMap((key) => [key, key.replace(/s$/, "")]));
    const added = keysOf(report.after.text).filter((key) => !said.has(key) && !/^(?:a|an|my|that)$/.test(key));
    expect(added).toEqual([]);
  });
});

describe("the holding curve", () => {
  const lines: CurveLine[] = Array.from({ length: 14 }, (_, at) => ({ words: (at * 7) % 23, problems: at % 4, hasSpark: at % 3 === 0 }));
  const last = (curve: number[]) => curve.at(-1)!;

  it("falls fastest in the first three seconds", () => {
    const steady = holdingCurve(Array.from({ length: 6 }, () => ({ words: 4, problems: 0, hasSpark: false })));
    expect(1 - steady[1]!).toBeGreaterThan((steady[1]! - steady[5]!) * 1.5);
  });

  it("never does worse with a line taken out", () => {
    lines.forEach((_, at) => expect(last(holdingCurve(lines.toSpliced(at, 1)))).toBeGreaterThanOrEqual(last(holdingCurve(lines))));
  });

  it("charges for problems and gives some back for something new", () => {
    const of = (line: Partial<CurveLine>) => holdingCurve([{ words: 10, problems: 0, hasSpark: false, ...line }])[0]!;
    expect(of({ problems: 1 })).toBeLessThan(of({}));
    expect(of({ hasSpark: true })).toBeGreaterThan(of({}));
  });
});

describe("anything somebody might paste", () => {
  it.each(Object.entries(HARD_TEXTS))("%s", (_, script) => {
    const report = editForRetention({ script, voice: maya });
    expect(report.before.text).toBe(script);
    expect(report.after.seconds).toBeLessThanOrEqual(report.before.seconds);
    expect(report.after.watchThrough).toBeGreaterThanOrEqual(report.before.watchThrough);
    expect(report.summary).not.toBe("");
    for (const line of report.after.lines) expect(report.after.text.slice(line.start, line.end)).toBe(line.text);
  });

  it("asks for a script when there isn't one, and leaves other languages alone", () => {
    expect(editForRetention({ script: "" }).summary).toMatch(/^Paste a script/);
    expect(editForRetention({ script: HARD_TEXTS.spanish! }).cuts).toEqual([]);
    expect(editForRetention({ script: "Hey everyone, welcome back." }).summary).toMatch(/only a hello/);
  });

  it("gives the same answer twice", () => {
    expect(editForRetention({ script: MAYA.roughScript, voice: maya })).toEqual(editForRetention({ script: MAYA.roughScript, voice: maya }));
  });
});
