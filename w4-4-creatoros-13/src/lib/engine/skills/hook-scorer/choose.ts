import { readMaterial, type Material } from "../../brief/material";
import { fold, words } from "../../text";
import type { ContentBrief, Score, VoiceProfile } from "../../types";
import { FUNCTION_WORDS } from "../../lexicons/words";
import { LINES, openShapes, sayLine, withOpener, type LineSource } from "./write";

export interface Candidate {
  text: string;
  /** What the finished line reads as, not what it was meant to be. */
  formula: string;
  source: LineSource;
  score: Score;
  /** An open shape that says nothing about this brief. Only used when there is nothing better. */
  spare?: boolean;
}

export type Judge = (text: string) => { formula: string; score: Score };

/** Three takes of three, so nobody sees the same hook twice before asking for a fourth. */
const ENOUGH = 9;
const FORMULAS_IN_A_TAKE = 3;

/** Every line the brief supports, strongest first, topped up with open shapes when it doesn't support many. */
export function draftAll(brief: ContentBrief, voice: VoiceProfile, judge: Judge): { material: Material; pool: Candidate[] } {
  const material = readMaterial(brief, voice);
  const seen = new Set<string>();
  const add = (source: LineSource, text: string | null): Candidate[] => {
    if (!text || seen.has(fold(text))) return [];
    seen.add(fold(text));
    return [{ text, source, ...judge(text) }];
  };
  const strongestFirst = (a: Candidate, b: Candidate) => b.score.total - a.score.total;
  const linesFrom = (from: Material) => LINES.flatMap(([source, line]) => add(source, sayLine(line, from)));
  const about = linesFrom(material);
  // A story and nothing else gives one kind of hook. The topic on its own can fill the other places.
  const hasEnough = new Set(about.map((item) => item.formula)).size >= FORMULAS_IN_A_TAKE;
  const drafted = [...about, ...(hasEnough ? [] : linesFrom(readMaterial({ topic: brief.topic }, voice)))].sort(strongestFirst);
  const spare = openShapes(material)
    .flatMap((text) => add("gap", text))
    .map((item) => ({ ...item, spare: true }))
    .sort(strongestFirst);
  return { material, pool: [...drafted, ...spare.slice(0, Math.max(0, ENOUGH - drafted.length))] };
}

function keyWords(text: string): Set<string> {
  return new Set(words(text.toLowerCase()).filter((word) => !FUNCTION_WORDS.has(word)));
}

/** Two lines about the same thing in the same words are one hook written twice. */
function isEcho(a: Candidate, b: Candidate): boolean {
  const left = keyWords(a.text);
  const right = keyWords(b.text);
  const shared = [...left].filter((word) => right.has(word)).length;
  return shared > 2 && shared >= 0.7 * Math.min(left.size, right.size);
}

/**
 * One take: the strongest lines left, each with its own formula and, as far as
 * the brief allows, its own part of the story.
 */
function pickTake(pool: readonly Candidate[], count: number, used: ReadonlySet<Candidate>): Candidate[] {
  const chosen: Candidate[] = [];
  const rules: readonly ((item: Candidate) => boolean)[] = [
    (item) => !used.has(item) && chosen.every((other) => other.source !== item.source && !isEcho(other, item)),
    (item) => !used.has(item) && chosen.every((other) => !isEcho(other, item)),
    (item) => !used.has(item),
  ];
  while (chosen.length < count) {
    const open = pool.filter((item) => !chosen.includes(item) && chosen.every((other) => other.formula !== item.formula));
    const firstOf = (items: readonly Candidate[]) => rules.map((rule) => items.find(rule)).find(Boolean);
    const aboutThis = open.filter((item) => !item.spare);
    // Nothing fresh left about this brief: bring back the weakest old line, so the winner is still new.
    // It beats an open shape that could be about anything.
    const weakest = aboutThis.findLast((item) => chosen.every((other) => !isEcho(other, item)));
    const next = firstOf(aboutThis) ?? weakest ?? firstOf(open) ?? open.at(-1) ?? pool.find((item) => !chosen.includes(item));
    if (!next) break;
    chosen.push(next);
  }
  return chosen;
}

/** Nobody asks this many times. A number from a damaged save could, and would keep the page busy for hours. */
const MOST_TAKES = 40;

/** Replays the earlier takes first, so take three never repeats take one while there is anything new to say. */
export function chooseTake(pool: readonly Candidate[], count: number, variant: number): Candidate[] {
  const aboutThis = pool.filter((item) => !item.spare);
  const worthRepeating = aboutThis.length > 0 ? aboutThis : pool;
  const used = new Set<Candidate>();
  let take: Candidate[] = [];
  const last = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) % MOST_TAKES : 0;
  for (let at = 0; at <= last; at++) {
    if (worthRepeating.every((item) => used.has(item))) {
      used.clear();
      take.forEach((item) => used.add(item));
    }
    take = pickTake(pool, count, used);
    take.forEach((item) => used.add(item));
  }
  return take;
}

/** Their opener goes on the one hook it helps most. On all three it would be an impression of them. */
export function openOne(take: readonly Candidate[], material: Material, judge: Judge): Candidate[] {
  const opened = take.map((item) => {
    const text = item.source === "gap" ? null : withOpener(item.text, material);
    return text ? { ...item, text, ...judge(text) } : null;
  });
  // Worth it wherever it makes the strongest winner, since that's the line that opens the reel.
  const winner = (at: number) => Math.max(...take.map((item, index) => (index === at ? (opened[at]?.score.total ?? -1) : item.score.total)));
  const gain = (at: number) => (opened[at]?.score.total ?? -100) - take[at]!.score.total;
  const best = take.map((_, at) => at).sort((a, b) => winner(b) - winner(a) || gain(b) - gain(a))[0] ?? -1;
  return take.map((item, index) => (index === best && gain(best) >= 0 ? opened[index]! : item));
}
