import { fold } from "../../text";
import type { TellCategory, TellFlag, VoiceProfile } from "../../types";
import { matchWords } from "./match";
import { readDraft, touches, type Reading } from "./read";
import { SHAPES } from "./shapes";
import type { Tell } from "./tell";

/** Every tell in a draft, in order, never overlapping, with the edits that would fix it. */
export function detect(reading: Reading, voice: VoiceProfile | undefined): Tell[] {
  const taken = new Uint8Array(reading.text.length);
  // Shapes come first: "doesn't just elevate" has to be undone as a whole.
  const kept = SHAPES.flatMap((find) => find(reading)).filter(({ start, end }) => {
    if (taken.subarray(start, end).includes(1)) return false;
    taken.fill(1, start, end);
    return true;
  });
  kept.sort((a, b) => a.start - b.start);
  const words = matchWords(reading, voice).filter((tell) => !touches(kept, tell.start, tell.end) && !touches(reading.held, tell.start, tell.end));
  const isTheirs = ownWords(voice);
  return [...kept, ...words].filter((tell) => tell.category === "avoid-list" || !isTheirs(reading.text.slice(tell.start, tell.end))).sort((a, b) => a.start - b.start);
}

/** A stock phrase that is on their list of set phrases is just how they talk. */
function ownWords(voice: VoiceProfile | undefined): (text: string) => boolean {
  const phrases = voice?.phrases.map((phrase) => ` ${fold(phrase.text)} `) ?? [];
  return (text) => {
    const words = fold(text);
    return words !== "" && phrases.some((phrase) => phrase.includes(` ${words} `));
  };
}

/** What the flagged words turn into if nothing else changes. */
function replacementOf(text: string, tell: Tell): string | null {
  const whole = tell.edits.find((edit) => edit.start <= tell.start && edit.end >= tell.end);
  if (whole) return whole.text.trim() || null;
  let out = "";
  let at = tell.start;
  for (const edit of tell.edits) {
    if (edit.start < tell.start || edit.end > tell.end) continue;
    out += text.slice(at, edit.start) + edit.text;
    at = edit.end;
  }
  out += text.slice(at, tell.end);
  return out.trim() || null;
}

export const idFor = (tell: Pick<Tell, "id" | "start">) => `${tell.id}@${tell.start}`;

export function toFlag(text: string, tell: Tell): TellFlag {
  const { start, end, category, severity, reason } = tell;
  const isDash = (category satisfies TellCategory) === "em-dash";
  return { id: idFor(tell), text: text.slice(start, end), start, end, category, severity, reason, replacement: isDash ? "." : replacementOf(text, tell) };
}

/** Every AI tell in a text, in order, never overlapping. The whole product checks itself with this. */
export function findTells(text: string, voice?: VoiceProfile): TellFlag[] {
  return detect(readDraft(text), voice).map((tell) => toFlag(text, tell));
}
