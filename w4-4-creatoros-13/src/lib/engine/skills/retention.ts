import { RETENTION_ISSUES } from "../rubrics";
import { countWords, draftId, sum } from "../text";
import type { RetentionCut, RetentionInput, RetentionLine, RetentionPass, RetentionReport, VoiceProfile } from "../types";
import { askKind } from "./retention/clauses";
import { holdingCurve } from "./retention/curve";
import { editScript, type Draft } from "./retention/edit";
import { explainAll, summarise } from "./retention/explain";
import { findIssues, hasSpark } from "./retention/issues";
import { bare, readScript } from "./retention/script";
import { secondsFor } from "./retention/time";
import type { Speech } from "./retention/trim";

type Place = { text: string; start: number; end: number };

/** Times every line, says what would make somebody leave, and guesses how many are still there. */
function readPass(text: string, lines: readonly Place[], prefix: string, speech: Speech, voice?: VoiceProfile): RetentionPass {
  const said = lines.map((line) => line.text);
  const issues = findIssues(said, speech, voice);
  const sizes = said.map(countWords);
  const holding = holdingCurve(said.map((line, at) => ({ words: sizes[at]!, problems: issues[at]!.length, hasSpark: hasSpark(line) })));
  let spoken = 0;
  const timed = lines.map((line, at): RetentionLine => {
    const startSecond = secondsFor(spoken);
    spoken += sizes[at]!;
    return {
      id: `${prefix}${at + 1}`,
      text: line.text,
      start: line.start,
      end: line.end,
      startSecond,
      endSecond: secondsFor(spoken),
      holding: holding[at]!,
      issues: issues[at]!.map((id) => ({ ...RETENTION_ISSUES.find((issue) => issue.id === id)! })),
    };
  });
  return { text, lines: timed, seconds: secondsFor(spoken), words: spoken, watchThrough: holding.at(-1) ?? 0 };
}

/** One line per beat. A short echo stays beside the line it belongs to. */
function layOut(texts: readonly string[], isPunctuated: boolean): { text: string; lines: Place[] } {
  let text = "";
  const lines = texts.map((line, at) => {
    if (at > 0) text += isPunctuated && countWords(line) <= 3 && !askKind(line) ? " " : "\n";
    const start = text.length;
    text += line;
    return { text: line, start, end: text.length };
  });
  return { text, lines };
}

export function editForRetention({ script: text, voice }: RetentionInput): RetentionReport {
  const script = readScript(text, voice);
  const own = (voice?.phrases ?? []).map((phrase) => bare(phrase.text)).filter((phrase) => phrase.includes(" "));
  const speech: Speech = {
    isPunctuated: script.isPunctuated,
    isOwnPhrase: (said) => own.some((phrase) => `${bare(said)} `.startsWith(`${phrase} `)),
  };
  const before = readPass(text, script.lines, "l", speech, voice);
  const drafts = script.isEnglish ? editScript(script, speech, voice) : [];
  const after = drafts.some((draft) => draft.reasons.length > 0) ? readAfter(drafts, speech, voice) : before;
  // An edit that wouldn't keep anybody longer isn't worth making.
  const helps = after.words < before.words || after.watchThrough > before.watchThrough;
  const kept = helps ? drafts : [];
  const result = helps ? after : before;
  return { id: draftId("retention", text), before, after: result, cuts: listCuts(before, kept), summary: summarise(script, before, result, kept) };
}

function readAfter(drafts: readonly Draft[], speech: Speech, voice?: VoiceProfile): RetentionPass {
  const { text, lines } = layOut(drafts.flatMap((draft) => draft.texts), speech.isPunctuated);
  return readPass(text, lines, "a", speech, voice);
}

function listCuts(before: RetentionPass, edited: readonly Draft[]): RetentionCut[] {
  const drafts = [...edited].sort((a, b) => a.at - b.at);
  const reasons = explainAll(drafts);
  const saved = drafts.map((draft) => countWords(draft.before) - countWords(draft.texts.join(" ")));
  // Saying what "it" is can make a line a word or two longer. The biggest cut pays for it.
  const biggest = saved.indexOf(Math.max(...saved));
  saved[biggest]! += sum(saved.filter((words) => words < 0));
  let left = before.words;
  return drafts.flatMap((draft, at) => {
    const after = draft.texts.join(" ");
    if (after === draft.before && draft.reasons.length === 0) return [];
    const now = left - Math.max(0, saved[at]!);
    const secondsSaved = Math.round((secondsFor(left) - secondsFor(now)) * 10) / 10;
    left = now;
    return [{ lineId: before.lines[draft.at]!.id, before: draft.before, after, reason: reasons[at]!, secondsSaved }];
  });
}
