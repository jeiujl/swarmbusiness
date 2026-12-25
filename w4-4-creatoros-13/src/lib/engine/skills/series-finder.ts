import { readSpeaker } from "../brief/speaker";
import { countWords } from "../text";
import type { CompetitorPost, SeriesIdea, SeriesInput, SeriesReport } from "../types";
import { buildSeries, fitOf } from "./series-finder/build";
import { areaFor, openSubjects } from "./series-finder/episodes";
import { findSignals, isPlain, type Signal } from "./series-finder/signals";
import type { SubjectKind } from "./series-finder/subjects";

const MOST_IDEAS = 5;
/** Plain ideas only fill the gap up to here. Someone with habits of their own doesn't need padding. */
const ENOUGH_IDEAS = 3;
const EPISODES = 8;
const FEWEST_EPISODES = 6;

/** Formats the neighbours already run into the ground, by the words their posts use. */
const WORN_OUT: readonly (readonly [format: string, pattern: RegExp])[] = [
  ["myth", /\bmyths?\b|\bis a lie\b|\bstop believing\b/i],
  ["before-after", /\bbefore and after\b|\btransformation\b|\bglow up\b/i],
  ["teach-one-thing", /\bhow to\b|\bstep by step\b|\btutorial\b/i],
  ["answer-a-comment", /\byou asked\b|\breplying to\b|\bq&a\b/i],
  ["field-test", /\bi tried\b|\bi tested\b/i],
];

function wornOutBy(posts: readonly CompetitorPost[]): Set<string> {
  const crowded = WORN_OUT.filter(([, pattern]) => {
    const count = posts.filter((post) => pattern.test(post.text)).length;
    return count >= 2 && count * 2 >= posts.length;
  });
  return new Set(crowded.map(([format]) => format));
}

/** Their best idea always leads. The ones behind it take turns, so another take brings other company. */
function inTurn(ranked: readonly Signal[], variant: number): Signal[] {
  const [best, ...rest] = ranked;
  if (!best) return [];
  const turn = (signals: readonly Signal[]) => {
    const shift = signals.length > 0 ? variant % signals.length : 0;
    return [...signals.slice(shift), ...signals.slice(0, shift)];
  };
  return [best, ...turn(rest.filter((signal) => !isPlain(signal))), ...turn(rest.filter(isPlain))];
}

/** Finds up to five series a creator could run for months, starting from what they already repeat. */
export function findSeries({ voice, transcripts, competitorPosts = [], variant = 0 }: SeriesInput): SeriesReport {
  const spoken = transcripts.filter((item) => countWords(item.text) >= 4);
  const area = areaFor(voice, spoken);
  if (spoken.length === 0) return { niche: area.label, ideas: [] };

  const open = openSubjects(area, spoken, competitorPosts);
  const wornOut = wornOutBy(competitorPosts);
  const speaker = readSpeaker(voice);
  const take = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) : 0;
  const ranked = findSignals(voice, spoken)
    .map((signal) => ({ signal, fit: fitOf({ signal, voice, speaker, area, inSight: open[signal.subjects].length }) }))
    .sort((a, b) => b.fit - a.fit)
    .map((item) => item.signal);

  // Every subject and every format is used once, so no two series look alike.
  const next: Record<SubjectKind, string[]> = { claims: turned(open.claims, take), jobs: turned(open.jobs, take), snags: turned(open.snags, take) };
  const ideas: SeriesIdea[] = [];
  const add = (signal: Signal) => {
    const left = next[signal.subjects];
    const format = signal.formats.find((item) => ideas.every((idea) => idea.format !== item) && (signal.title !== null || !wornOut.has(item)));
    if (!format || left.length < FEWEST_EPISODES) return;
    const picked = left.splice(0, EPISODES);
    ideas.push(buildSeries({ signal, format, area, voice, speaker, picked, inSight: open[signal.subjects].length, transcripts: spoken.length, posts: competitorPosts, leads: ideas.length === 0 }));
  };
  for (const signal of inTurn(ranked, take)) {
    if (ideas.length < (isPlain(signal) ? ENOUGH_IDEAS : MOST_IDEAS)) add(signal);
  }
  return { niche: area.label, ideas: ideas.sort((a, b) => b.fit - a.fit) };
}

/** Another take starts further down the list. */
function turned(subjects: readonly string[], take: number): string[] {
  const shift = subjects.length > 0 ? (take * 4) % subjects.length : 0;
  return [...subjects.slice(shift), ...subjects.slice(0, shift)];
}
