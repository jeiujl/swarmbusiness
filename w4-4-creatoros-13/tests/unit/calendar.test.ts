import { describe, expect, it } from "vitest";
import { planCalendar } from "@/lib/engine/skills/calendar";
import { findTells } from "@/lib/engine/skills/humanizer";
import { findSeries } from "@/lib/engine/skills/series-finder";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { findSlots, fold } from "@/lib/engine/text";
import type { CalendarGoal, CalendarInput, CalendarPlan, SeriesIdea, VoiceProfile } from "@/lib/engine/types";
import { MAYA } from "@/lib/fixtures/maya";
import { BEX, HARD_TEXTS, INES, THIN, TOMAS } from "../fixtures/voices";

interface Creator {
  name: string;
  voice: VoiceProfile;
  series: SeriesIdea[];
}

function creator(name: string, input: Parameters<typeof cloneVoice>[0]): Creator {
  const voice = cloneVoice(input);
  return { name, voice, series: findSeries({ voice, transcripts: input.transcripts }).ideas };
}

const CREATORS: Creator[] = [
  creator("maya", { creator: MAYA.creator, transcripts: MAYA.transcripts }),
  creator("tomas", TOMAS.input),
  creator("ines", INES.input),
  creator("bex", BEX.input),
  creator("thin", THIN.input),
];
const [maya] = CREATORS as [Creator];
const WEEKS = [2, 3, 4] as const;
const PER_WEEK = [2, 3, 4, 5, 6, 7];
const GOALS: CalendarGoal[] = ["reach", "trust", "community", "leads"];
const TAKES = [0, 1, 2];
const START = "2027-01-04";

const plan = ({ voice, series }: Pick<Creator, "voice" | "series">, more: Partial<CalendarInput> = {}): CalendarPlan =>
  planCalendar({ voice, series, weeks: 2, postsPerWeek: 3, startDate: START, focus: "trust", ...more });

interface Planned {
  result: CalendarPlan;
  creator: Creator;
  input: { weeks: number; postsPerWeek: number; focus: CalendarGoal };
  where: string;
}

/** Every length, every number of posts, every focus, for all five voices. */
const PLANNED: Planned[] = CREATORS.flatMap((one) =>
  WEEKS.flatMap((weeks) =>
    PER_WEEK.flatMap((postsPerWeek) =>
      GOALS.map((focus, index) => ({
        result: plan(one, { weeks, postsPerWeek, focus, variant: index % 3 }),
        creator: one,
        input: { weeks, postsPerWeek, focus },
        where: `${one.name}, ${weeks} weeks of ${postsPerWeek}, ${focus}, take ${index % 3}`,
      })),
    ),
  ),
);
const everyPlan = (check: (result: CalendarPlan, creator: Creator, input: Planned["input"], where: string) => void) => {
  for (const { result, creator, input, where } of PLANNED) check(result, creator, input, where);
};

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
const NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

