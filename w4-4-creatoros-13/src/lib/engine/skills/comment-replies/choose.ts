import { fold, sentences, words } from "../../text";
import type { Pool } from "./manner";

export interface Choice {
  reply: string;
  /** One or two other ways to say it. */
  alternates: string[];
}

/** After this many takes the drafts come round again. */
const TAKES = 6;

/** What has been said so far in one batch, so nobody reads the same reply twice. */
interface Said {
  firstWords: Map<string, number>;
  openings: Set<string>;
  runs: Set<string>;
}

const nothingSaid = (): Said => ({ firstWords: new Map(), openings: new Set(), runs: new Set() });

const opening = (text: string, size: number) => fold(text).split(" ").slice(0, size).join(" ");

const RUN = 4;

/** Every four words in a row, which is about where a reader notices they've seen a line before. */
function runsOf(text: string): string[] {
  return sentences(text).flatMap((sentence) => {
    const all = fold(sentence.text.replace(/\[[^\]]*\]/g, " ")).split(" ").filter(Boolean);
    return all.length < RUN ? [] : all.slice(RUN - 1).map((_, at) => all.slice(at, at + RUN).join(" "));
  });
}

/** Slots are the same in every version, so they don't count as repeating yourself. */
function tellingWords(text: string): Set<string> {
  const plain = text.replace(/\[[^\]]*\]/g, " ").toLowerCase();
  return new Set(words(plain).filter((word) => word.length > 2));
}

/** What is said around the answer. Two people who ask the same thing get the same answer. */
function around(text: string, { fact }: Pool): string {
  const at = fact ? text.toLowerCase().indexOf(fact.toLowerCase()) : -1;
  return at === -1 ? text : `${text.slice(0, at)} ${text.slice(at + fact!.length)}`.trim();
}

/** Share of the shorter text's words that are in the longer one, 0 to 1. */
export function overlap(a: string, b: string): number {
  const [left, right] = [tellingWords(a), tellingWords(b)];
  const smaller = Math.min(left.size, right.size);
  if (smaller === 0) return fold(a) === fold(b) ? 1 : 0;
  return [...left].filter((word) => right.has(word)).length / smaller;
}

/** More than the whole length of a bank, so any fresh line beats one that starts like somebody else's. */
const SAME_OPENING = 400;

function cost(text: string, pool: Pool, said: Said): number {
  const repeats = runsOf(around(text, pool)).some((run) => said.runs.has(run));
  return (
    (said.openings.has(opening(text, 2)) ? SAME_OPENING : 0) + (said.firstWords.get(opening(text, 1)) ?? 0) * 25 + (repeats ? 60 : 0)
  );
}

function remember(text: string, pool: Pool, said: Said) {
  const first = opening(text, 1);
  said.firstWords.set(first, (said.firstWords.get(first) ?? 0) + 1);
  said.openings.add(opening(text, 2));
  for (const run of runsOf(around(text, pool))) said.runs.add(run);
}

/** The best lines come first, so each step down the list costs something. */
const STEP = 6;
const SPARE_COST = 40;
const USED_BEFORE = 1000;

function choose(pool: Pool, said: Said, earlier: ReadonlySet<string>, isClean: (text: string) => boolean): string {
  const ranked = [
    ...pool.own.map((text, index) => ({ text, cost: index * STEP })),
    ...pool.spare.map((text, index) => ({ text, cost: index * STEP + SPARE_COST })),
  ]
    .map((item) => ({ ...item, cost: item.cost + cost(item.text, pool, said) + (earlier.has(item.text) ? USED_BEFORE : 0) }))
    .sort((a, b) => a.cost - b.cost);
  return (ranked.find((item) => isClean(item.text)) ?? ranked[0])?.text ?? "";
}

interface Bar {
  /** Really different means different words, not the same line with one changed. */
  tooAlike: number;
  /** May it use a phrase that somebody else in the batch has already been sent? */
  mayEcho: boolean;
}

const STRICT: Bar = { tooAlike: 0.5, mayEcho: false };
/** In a short line, "your nan" is half the words. When nothing passes the first test, this one lets a few through. */
const RELAXED: Bar = { tooAlike: 0.7, mayEcho: true };

