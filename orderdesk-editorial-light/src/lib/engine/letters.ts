import { inOurs } from "@/lib/names";
import type { EngineResult, Extracted, Span } from "@/lib/types";

/**
 * Letters in another dress: the wide ones of an Asian keyboard, bold ones that a web
 * page borrows from mathematics, "fi" as one sign out of a PDF, an accent written
 * behind its letter, the O of another alphabet. They are made plain before anything
 * is read, and whatever is found is pointed at in the text as they wrote it.
 */

/** One sign at a time, with the accents behind it. A line through a letter is no accent: it strikes the letter out. */
const DRESSED =
  /\ud835[\udc00-\udfff]|[\uff01-\uff5e\ufb00-\ufb06\u2102\u210a-\u2113\u2115\u2119-\u211d\u2124\u2128\u212a\u212c\u212d\u212f-\u2131\u2133\u2134]|[a-z]?[\u0300-\u0333\u0339-\u036f]+/gi;
const ACCENTED = /[\u0300-\u036f]$/;

/** Greek, Cyrillic and Armenian. */
const FOREIGN = /[\u0370-\u058f]/;
const RUN = /[a-z\d\u0370-\u058f]+/gi;

function undressed(sign: string): string {
  if (!ACCENTED.test(sign)) return sign.normalize("NFKC");
  const letter = sign.normalize("NFC");
  return letter.length === 1 && !ACCENTED.test(letter) ? letter : sign.replace(/[\u0300-\u036f]+/, "");
}

/** The O of "QO120" is ours, whichever keyboard it came from. A word of another language stays what it is. */
function inOneAlphabet(text: string): string {
  if (!FOREIGN.test(text)) return text;
  return text.replace(RUN, (run) => (/[a-z\d]/i.test(run) || !FOREIGN.test(inOurs(run)) ? inOurs(run) : run));
}

export interface PlainLetters {
  text: string;
  /** Where in the original a stretch of it stands. */
  whereOf: (span: Span) => Span;
}

export function inPlainLetters(raw: string): PlainLetters {
  if (raw.search(DRESSED) < 0) return { text: inOneAlphabet(raw), whereOf: ({ start, end }) => ({ start, end }) };
  const [starts, ends]: [number[], number[]] = [[], []];
  let text = "";
  let done = 0;
  const add = (written: string, start: number, end: number) => {
    text += written;
    for (let i = 0; i < written.length; i++) {
      starts.push(start);
      ends.push(end);
    }
  };
  const copyTo = (end: number) => {
    for (; done < end; done++) add(raw[done], done, done + 1);
  };
  for (const { 0: sign, index } of raw.matchAll(DRESSED)) {
    copyTo(index);
    done += sign.length;
    add(undressed(sign), index, done);
  }
  copyTo(raw.length);
  const startOf = (at: number) => starts[at] ?? raw.length;
  return { text: inOneAlphabet(text), whereOf: ({ start, end }) => ({ start: startOf(start), end: end > start ? ends[end - 1] : startOf(start) }) };
}

/** What was read, with every position in the text as they wrote it. */
export function asWritten(result: EngineResult, raw: string, { whereOf }: PlainLetters): EngineResult {
  const moved = <T extends Span>(one: T): T => ({ ...one, ...whereOf(one) });
  const quoted = <T extends Span & { text: string }>(one: T): T => {
    const at = moved(one);
    return { ...at, text: raw.slice(at.start, at.end) };
  };
  const field = <T>(one: Extracted<T> | null) => one && { ...one, span: one.span && whereOf(one.span) };
  const { header, lines, ignored, remarks } = result;
  return {
    ...result,
    header: { ...header, po: field(header.po), job: field(header.job), needBy: field(header.needBy), rush: field(header.rush), shipTo: field(header.shipTo) },
    lines: lines.map((line) => ({
      ...line,
      source: { ...quoted(line.source), parts: line.source.parts.map(moved) },
      ...(line.leftOff && { leftOff: quoted(line.leftOff) }),
      ...(line.said && { said: line.said.map(whereOf) }),
    })),
    ignored: ignored.map(moved),
    remarks: remarks.map(moved),
  };
}
