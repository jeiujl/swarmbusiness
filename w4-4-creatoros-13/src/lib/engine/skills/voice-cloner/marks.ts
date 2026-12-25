import { plural } from "../../text";
import type { VoiceMark, VoiceMarkKind } from "../../types";
import type { Audience } from "./audience";
import type { Mocked } from "./avoid";
import type { Corpus } from "./corpus";
import type { FoundFact } from "./facts";
import type { Joke } from "./humor";
import type { FoundPhrase } from "./phrases";

/** When two marks want the same words, the lower number stays. */
const PRIORITY: Record<VoiceMarkKind, number> = {
  fact: 0,
  mocked: 1,
  opener: 2,
  verdict: 3,
  turn: 4,
  closer: 5,
  audience: 6,
  humor: 7,
  aside: 8,
  other: 9,
};

function phraseNote(phrase: FoundPhrase, transcripts: number): string {
  const often = `${phrase.transcripts} of ${transcripts}`;
  const notes: Record<FoundPhrase["role"], string> = {
    opener: `How you open: ${often} start like this.`,
    turn: `Your turn into the point, in ${often}.`,
    verdict: `How you land it, in ${often}.`,
    closer: `How you sign off, in ${often}.`,
    aside: `An aside you come back to, in ${often}.`,
    other: `You say this in ${often}.`,
  };
  return transcripts === 1 ? `You say this ${plural(phrase.count, "time")}.` : notes[phrase.role];
}

export function drawMarks(
  corpus: Corpus,
  found: {
    phrases: readonly FoundPhrase[];
    facts: readonly FoundFact[];
    mocked: readonly Mocked[];
    jokes: readonly Joke[];
    audience: Audience | null;
  },
): VoiceMark[] {
  const idOf = (doc: number) => corpus.docs[doc]!.id;
  const marks: VoiceMark[] = [];

  for (const phrase of found.phrases) {
    for (const place of phrase.places) {
      const doc = corpus.docs[place.doc]!;
      const last = doc.words[place.word + phrase.size - 1]!;
      const asks = phrase.text.endsWith("?") && doc.text[last.end] === "?";
      marks.push({
        transcriptId: doc.id,
        kind: phrase.role,
        start: doc.words[place.word]!.start,
        end: last.end + (asks ? 1 : 0),
        note: phraseNote(phrase, corpus.docs.length),
      });
    }
  }
  for (const fact of found.facts) {
    marks.push({ transcriptId: fact.transcriptId, kind: "fact", start: fact.start, end: fact.end, note: `Safe to repeat: ${fact.text}.` });
  }
  for (const item of found.mocked) {
    marks.push({ transcriptId: idOf(item.doc), kind: "mocked", start: item.start, end: item.end, note: `You're making fun of "${item.term}", so no draft will use it.` });
  }
  for (const joke of found.jokes) {
    marks.push({ transcriptId: idOf(joke.doc), kind: "humor", start: joke.start, end: joke.end, note: "Your kind of joke." });
  }
  if (found.audience) {
    const { doc, start, end, text } = found.audience;
    marks.push({ transcriptId: idOf(doc), kind: "audience", start, end, note: `Who you talk to: ${text}.` });
  }

  const order = new Map(corpus.docs.map((doc, index) => [doc.id, index]));
  const kept: VoiceMark[] = [];
  const taken = new Map(corpus.docs.map((doc) => [doc.id, new Uint8Array(doc.text.length)]));
  for (const mark of [...marks].sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || b.end - b.start - (a.end - a.start))) {
    const letters = taken.get(mark.transcriptId)!;
    if (mark.end <= mark.start || letters.subarray(mark.start, mark.end).includes(1)) continue;
    letters.fill(1, mark.start, mark.end);
    kept.push(mark);
  }
  return kept.sort((a, b) => order.get(a.transcriptId)! - order.get(b.transcriptId)! || a.start - b.start);
}