describe("how many posts, and when", () => {
  it("plans exactly the posts asked for, week by week", () => {
    everyPlan(({ entries }, _creator, { weeks, postsPerWeek }, where) => {
      expect(entries, where).toHaveLength(weeks * postsPerWeek);
      for (let week = 1; week <= weeks; week++) expect(entries.filter((entry) => entry.week === week), `${where}, week ${week}`).toHaveLength(postsPerWeek);
    });
  });

  it("gives each post a real day of its own, with the right name", () => {
    everyPlan(({ entries }, _creator, { weeks }, where) => {
      const days = entries.map((entry) => dayNumber(entry.date));
      expect(new Set(days).size, where).toBe(days.length);
      expect([...days].sort((a, b) => a - b), where).toEqual(days);
      for (const { date, weekday, week } of entries) {
        expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(weekday, date).toBe(NAMES[new Date(`${date}T00:00:00Z`).getUTCDay()]);
        expect(Math.floor((dayNumber(date) - dayNumber(START)) / 7) + 1, date).toBe(week);
      }
      expect(Math.max(...days) - dayNumber(START), where).toBeLessThan(weeks * 7);
    });
  });

  it("spreads them out instead of bunching them", () => {
    const daysFor = (postsPerWeek: number) => plan(maya, { postsPerWeek }).entries.filter((entry) => entry.week === 1).map((entry) => entry.weekday);
    expect(daysFor(2)).toEqual(["Tue", "Fri"]);
    expect(daysFor(3)).toEqual(["Mon", "Wed", "Fri"]);
    expect(daysFor(7)).toHaveLength(7);
  });

  it.each([
    ["over a new year", "2027-12-29", ["2027-12-29", "2027-12-31", "2028-01-03"]],
    ["over a leap day", "2028-02-28", ["2028-02-28", "2028-03-01", "2028-03-03"]],
    ["over a short February", "2027-02-26", ["2027-02-26", "2027-03-01", "2027-03-03"]],
    ["from the middle of a week", "2027-01-07", ["2027-01-08", "2027-01-11", "2027-01-13"]],
  ])("counts days right %s", (_, startDate, expected) => {
    expect(plan(maya, { startDate }).entries.slice(0, 3).map((entry) => entry.date)).toEqual(expected);
  });

  it("uses the leap day when it falls on a posting day", () => {
    expect(plan(maya, { startDate: "2028-02-28", postsPerWeek: 7 }).entries.map((entry) => entry.date)).toContain("2028-02-29");
  });

  it.each(["", "next monday", "2027-02-30", "2027-13-01", "2026-02-29", "0000-00-00", "04/01/2027", "9999-12-31"])("stays calm about %j as a date", (startDate) => {
    const { entries, notes } = plan(maya, { startDate });
    expect(entries.map((entry) => entry.date)).toEqual(plan(maya).entries.map((entry) => entry.date));
    expect(notes[0]).toMatch(/couldn't read/);
    expect(notes[0]).toMatch(/Monday 4 January 2027/);
  });

  it("says nothing about the date when it's fine", () => {
    expect(plan(maya).notes.join(" ")).not.toMatch(/couldn't read/);
  });

  it.each([
    ["too many", { weeks: 9, postsPerWeek: 40 }, 28],
    ["none", { weeks: 0, postsPerWeek: 0 }, 4],
    ["nonsense", { weeks: NaN, postsPerWeek: NaN }, 4],
  ])("keeps to what a week can hold when asked for %s", (_, asked, expected) => {
    expect(plan(maya, asked as unknown as Partial<CalendarInput>).entries).toHaveLength(expected);
  });

  it("survives a focus it has never heard of", () => {
    expect(plan(maya, { focus: "world domination" as CalendarGoal }).entries).toHaveLength(6);
  });
});

describe("what goes on each day", () => {
  it("never plans the same post, or the same first line, twice", () => {
    everyPlan(({ entries }, _creator, _input, where) => {
      const twice = (texts: string[]) => texts.filter((text, at) => texts.indexOf(text) !== at);
      expect(twice(entries.map((entry) => fold(entry.title))), where).toEqual([]);
      expect(twice(entries.map((entry) => fold(entry.hook))), where).toEqual([]);
      expect(new Set(entries.map((entry) => entry.id)).size, where).toBe(entries.length);
    });
  });

  it("doesn't make one subject into two posts because the words are different", () => {
    const idea = maya.series[0]!;
    const twins: SeriesIdea[] = [
      { ...idea, id: "one", name: "First Show", format: "small-fix", hook: "Why is the bedroom too warm in July?", episodes: ["When the bedroom is too warm in July", "When the curtains let light in", "When the fan is loud"] },
      { ...idea, id: "two", name: "Second Show", format: "answer-a-comment", hook: "[your question]", episodes: ["Why is the bedroom too warm in July?", "Why do the curtains let light in?", "Why is the fan loud?", "Why does the bed creak?", "Why is the floor cold?"] },
    ];
    const { entries } = plan({ voice: CREATORS[2]!.voice, series: twins }, { weeks: 2, postsPerWeek: 5 });
    const made = entries.filter((entry) => !entry.title.startsWith("On slides: "));
    expect(made.filter((entry) => /too warm/i.test(entry.title))).toHaveLength(1);
  });

  it("keeps each series on the same day every week, with one-offs in between", () => {
    everyPlan(({ entries }, _creator, { weeks }, where) => {
      const daysOf = new Map<string, Set<string>>();
      for (const { series, weekday } of entries) if (series) daysOf.set(series, (daysOf.get(series) ?? new Set()).add(weekday));
      expect(daysOf.size, where).toBeGreaterThan(0);
      expect(entries.some((entry) => entry.series === null), where).toBe(true);
      for (const [name, days] of daysOf) {
        const inWeek = (week: number) => entries.filter((entry) => entry.series === name && entry.week === week).map((entry) => entry.weekday);
        for (let week = 2; week <= weeks; week++) expect(inWeek(week), `${where}, ${name}`).toEqual(inWeek(1));
        expect(days.size, where).toBeLessThanOrEqual(3);
      }
    });
  });

  it("uses the shows and the lines the series finder came up with", () => {
    const { entries } = plan(maya, { postsPerWeek: 5 });
    const known = new Set(maya.series.flatMap((idea) => idea.episodes));
    const episodes = entries.filter((entry) => entry.series !== null);
    expect(episodes.every((entry) => known.has(entry.title))).toBe(true);
    const [first] = episodes;
    expect(first!.note).toMatch(/Episode 1/);
    expect(first!.format).toBe("reel");
  });

  it("leans towards the focus, and never sells more than once a week", () => {
    everyPlan(({ entries, goals }, _creator, { weeks, focus }, where) => {
      for (let week = 1; week <= weeks; week++) {
        expect(entries.filter((entry) => entry.week === week && entry.goal === "leads").length, `${where}, week ${week}`).toBeLessThanOrEqual(1);
      }
      if (focus !== "leads") expect(goals[focus], where).toBe(Math.max(...Object.values(goals)));
      else expect(goals.leads, where).toBe(weeks);
    });
  });

  it("sends each post on to the skill that makes it", () => {
    everyPlan(({ entries }, _creator, _input, where) => {
      for (const { format, goal, nextSkill } of entries) {
        if (format === "reel") expect(nextSkill, where).toBe("reel-scriptwriter");
        else if (goal === "leads") expect(nextSkill, where).toBe("cta-bridge-builder");
        else expect(nextSkill, where).toBe(format === "carousel" ? "carousel-architect" : "hook-scorer");
      }
    });
  });

  it("adds its own numbers up right", () => {
    everyPlan(({ entries, formats, goals }, _creator, _input, where) => {
      expect(Object.values(formats).reduce((total, count) => total + count, 0), where).toBe(entries.length);
      expect(Object.values(goals).reduce((total, count) => total + count, 0), where).toBe(entries.length);
      for (const [format, count] of Object.entries(formats)) expect(entries.filter((entry) => entry.format === format), where).toHaveLength(count);
    });
  });
});

describe("being straight about the work", () => {
  it("doesn't plan a week nobody could make", () => {
    const LOAD = { reel: 3, carousel: 2, story: 1, photo: 1 };
    everyPlan(({ entries, notes }, _creator, { weeks }, where) => {
      const loads = Array.from({ length: weeks }, (_, week) => entries.filter((entry) => entry.week === week + 1).reduce((total, entry) => total + LOAD[entry.format], 0));
      expect(Math.max(...loads), where).toBeLessThanOrEqual(12);
      const said = notes.join(" ");
      if (Math.max(...loads) > 8) expect(said, where).toMatch(/over what one person can keep up with/);
      else expect(said, where).toMatch(/one person can keep up with/);
    });
  });

  it("says when a series rests on one line, and that nothing goes out by itself", () => {
    expect(plan(CREATORS[4]!).notes.join(" ")).toMatch(/rests on one line you said once/);
    expect(plan(maya).notes.join(" ")).toMatch(/nothing here goes out by itself/);
  });

  it("never gives a time of day, and never says scheduled", () => {
    everyPlan(({ entries, notes }, _creator, _input, where) => {
      const everything = [...entries.flatMap((entry) => [entry.title, entry.hook, entry.note]), ...notes].join("\n");
      expect(everything, where).not.toMatch(/\bschedul|\bauto-?post|\bbest time to post\b|\b\d{1,2}(?::\d{2})? ?(?:am|pm)\b|\bqueue[ds]?\b/i);
    });
  });
});

describe("without a series", () => {
  it("still plans every day, and says what's missing", () => {
    for (const { name, voice } of CREATORS) {
      const { entries, notes } = plan({ voice, series: [] }, { weeks: 4, postsPerWeek: 5 });
      expect(entries, name).toHaveLength(20);
      expect(entries.every((entry) => entry.series === null), name).toBe(true);
      expect(new Set(entries.map((entry) => fold(entry.title))).size, name).toBe(20);
      expect(notes.join(" "), name).toMatch(/no series behind this yet/i);
    }
  });

  it("ignores a series with nothing in it", () => {
    const empty = { ...maya.series[0]!, name: "...", episodes: ["", "!!!"] };
    expect(plan({ voice: maya.voice, series: [empty] }).entries.every((entry) => entry.series === null)).toBe(true);
  });

  it("carries on when a show runs out of episodes", () => {
    const short = { ...maya.series[0]!, episodes: maya.series[0]!.episodes.slice(0, 1) };
    const { entries } = plan({ voice: maya.voice, series: [short] }, { weeks: 4, postsPerWeek: 3 });
    expect(entries).toHaveLength(12);
    expect(new Set(entries.map((entry) => fold(entry.title))).size).toBe(12);
  });
});

describe("the words", () => {
  it("has no stock phrases, and keeps Maya's phrases to Maya", () => {
    everyPlan(({ entries, notes }, { name, voice }, _input, where) => {
      for (const text of [...entries.flatMap((entry) => [entry.title, entry.hook, entry.note]), ...notes]) {
        expect(findTells(text, voice).map((flag) => flag.text), `${where} -> ${text}`).toEqual([]);
        if (name !== "maya") expect(text, where).not.toMatch(/okay, so|here's the thing|fact or hype|\bhype\b/i);
        for (const slot of findSlots(text)) expect(slot.label).toBe(slot.label.toLowerCase());
      }
    });
  });

  it("only uses numbers the creator gave it", () => {
    const digits = (text: string) => text.match(/\d+/g) ?? [];
    everyPlan(({ entries }, { voice, series }, _input, where) => {
      const known = new Set(digits(JSON.stringify([voice, series])));
      for (const { title, hook } of entries) expect(digits(`${title} ${hook}`).filter((number) => !known.has(number)), `${where} -> ${hook}`).toEqual([]);
    });
  });

  it("gives a different plan on another take, and the same plan for the same take", () => {
    for (const one of CREATORS) {
      const titles = TAKES.map((variant) => plan(one, { postsPerWeek: 5, variant }).entries.map((entry) => entry.title));
      for (const [a, b] of [[0, 1], [1, 2], [0, 2]] as const) {
        const kept = titles[a]!.filter((title, at) => titles[b]![at] === title);
        expect(kept.length, `${one.name}, takes ${a} and ${b}: ${kept.join(" / ")}`).toBeLessThanOrEqual(3);
      }
      expect(plan(one, { variant: 1 })).toEqual(plan(one, { variant: 1 }));
    }
  });
});

describe("whatever gets pasted in", () => {
  it.each(Object.entries(HARD_TEXTS))("copes with %s everywhere", (_, text) => {
    const odd = cloneVoice({ creator: { name: text, handle: text }, transcripts: [{ id: "odd", title: text, text }] });
    const base = maya.series[0]!;
    const strange: SeriesIdea[] = [{ ...base, name: text, hook: text, premise: text, recipe: [text], episodes: [text, `${text} two`] }, base];
    for (const voice of [maya.voice, odd]) {
      for (const series of [strange, findSeries({ voice: odd, transcripts: [{ id: "odd", title: text, text }] }).ideas]) {
        const { entries } = plan({ voice, series }, { weeks: 2, postsPerWeek: 4, startDate: text });
        expect(entries).toHaveLength(8);
        expect(entries.every((entry) => entry.title.trim() !== "" && entry.hook.trim() !== "")).toBe(true);
      }
    }
  });
});
