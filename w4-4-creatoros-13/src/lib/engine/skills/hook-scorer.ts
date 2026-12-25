import { isForeign } from "../brief/shape";
import { HOOK_RUBRIC } from "../rubrics";
import { countWords, draftId, fold, normalize, speakingSeconds, sum } from "../text";
import type { Hook, HookInput, HookReport, Score, VoiceProfile } from "../types";
import { bestFix, verdictOn } from "./hook-scorer/advice";
import { CHECKS, evidenceFor, type Finding, type HookCheckId } from "./hook-scorer/checks";
import { chooseTake, draftAll, openOne, type Candidate, type Judge } from "./hook-scorer/choose";
import { classify } from "./hook-scorer/classify";
import { readHook } from "./hook-scorer/read";

/** Scores any opening line. `voice` is optional so competitor hooks can be scored too. */
export function scoreHook(text: string, voice?: VoiceProfile): Score {
  return judgeHook(text, voice).score;
}

/** The opening move a hook uses: an id from `HOOK_FORMULAS`. */
export function classifyHook(text: string): string {
  return classify(readHook(text));
}

function judgeHook(text: string, voice?: VoiceProfile): ReturnType<Judge> {
  const line = readHook(text);
  const evidence = evidenceFor(line, voice);
  const cannotRead = isForeign(line.bare);
  const check = (id: HookCheckId, max: number): Finding => {
    if (cannotRead) return { points: Math.floor(max / 2), note: "This only reads English, so it's half marks either way. Trust your ear." };
    if (line.sentences.length > 0) return CHECKS[id](evidence);
    const isGap = line.gaps.length > 0;
    return { points: 0, note: isGap ? `${line.gaps[0]} is still a gap, and a gap scores nothing.` : "There's nothing to score yet." };
  };
  const lines = HOOK_RUBRIC.map((item) => {
    const checks = item.checks.map(({ id, label, max }) => {
      const { points, note } = check(id, max);
      return { id, label, max, earned: Math.min(points, max), note };
    });
    return { id: item.id, label: item.label, max: item.max, earned: sum(checks.map(({ earned }) => earned)), checks };
  });
  return { formula: evidence.formula, score: { total: sum(lines.map((item) => item.earned)), lines } };
}

/** The same line comes up as a draft, with an opener and in the advice. It only needs reading once. */
function remembering(judge: Judge): Judge {
  const known = new Map<string, ReturnType<Judge>>();
  return (text) => {
    const result = known.get(text) ?? judge(text);
    known.set(text, result);
    return result;
  };
}

const DEFAULT_COUNT = 3;

/** Drafts hooks from the brief, puts the creator's own next to them, and ranks them all by the same rules. */
export function rankHooks({ voice, brief, candidates = [], count = DEFAULT_COUNT, variant = 0 }: HookInput): HookReport {
  const judge = remembering((text) => judgeHook(text, voice));
  const { material, pool } = draftAll(brief, voice, judge);

  const seen = new Set<string>();
  const isNew = (text: string) => {
    const key = fold(text) || text;
    if (!text || seen.has(key)) return false;
    seen.add(key);
    return true;
  };
  const yours = candidates.map(normalize).filter(isNew).map((text): Candidate => ({ text, source: "topic", ...judge(text) }));
  const drafted = openOne(chooseTake(pool, Math.max(0, count), variant), material, judge).filter((item) => isNew(item.text));

  const entries = [
    ...yours.map((item) => ({ ...item, origin: "yours" as const })),
    ...drafted.map((item) => ({ ...item, origin: "drafted" as const })),
  ].sort((a, b) => b.score.total - a.score.total || specifics(b.score) - specifics(a.score) || countWords(a.text) - countWords(b.text));

  const given = new Set<string>();
  const hooks = entries.map((item, index): Hook => ({
    id: draftId("hook", item.text),
    text: item.text,
    origin: item.origin,
    formula: item.formula,
    score: item.score,
    rank: index + 1,
    words: countWords(item.text),
    seconds: speakingSeconds(item.text),
    fix: bestFix(item, pool, material, judge, given),
  }));
  return { hooks, verdict: verdictOn(hooks, material) };
}

/** On a tie the more specific one wins, then the shorter one. */
function specifics(score: Score): number {
  return score.lines.find((line) => line.id === "specificity")?.earned ?? 0;
}
