import type { CalendarFormat, CalendarGoal, SeriesIdea } from "../../types";

/** What each post is for, and what it's made as, kept to an amount one person can make. */

/** A reel is three times the work of a story. Eight is about what one person can keep up with. */
export const LOAD: Record<CalendarFormat, number> = { reel: 3, carousel: 2, story: 1, photo: 1 };
export const COMFORTABLE = 8;
/** Asking for more posts gets lighter ones before it gets a longer week. */
const MOST_LOAD: Record<number, number> = { 2: 6, 3: 8, 4: 8, 5: 10, 6: 11, 7: 12 };

export const loadOf = (formats: readonly CalendarFormat[]) => formats.reduce((total, format) => total + LOAD[format], 0);

/**
 * What the other half of the posts are for, over two weeks. The first two in
 * every list make sure nobody goes a fortnight without being found or spoken to.
 */
const BESIDE: Record<CalendarGoal, readonly CalendarGoal[]> = {
  trust: ["community", "reach", "leads", "reach", "community", "reach", "community"],
  reach: ["community", "trust", "leads", "trust", "community", "trust", "community"],
  community: ["reach", "trust", "leads", "trust", "reach", "trust", "reach"],
  leads: ["reach", "community", "trust", "trust", "trust", "reach", "community", "trust", "trust", "community", "reach", "trust"],
};

export const isGoal = (text: string): text is CalendarGoal => Object.hasOwn(BESIDE, text);

/** Half for the focus. A week never has more than one post that sells, whatever the focus. */
export function goalsFor(focus: CalendarGoal, perWeek: number, weeks: number): CalendarGoal[][] {
  let next = 0;
  return Array.from({ length: weeks }, (_, week) => {
    if (week % 2 === 0) next = 0;
    const half = week % 2 === 0 ? Math.ceil(perWeek / 2) : Math.floor(perWeek / 2);
    const own = focus === "leads" ? 1 : half;
    const beside = BESIDE[focus].slice(next, next + perWeek - own);
    next += perWeek - own;
    return [...Array<CalendarGoal>(own).fill(focus), ...beside];
  });
}

/** What a kind of series is naturally good for, best first. */
const SUITS: Record<string, readonly CalendarGoal[]> = {
  verdict: ["trust", "reach", "leads", "community"],
  "field-test": ["reach", "trust", "community", "leads"],
  "answer-a-comment": ["community", "trust", "reach", "leads"],
  "before-after": ["leads", "trust", "reach", "community"],
  "small-fix": ["trust", "reach", "community", "leads"],
  myth: ["reach", "trust", "community", "leads"],
  diary: ["community", "trust", "reach", "leads"],
  "teach-one-thing": ["trust", "reach", "community", "leads"],
};
const SUITS_ANYTHING: readonly CalendarGoal[] = ["trust", "reach", "community", "leads"];
const ONE_OFF_ORDER: readonly CalendarGoal[] = ["community", "reach", "trust", "leads"];

/** Hands out a week's goals: a series gets what it's good at, and the one-offs take the light ones. */
export function shareGoals(goals: readonly CalendarGoal[], places: readonly (SeriesIdea | null)[]): CalendarGoal[] {
  const left = [...goals];
  const given: (CalendarGoal | undefined)[] = places.map(() => undefined);
  const take = (goal: CalendarGoal | undefined, place: number) => {
    const at = goal ? left.indexOf(goal) : -1;
    if (at === -1 || given[place]) return;
    given[place] = left.splice(at, 1)[0];
  };
  const oneOffs = places.flatMap((idea, place) => (idea ? [] : [place]));

  // The asking comes last in the week, after the posts that earned it.
  if (oneOffs.length > 0) take("leads", oneOffs.at(-1)!);
  places.forEach((idea, place) => idea && SUITS[idea.format]?.[0] === "community" && take("community", place));
  for (const place of oneOffs) take("community", place);
  places.forEach((idea, place) => idea && take((SUITS[idea.format] ?? SUITS_ANYTHING).find((goal) => left.includes(goal)), place));
  for (const place of oneOffs) take(ONE_OFF_ORDER.find((goal) => left.includes(goal)), place);
  return given.map((goal) => goal ?? "trust");
}

export interface Planned {
  goal: CalendarGoal;
  /** Which episode, from 0. Null for a one-off. */
  episode: number | null;
}

const IDEAL: Record<CalendarGoal, CalendarFormat> = { reach: "reel", trust: "carousel", community: "story", leads: "photo" };

/** The first episode is always a reel, so people hear the name. After that, trust can go on slides every other time. */
function firstChoice({ goal, episode }: Planned): CalendarFormat {
  if (episode === null) return IDEAL[goal];
  return goal === "trust" && episode % 2 === 1 ? "carousel" : "reel";
}

const LIGHTER: Record<CalendarGoal, Partial<Record<CalendarFormat, CalendarFormat>>> = {
  reach: { reel: "carousel", carousel: "photo" },
  trust: { reel: "carousel", carousel: "photo" },
  community: { reel: "story", carousel: "story" },
  leads: { reel: "photo", carousel: "photo" },
};

/**
 * What's lost by making a post lighter. New people mostly find you through
 * reels, and a series needs its first episode on camera, so those go last.
 */
function lossOf({ goal, episode }: Planned, format: CalendarFormat): number {
  const isReel = format === "reel";
  if (episode === 0) return isReel ? 6 : 5;
  if (goal === "reach") return (isReel ? 4 : 3) + (episode === null ? 0 : 1);
  return isReel ? 1 : episode === null ? 2 : 4;
}

/** A week with no reel in it is a week nobody new turns up. */
function withOneReel(formats: readonly CalendarFormat[], week: readonly Planned[]): CalendarFormat[] {
  if (formats.includes("reel")) return [...formats];
  const canBeSeen = (post: Planned) => post.goal === "trust" || post.goal === "reach";
  const series = week.findIndex((post) => canBeSeen(post) && post.episode !== null);
  const place = series === -1 ? week.findIndex(canBeSeen) : series;
  return formats.map((format, at) => (at === place ? "reel" : format));
}

/** Makes the week lighter until it fits, starting with whatever loses least by it. */
export function formatsFor(week: readonly Planned[], perWeek: number, focus: CalendarGoal): CalendarFormat[] {
  const formats = withOneReel(week.map(firstChoice), week);
  const fewestReels = focus === "reach" && perWeek >= 4 ? 2 : 1;
  while (loadOf(formats) > MOST_LOAD[perWeek]!) {
    const canLoseReel = formats.filter((format) => format === "reel").length > fewestReels;
    const options = week
      .map((post, place) => ({ place, lighter: LIGHTER[post.goal][formats[place]!], loss: lossOf(post, formats[place]!) }))
      .filter(({ place, lighter }) => lighter && (canLoseReel || formats[place] !== "reel"))
      .sort((a, b) => a.loss - b.loss || b.place - a.place);
    if (options.length === 0) break;
    formats[options[0]!.place] = options[0]!.lighter!;
  }
  return formats;
}
