import { WORDS_PER_MINUTE } from "../../rubrics";
import { countWords } from "../../text";
import type { BeatRole } from "../../types";
import type { SetPhrase } from "../../brief/speaker";
import { adviceLines, askLines, callbackLines, claimLines, foundLines, stakesLines, storyLines, verdictLines, type About, type Part, type Scene } from "./lines";

/** Puts the parts in the order this creator would tell it, then fits them to the clock. */

function part(role: BeatRole, about: About, rank: number, options: string[]): Part | null {
  return options.length > 0 ? { role, about, rank, options } : null;
}

/** "Here's the thing." goes in front of the line that changes the story. */
function leadWith(phrase: SetPhrase | null, options: string[]): string[] {
  return phrase ? [...options.map((line) => `${phrase.text}. ${line}`), ...options.slice(-1)] : options;
}

export function partsFor(scene: Scene): Part[] {
  const { m, opening, take } = scene;
  const { told } = opening;
  const hook = part("hook", "hook", 0, opening.options);
  const callback = part("turn", "claim", 5, callbackLines(scene));
  const claim = callback ? null : part("setup", "claim", 5, claimLines(scene));
  const did = told.did ? null : part("test", "did", 4, storyLines(scene));
  const found = told.found ? [] : foundLines(scene);
  const stakes = told.stakes ? [] : stakesLines(scene);

  // The stakes either raise the question early or land after the result, and the turn goes on whichever comes last.
  // Someone with a phrase for the turn mostly saves them for it. Someone without mostly gets them out of the way.
  // With the claim still to come, there is no room for them up front.
  const early = claim === null && found.length > 0 && (m.speaker.turn ? take === 1 : take !== 1);
  const raised = m.speaker.turn ? stakes.map((line) => `And ${m.inside(line)}`) : stakes;
  const { turn, reveal } = m.speaker;
  const risk = stakes.length === 0 ? null : early || callback ? part("setup", "stakes", 6, raised) : part("turn", "stakes", 6, leadWith(turn, stakes));
  const turnsHere = !reveal && turn !== null && (risk === null || early);
  // "Let's see what she's hiding" belongs in front of whatever she was hiding.
  const result = turnsHere ? part("turn", "found", 1, leadWith(turn, found)) : part("proof", "found", 1, leadWith(reveal, found));

  const verdict = part("verdict", "verdict", 3, verdictLines(scene));
  const advice = part("takeaway", "advice", 2, adviceLines(scene));
  // A question like "Fact or hype?" comes before the advice. "Done. That's dinner" comes after it.
  const landing = m.speaker.eitherOr ? [verdict, advice] : [advice, verdict];
  const ask = part("cta", "ask", 0, askLines(scene));

  return [hook, claim, ...(early || callback ? [risk, did, result, callback] : [did, result, risk]), ...landing, ask].filter((item): item is Part => item !== null);
}

export function wordBudget(seconds: number): number {
  return Math.floor((seconds * WORDS_PER_MINUTE) / 60);
}

export interface Fitted {
  part: Part;
  text: string;
}

/** The verdict calls out a word from the claim, so it can't stand in a script that never made the claim. */
function makesSense(item: Part, kept: ReadonlySet<Part>, scene: Scene): boolean {
  if (item.about !== "verdict" || !scene.m.speaker.eitherOr) return true;
  return scene.opening.told.claim || [...kept].some((other) => other.about === "claim") || !scene.m.promise;
}

/**
 * Starts with the least it can say, adds beats while they fit, most important
 * first, then lets the lines run longer if there is room. It never pads: when
 * the parts run out the script is shorter than asked.
 */
export function fitTo(seconds: number, parts: readonly Part[], scene: Scene): Fitted[] {
  const budget = wordBudget(seconds);
  const size = (line: string) => countWords(line);
  const chosen = new Map<Part, string>();
  const used = () => [...chosen.values()].reduce((total, line) => total + size(line), 0);
  const byRank = [...parts].sort((a, b) => a.rank - b.rank);

  for (const item of byRank) {
    const shortest = item.options.reduce((best, line) => (size(line) < size(best) ? line : best));
    if (item.rank === 0 || used() + size(shortest) <= budget) chosen.set(item, shortest);
  }
  for (const item of byRank) {
    if (chosen.has(item) && !makesSense(item, new Set(chosen.keys()), scene)) chosen.delete(item);
  }
  for (const item of byRank) {
    const now = chosen.get(item);
    if (now === undefined) continue;
    const longer = item.options.find((line) => used() - size(now) + size(line) <= budget);
    if (longer && size(longer) >= size(now)) chosen.set(item, longer);
  }
  return parts.filter((item) => chosen.has(item)).map((item) => ({ part: item, text: chosen.get(item)! }));
}
