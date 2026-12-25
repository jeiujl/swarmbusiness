import type { CalendarEntry, CalendarFormat, CalendarGoal, SeriesIdea } from "../../types";
import { findSlots, plural, stop } from "../../text";
import { spellNumber } from "../../brief";
import { sayDate } from "./dates";
import { COMFORTABLE, loadOf } from "./mix";
import type { OneOff } from "./oneoffs";

/** What each post needs, and the things worth hearing before the first one gets made. */

const inTurn = (lines: readonly string[], at: number) => lines[at % lines.length]!;

/** "the step people skip", from the shape the series was given. Steps with a catchphrase in them are about words, not work. */
function hardPart(idea: SeriesIdea, episode: number): string | null {
  const steps = idea.recipe.filter((step) => !/["\u201C]/.test(step) && step.split(" ").length > 2);
  const step = steps[episode % Math.max(1, steps.length)];
  return step ? step.charAt(0).toLowerCase() + step.slice(1) : null;
}

export function noteForEpisode(idea: SeriesIdea, episode: number, format: CalendarFormat, goal: CalendarGoal, next: string | null): string {
  const which = `Episode ${episode + 1}`;
  if (goal === "leads") return `${which}. One ask at the end, and it's the only ask this week.`;
  if (episode === 0) return next ? `${which}. Say the name of the series, and finish by naming the next one: ${stop(next)}` : `${which}. Say the name of the series out loud.`;
  if (format === "carousel") return `${which}, on slides. One point a slide, and the last one says what to do with it.`;
  if (format === "photo") return `${which}, as a photo. The story goes in the caption.`;
  if (goal === "community") return `${which}. Finish on a question, and answer the replies yourself.`;
  const part = hardPart(idea, episode);
  return part ? `${which}. Give the most time to this bit: ${part}.` : `${which}. Same shape as the last one.`;
}

const ONE_OFF_NOTES: Record<OneOff["kind"], readonly string[]> = {
  episode: [
    "It has to make sense to somebody who's never seen you.",
    "No introduction. Start on the line.",
    "Good one to film on a tired day: one take, one idea.",
    "Keep it to a single point. The rest is another post.",
  ],
  vote: ["Two photos and a poll. Film whichever wins and keep the other for later."],
  question: [
    "A question box. Answer a few by hand and keep the best one for a reel.",
    "Read every answer before you film the next one.",
    "Reply to people in your own words. That's the whole point of this one.",
    "Screenshot the good answers. They're next month's ideas.",
  ],
  ask: ["One photo, one ask. Nothing to offer yet? Swap it for another one-off."],
  prompt: ["Fill the gap first. If nothing comes to mind, leave the day empty.", "Only you know this one. Say it the way you'd tell a friend.", "One true detail is enough to carry it."],
};
const SAVED = ["Make it the one they keep: steps, amounts, or a list to tick off.", "Everything somebody needs to do it without you there."];
const SHOWN = ["One clear photo. The useful part goes in the caption.", "A photo you've already got will do."];

export function noteForOneOff(kind: OneOff["kind"], format: CalendarFormat, at: number): string {
  if (kind === "episode" && format === "carousel") return inTurn(SAVED, at);
  if (kind === "episode" && format === "photo") return inTurn(SHOWN, at);
  return inTurn(ONE_OFF_NOTES[kind], at);
}

/* ---------------------------- About the whole plan --------------------- */

function aboutLoad(entries: readonly CalendarEntry[]): string {
  const weeks = [...new Set(entries.map((entry) => entry.week))];
  const loads = weeks.map((week) => loadOf(entries.filter((entry) => entry.week === week).map((entry) => entry.format)));
  const most = Math.max(...loads);
  const counting = "counting 3 for a reel, 2 for a carousel and 1 for a story or a photo";
  if (most <= COMFORTABLE) return `The fullest week comes to ${most}, ${counting}. About ${COMFORTABLE} is what one person can keep up with, so there's ${most === COMFORTABLE ? "no room for extras" : "a little room"}.`;
  const heavy = loads.filter((load) => load > COMFORTABLE).length;
  const which = heavy === weeks.length ? "Every week goes" : `${plural(heavy, "week goes", "weeks go")}`;
  return `${which} over what one person can keep up with: up to ${most}, ${counting}, and about ${COMFORTABLE} is comfortable. When a week gets away from you, drop the one-offs first.`;
}

function aboutFilming(entries: readonly CalendarEntry[]): string | null {
  const reels = entries.filter((entry) => entry.format === "reel");
  const perWeek = Math.max(0, ...[...new Set(reels.map((entry) => entry.week))].map((week) => reels.filter((entry) => entry.week === week).length));
  if (perWeek < 2) return "One filming session a week covers this. Do it a few days ahead, so a bad day doesn't cost you a post.";
  return `Film each week's ${spellNumber(String(perWeek))} reels in one session, a few days ahead. Setting up is most of the work.`;
}

function aboutSeries(chosen: readonly SeriesIdea[]): string | null {
  if (chosen.length === 0) return "There's no series behind this yet, so every post stands alone. Whichever one people reply to most is your first series.";
  const shaky = chosen.find((idea) => idea.evidence.length < 2);
  return shaky ? `"${shaky.name}" rests on one line you said once. If it feels forced after two episodes, drop it.` : null;
}

export function planNotes(entries: readonly CalendarEntry[], chosen: readonly SeriesIdea[], focus: CalendarGoal, badDate: string | null): string[] {
  const gaps = entries.filter((entry) => findSlots(entry.hook).length > 0).length;
  return [
    badDate !== null && `I couldn't read ${badDate.trim() ? `"${badDate.trim().slice(0, 30)}"` : "an empty box"} as a date, so this starts on ${sayDate(entries[0]!.date)}. Change it and every day moves with it.`,
    aboutLoad(entries),
    aboutFilming(entries),
    aboutSeries(chosen),
    focus === "leads" && "Only one post a week asks for anything. The others are why anybody would say yes.",
    gaps > 0 && `${gaps === 1 ? "One post has a gap" : `${plural(gaps, "post")} have gaps`} only you can fill. An empty day is better than a filler post.`,
    "Cross out the days you can't film before you start. I don't know your week, and nothing here goes out by itself.",
  ].filter((note): note is string => !!note);
}
