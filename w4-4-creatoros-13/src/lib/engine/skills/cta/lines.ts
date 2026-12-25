import { readShape } from "../../brief/shape";
import type { Speaker } from "../../brief/speaker";
import { countWords, stop } from "../../text";
import { standsAlone } from "../retention/clauses";
import { figuresOf, keysOf } from "../retention/script";
import { isPlainLine } from "./score";
import { leansOnContext, sentence } from "./wording";

/** Short lines from the content that still land a second time: "The packet is wrong." */
function rate(line: string, place: number): number {
  const keys = keysOf(line);
  const first = keys[0] ?? "";
  let score = place * 2;
  if (keys.some((key) => /^(?:you|your|you're)$/.test(key))) score += 3;
  if (keys.some((key) => /^(?:always|never|nobody|not|don't|wrong|isn't|doesn't|can't|nothing|every)$/.test(key))) score += 3;
  if (leansOnContext(line.replace(/^it\b/i, ""))) score -= 3;
  if (!isPlainLine(line)) score += 2;
  if (/^(?:it|it's)$/.test(first)) score -= 1;
  if (/^(?:they|they're|that|that's|this|he|she|there|which|one)$/.test(first)) score -= 3;
  if (/^(?:i|i'm|i've|we|my)$/.test(first)) score -= 3;
  return score;
}

const CONNECTIVE = /^(?:so|and|but|then|because|like|well|okay|ok|just|only|not|otherwise|also|still)\b,? | (?:though|either|then|anyway)\W*$/i;

export function carryingLines(body: readonly string[], speaker: Speaker): string[] {
  const said = body
    .map((line, at) => ({ text: line.trim(), place: (at + 1) / body.length }))
    .filter(({ text }) => {
      const size = countWords(text);
      const isWhole = standsAlone(text) || readShape(text.charAt(0).toLowerCase() + text.slice(1)).shape === "order";
      const hasLooseQuote = (text.match(/"/g) ?? []).length % 2 === 1;
      const isFlat = isPlainLine(text) && !/\b(?:always|never|nobody|wrong|nothing)\b/i.test(text);
      return size >= 3 && size <= 8 && isWhole && !isFlat && !hasLooseQuote && !/[?:,]/.test(text) && !CONNECTIVE.test(text) && figuresOf(text).length === 0;
    })
    .map((item) => ({ ...item, score: rate(item.text, item.place) }))
    .filter(({ score }) => score >= 3)
    .sort((a, b) => b.score - a.score)
    .map(({ text }) => sentence(text));
  const own = [speaker.signOff?.text, speaker.landings.find((phrase) => countWords(phrase.text) >= 2)?.text];
  return [...new Set([...said.slice(0, 2), ...own.filter((text): text is string => !!text).map(stop), ...said.slice(2, 4)])];
}
