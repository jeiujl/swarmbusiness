import { readMaterial, type Material } from "../brief/material";
import { clamp, countWords, draftId, findSlots } from "../text";
import type { CalendarEntry, CalendarFormat, CalendarGoal, CalendarInput, CalendarPlan, SeriesIdea, SkillId } from "../types";
import { FALLBACK_START, parseDay, planDays, sayDate, type PlannedDay } from "./calendar/dates";
import { episodeOfHook, hooksFor } from "./calendar/hooks";
import { formatsFor, goalsFor, isGoal, shareGoals } from "./calendar/mix";
import { noteForEpisode, noteForOneOff, planNotes } from "./calendar/notes";
import { asksFor, episodesToSpare, keyOf, promptsFor, questionsFor, subjectOf, votesFrom, type OneOff } from "./calendar/oneoffs";

/** Two shows are plenty to start in a fortnight, three in a month. */
const mostSeries = (weeks: number) => (weeks >= 4 ? 3 : 2);
/** Which show goes in each series place of the week, so one never lands on two days running. */
const TURNS: Record<number, readonly (number | null)[]> = { 1: [0, null, 0, null], 2: [0, 1, 0, 1], 3: [0, 1, 2, 1] };

const whole = (value: number, low: number, high: number) => clamp(Number.isFinite(value) ? Math.round(value) : low, low, high);

const LONGEST_TITLE = 160;

/** Leaves out anything without a word in it, and anything said twice. */
function tidied(series: readonly SeriesIdea[]): SeriesIdea[] {
  const isSayable = (text: string) => countWords(text) > 0 && text.length <= LONGEST_TITLE;
  const once = <T>(items: readonly T[], key: (item: T) => string) => [...new Map(items.map((item): [string, T] => [key(item), item])).values()];
  const usable = series.filter((idea) => isSayable(idea.name)).map((idea) => ({ ...idea, episodes: once(idea.episodes.filter(isSayable), subjectOf) }));
  return once(usable.filter((idea) => idea.episodes.length > 0), (idea) => keyOf(idea.name));
}

/** Another take brings other shows to the front and starts further down their episodes. */
function chooseSeries(series: readonly SeriesIdea[], weeks: number, take: number): SeriesIdea[] {
  const [best, ...rest] = series;
  if (!best) return [];
  const shift = rest.length > 0 ? take % rest.length : 0;
  return [best, ...rest.slice(shift), ...rest.slice(0, shift)].slice(0, mostSeries(weeks));
}

/** Every other post belongs to a series, on the same day each week. The ones between are one-offs. */
function placesFor(chosen: readonly SeriesIdea[], perWeek: number): (SeriesIdea | null)[] {
  const turns = TURNS[chosen.length] ?? [];
  return Array.from({ length: perWeek }, (_, place) => (place % 2 === 0 ? (chosen[turns[place / 2] ?? -1] ?? null) : null));
}

const NEXT_SKILL: Record<CalendarFormat, SkillId> = { reel: "reel-scriptwriter", carousel: "carousel-architect", story: "hook-scorer", photo: "hook-scorer" };

interface Slot extends PlannedDay {
  idea: SeriesIdea | null;
  /** From 0, within its series. */
  episode: number | null;
  goal: CalendarGoal;
  format: CalendarFormat;
}

function slotsFor(days: readonly PlannedDay[], places: readonly (SeriesIdea | null)[], goals: readonly (readonly CalendarGoal[])[], focus: CalendarGoal): Slot[] {
  const aired = new Map<string, number>();
  return goals.flatMap((weekGoals, week) => {
    const shared = shareGoals(weekGoals, places);
    const planned = places.map((idea, place) => {
      const episode = idea ? (aired.get(idea.id) ?? 0) : null;
      if (idea) aired.set(idea.id, episode! + 1);
      return { idea, episode, goal: shared[place]! };
    });
    const formats = formatsFor(planned, places.length, focus);
    return planned.map((post, place) => ({ ...days[week * places.length + place]!, ...post, format: formats[place]! }));
  });
}

const firstWord = (text: string) => keyOf(text).split(" ")[0] ?? "";

