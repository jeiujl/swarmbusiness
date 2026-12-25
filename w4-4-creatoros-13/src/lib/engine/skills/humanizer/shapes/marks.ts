import { EM_DASH_WORDS_PER_USE } from "../../../rubrics";
import { countWords } from "../../../text";
import { emoji, firstAfter, touches } from "../read";
import { look, type Shape } from "./shape";

/** Dashes every other line, and emoji standing in for bullets and full stops. */

/** Joins two halves of a line. "— flour" is a bullet, "— Joe" is a signature and "| – |" is an empty cell. */
function joinsWords(flat: string, at: number): boolean {
  const left = /([^\s])[^\S\n]*$/.exec(flat.slice(Math.max(0, at - 12), at))?.[1] ?? "";
  const right = /^[^\S\n]*([^\s])/.exec(flat.slice(at + 1, at + 13))?.[1] ?? "";
  return /[^|<>=+\-\u2014\u2013*\u2022]/.test(left) && /[^|<>=+\-\u2014\u2013]/.test(right);
}

/** A dash with another one close by. One on its own is just a dash. */
export const emDashes: Shape = (reading) => {
  // A spaced en dash does the same job as an em dash. "9\u201317" doesn't.
  const dashes = [...reading.flat.matchAll(/\u2014|[^\S\n]\u2013(?=[^\S\n])/g)]
    .map((match) => match.index + match[0].length - 1)
    .filter((at) => !touches(reading.held, at, at + 1) && joinsWords(reading.flat, at));
  if (dashes.length < 2) return [];
  const places = dashes.map((at) => firstAfter(reading.words, at));
  const near = (index: number) => Math.abs((places[index + 1] ?? Infinity) - places[index]!) < EM_DASH_WORDS_PER_USE || places[index]! - (places[index - 1] ?? -Infinity) < EM_DASH_WORDS_PER_USE;
  const reason = `${dashes.length} dashes in ${countWords(reading.text)} words. One is plenty.`;
  return dashes.flatMap((at, index) => (near(index) ? [{ ...look("em-dash", "em-dash", "mild", reason), start: at, end: at + 1, edits: [] }] : []));
};

const BULLET = emoji("^([ \\t]*)", "[ \\t]*(?=\\S)", "gmu");
const TRAILING = emoji("([.!?\\u2026]?)[ \\t]*", "+(?=[ \\t]*(?:$|\\n))", "gu");
const KEYCAP = /^([0-9])\uFE0F?\u20E3$/;

/** An emoji in front of every line, or behind every sentence. */
export const emojiMarks: Shape = (reading) => {
  const { text } = reading;
  const bullets = [...text.matchAll(BULLET)].map((match) => ({ start: match.index + match[1]!.length, end: match.index + match[0].length, sign: match[2]! }));
  const isTemplate = bullets.length >= 3 || (bullets.length === 2 && bullets[0]!.sign === bullets[1]!.sign);
  const asBullet = look("emoji-bullets", "emoji-bullets", "mild", "An emoji on every line is a template showing through.");
  const found = isTemplate
    ? bullets.map(({ start, end, sign }) => {
        const digit = KEYCAP.exec(sign)?.[1];
        return { ...asBullet, start, end: start + sign.length, edits: [{ start, end, text: digit ? `${digit}. ` : "" }] };
      })
    : [];

  const stops = [...text.matchAll(TRAILING)]
    .map((match) => ({ start: match.index + match[1]!.length, end: match.index + match[0].length, stopped: match[1] !== "" }))
    .map((item) => ({ ...item, at: item.start + (/^[ \t]*/.exec(text.slice(item.start, item.end))?.[0].length ?? 0) }))
    .filter((item) => item.at > 0 && !found.some((bullet) => bullet.start === item.at));
  const asStop = look("emoji-stops", "emoji-bullets", "mild", "An emoji where a full stop would do.");
  const everyLine = stops.length >= 3 && stops.length >= reading.sentences.length / 2;
  for (const { start, end, at, stopped } of stops) {
    if (!everyLine && !/\u{1F680}/u.test(text.slice(at, end))) continue;
    const spoken = /[\p{L}\p{N}]$/u.test(text.slice(0, start));
    found.push({ ...asStop, start: at, end, edits: [{ start, end, text: stopped || !spoken ? "" : "." }] });
  }
  return found;
};