const GAP = /\[[^\]]*\]/;

/** "Twenty five minutes at two hundred" is the same reply as "Twenty five minutes at two hundred. Done." */
const saysLittleElse = (a: string, b: string) => new Set([...tellingWords(a), ...tellingWords(b)]).size < 3;

function otherWays(reply: string, pool: Pool, said: Said, isClean: (text: string) => boolean, bar: Bar): string[] {
  const kept: string[] = [];
  const wanted = Math.max(6, words(reply).length * 0.7);
  const rest = [...new Set([...pool.own, ...pool.spare])].filter((text) => text !== reply);
  // A shorter one first when the reply is long, then the best of the others.
  const shorter = words(reply).length > 9 ? rest.filter((text) => words(text).length <= wanted) : [];
  for (const text of [...shorter, ...rest]) {
    if (kept.length === 2) break;
    const frame = around(text, pool);
    const alike = [reply, ...kept].some((other) => {
      const theirs = around(other, pool);
      const sameAnswer = pool.fact !== undefined || (GAP.test(other) && GAP.test(text));
      if (overlap(theirs, frame) >= bar.tooAlike || (sameAnswer && saysLittleElse(theirs, frame))) return true;
      return !pool.fact && opening(other, 2) === opening(text, 2);
    });
    const heard = !bar.mayEcho && runsOf(frame).some((run) => said.runs.has(run));
    if (alike || heard || !isClean(text)) continue;
    kept.push(text);
    for (const run of runsOf(frame)) said.runs.add(run);
  }
  return kept;
}

function chooseAlternates(reply: string, pool: Pool, said: Said, isClean: (text: string) => boolean): string[] {
  const different = otherWays(reply, pool, said, isClean, STRICT);
  return different.length > 0 ? different : otherWays(reply, pool, said, isClean, RELAXED);
}

/** Everything the others have said, for giving one reply another go. */
function saidByOthers(chosen: readonly string[], pools: readonly (Pool | null)[], except: number): Said {
  const said = nothingSaid();
  chosen.forEach((text, index) => {
    const pool = pools[index];
    if (pool && index !== except) remember(text, pool, said);
  });
  return said;
}

const SECOND_THOUGHTS = 3;

/** The first replies are picked before the last ones exist, so any two that open the same way get another look. */
function reconsider(chosen: string[], pools: readonly (Pool | null)[], earlier: readonly ReadonlySet<string>[], isClean: (text: string) => boolean): string[] {
  const now = [...chosen];
  for (let pass = 0; pass < SECOND_THOUGHTS; pass++) {
    const openings = now.map((text) => opening(text, 2));
    const clashing = openings.flatMap((words, index) => (words && openings.indexOf(words) !== openings.lastIndexOf(words) ? [index] : []));
    if (clashing.length === 0) break;
    for (const index of clashing) now[index] = choose(pools[index]!, saidByOthers(now, pools, index), earlier[index]!, isClean);
  }
  return now;
}

/**
 * Picks one reply per person. No two in a batch open the same way while there is
 * another line to use, and a new take never repeats an earlier one.
 */
export function chooseReplies(
  pools: readonly (Pool | null)[],
  take: number,
  isClean: (text: string) => boolean = () => true,
): (Choice | null)[] {
  const turn = ((Math.trunc(take) % TAKES) + TAKES) % TAKES || 0;
  const earlier = pools.map(() => new Set<string>());
  let chosen: string[] = [];

  for (let round = 0; round <= turn; round++) {
    const said = nothingSaid();
    const first = pools.map((pool, index) => {
      if (!pool) return "";
      const reply = choose(pool, said, earlier[index]!, isClean);
      remember(reply, pool, said);
      return reply;
    });
    chosen = reconsider(first, pools, earlier, isClean);
    chosen.forEach((reply, index) => earlier[index]!.add(reply));
  }
  const said = saidByOthers(chosen, pools, -1);
  return pools.map((pool, index) =>
    pool ? { reply: chosen[index]!, alternates: chooseAlternates(chosen[index]!, pool, said, isClean) } : null,
  );
}