/** Hands out titles and first lines so nothing turns up twice and no two in a row open on the same word. */
function createLineup() {
  const subjects = new Set<string>();
  const hooks: string[] = [];
  let lastWord = "";
  /** "This app says it writes your invoices" is the same line with or without "Okay, so" in front. */
  const isSaid = (line: string) => hooks.some((hook) => hook.includes(keyOf(line)) || keyOf(line).includes(hook));
  return {
    has: (title: string) => subjects.has(subjectOf(title)),
    reserve: (title: string) => subjects.add(subjectOf(title)),
    /** At least one of these lines opens on a different word from the post before. */
    canFollow: (lines: readonly string[]) => lines.some((line) => firstWord(line) !== lastWord),
    /** The first line in the list that's still fresh, starting from a different one each turn. */
    add(title: string, lines: readonly string[], turn = 0): string {
      const turned = lines.map((_, at) => lines[(at + turn) % lines.length]!);
      const fresh = turned.filter((line) => !isSaid(line));
      const options = fresh.length > 0 ? fresh : turned;
      const hook = options.find((line) => firstWord(line) !== lastWord) ?? options[0]!;
      subjects.add(subjectOf(title));
      hooks.push(keyOf(hook));
      lastWord = firstWord(hook);
      return hook;
    },
  };
}

/** The episode with the series' best line goes first. Another take starts further down the list. */
function runningOrder(idea: SeriesIdea, take: number): string[] {
  const lead = episodeOfHook(idea);
  const order = lead ? [lead, ...idea.episodes.filter((title) => title !== lead)] : idea.episodes;
  return turned(order, take * 3);
}

/** Two shows can hold the same episode in different words. Whichever show comes first gets to make it. */
function runningOrders(chosen: readonly SeriesIdea[], timesOn: (idea: SeriesIdea) => number, take: number): Map<string, string[]> {
  const made = new Set<string>();
  return new Map(
    chosen.map((idea) => {
      const order = runningOrder(idea, take).filter((title) => !made.has(subjectOf(title)));
      for (const title of order.slice(0, timesOn(idea))) made.add(subjectOf(title));
      return [idea.id, order];
    }),
  );
}

/** Votes among the questions, so the people watching decide something real now and then. */
function communityQueue(votes: readonly OneOff[], questions: readonly OneOff[], take: number): OneOff[] {
  const turned = [...questions.slice(take * 2), ...questions.slice(0, take * 2)];
  const [first, ...later] = votes;
  const start = take === 0 && first ? [first] : [];
  const rest = take === 0 ? later : votes;
  return [...start, ...turned.flatMap((question, at) => (at % 2 === 1 && rest[(at - 1) / 2] ? [question, rest[(at - 1) / 2]!] : [question]))];
}

export function planCalendar(input: CalendarInput): CalendarPlan {
  const weeks = whole(input.weeks, 2, 4);
  const perWeek = whole(input.postsPerWeek, 2, 7);
  const take = Math.abs(Math.trunc(input.variant ?? 0)) % 3;
  // A saved workspace can hold anything.
  const focus = isGoal(input.focus) ? input.focus : "reach";
  const start = parseDay(input.startDate);
  const m = readMaterial({ topic: "" }, input.voice);

  const series = tidied(input.series);
  const chosen = chooseSeries(series, weeks, take);
  const places = placesFor(chosen, perWeek);
  const days = planDays(start ?? parseDay(FALLBACK_START)!, weeks, perWeek);
  const slots = slotsFor(days, places, goalsFor(focus, perWeek, weeks), focus);
  const entries = fill(slots, chosen, series, m, take);

  return {
    id: draftId("calendar", entries.map((entry) => entry.id).join(" ")),
    entries,
    formats: tally(entries.map((entry) => entry.format)),
    goals: tally(entries.map((entry) => entry.goal)),
    notes: planNotes(entries, chosen, focus, start === null ? input.startDate : null),
  };
}

function tally<K extends string>(items: readonly K[]): Partial<Record<K, number>> {
  const counts: Partial<Record<K, number>> = {};
  for (const item of items) counts[item] = (counts[item] ?? 0) + 1;
  return counts;
}

function fill(slots: readonly Slot[], chosen: readonly SeriesIdea[], all: readonly SeriesIdea[], m: Material, take: number): CalendarEntry[] {
  const lineup = createLineup();
  const aired = (idea: SeriesIdea) => slots.filter((slot) => slot.idea?.id === idea.id).length;
  const orders = runningOrders(chosen, aired, take);
  for (const slot of slots) if (slot.idea) lineup.reserve(titleOf(slot.idea, slot.episode!, orders));

  // What the votes offer is what the shows would do next, so the answer changes something.
  const nextUp = chosen.flatMap((idea) => orders.get(idea.id)!.slice(aired(idea)));
  const spare = episodesToSpare(all.filter((idea) => !chosen.includes(idea)), m);
  const votes = votesFrom(nextUp.length >= 2 ? nextUp : spare.slice(-8).map((item) => item.title), m);
  const queues: Record<CalendarGoal, OneOff[]> = {
    community: communityQueue(votes, questionsFor(m), take),
    leads: turned(asksFor(m), take),
    reach: [],
    trust: [],
  };
  const toMake = [...turned(spare, take * 2), ...turned(promptsFor(m), take * 5)];
  const next = (goal: CalendarGoal): OneOff => {
    for (const queue of [queues[goal], toMake]) {
      const open = queue.filter((item) => !lineup.has(item.title));
      const item = open.find(({ hooks }) => lineup.canFollow(hooks)) ?? open[0];
      if (item) return item;
    }
    return { title: `One more for ${goal}`, hooks: ["[what you want to say]"], kind: "prompt" };
  };

  const entries: CalendarEntry[] = [];
  const reused = new Set<string>();
  slots.forEach((slot, at) => {
    const { idea, episode, date, weekday, week, goal, format } = slot;
    const nextSkill = goal === "leads" && format !== "reel" ? "cta-bridge-builder" : NEXT_SKILL[format];
    const push = (title: string, hook: string, note: string) =>
      entries.push({ id: draftId(`day-${date}`, `${title} ${hook}`), date, weekday, week, format, goal, series: idea?.name ?? null, title, hook, nextSkill, note });

    if (idea) {
      const title = titleOf(idea, episode!, orders);
      const comingUp = orders.get(idea.id)![episode! + 1] ?? null;
      const lines = idea.episodes.includes(title) ? hooksFor(title, idea, m, episode === 0) : [`[what episode ${episode! + 1} of ${keyOf(idea.name).slice(0, 30).trim()} is about]`];
      // A question is its own best first line. Anything else gets a different way in each week.
      const isSettled = episode === 0 || title === episodeOfHook(idea) || /\?$/.test(title);
      const hook = lineup.add(title, lines, isSettled ? 0 : episode! + take);
      return push(title, hook, noteForEpisode(idea, episode!, format, goal, comingUp));
    }
    // Last week's reel makes this week's slides, which is a post for almost no work.
    // A question is already its own first line, so asking it again on slides adds nothing.
    const isReusable = (entry: CalendarEntry) => entry.format === "reel" && !reused.has(entry.id) && !/\?$/.test(entry.title) && findSlots(entry.hook).length === 0;
    const source = format === "carousel" ? entries.find((entry) => entry.week === week - 1 && isReusable(entry)) : undefined;
    if (source) {
      reused.add(source.id);
      const from = chosen.find((item) => item.name === source.series) ?? null;
      const hook = lineup.add(`On slides: ${source.title}`, hooksFor(source.title, from, m), 1);
      return push(`On slides: ${source.title}`, hook, `Same facts as the reel for ${sayDate(source.date)}, so there's nothing new to film.`);
    }
    const item = next(goal);
    push(item.title, lineup.add(item.title, item.hooks), noteForOneOff(item.kind, format, at));
  });
  return entries;
}

function turned<T>(items: readonly T[], by: number): T[] {
  const shift = items.length > 0 ? by % items.length : 0;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

function titleOf(idea: SeriesIdea, episode: number, orders: ReadonlyMap<string, readonly string[]>): string {
  return orders.get(idea.id)?.[episode] ?? `${idea.name}, part ${episode + 1}`;
}
