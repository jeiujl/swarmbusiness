import { FUNCTION_WORDS } from "../../lexicons/words";
import type { VoiceHabit } from "../../types";
import { isCommand, withoutLeadIns, type Corpus, type SpokenDoc, type SpokenLine } from "./corpus";
import type { Joke } from "./humor";

const LABELS: Record<VoiceHabit["id"], string> = {
  echo: "Says the key word again on its own",
  "either-or": "Lands on a two-way question",
  comparison: "Reaches for a likeness you don't see coming",
  command: "Tells you what to do",
  confession: "Owns up to their own mistakes",
  question: "Stops to ask you something",
};

interface Sighting {
  doc: number;
  example: string;
  /** Lower is a better example. */
  rank: number;
}

const said = (line: SpokenLine) => line.words.map((word) => word.key).join(" ");

const CONFESSION =
  /\b(?:i|we) (?:once |just |also |then |only |even |totally |completely |accidentally |literally )?(?:walked off|forgot|burnt|burned|messed up|ruined|flooded|dropped|broke|killed|got it wrong|got that wrong|did it wrong|did it all wrong|missed a|was wrong|were wrong|failed|panicked|cried|regret|regretted|wasted|should have|shouldn't have|used to think|used to believe|had no idea|didn't know)\b|\bmy (?:own )?(?:mistake|fault|bad)\b|\bconfession\b/;

/** "One prompt. One." or, without full stops, "it's water it's always water". */
function echoes(doc: SpokenDoc, line: SpokenLine, previous: SpokenLine | undefined): string | null {
  if (!previous || line.question) return null;
  const now = withoutLeadIns(line);
  const limit = doc.punctuated ? 3 : 4;
  if (now.length === 0 || now.length > limit) return null;
  const before = new Set(previous.words.map((word) => word.key));
  const telling = now.filter((word) => !FUNCTION_WORDS.has(word.key) || word.key === "one");
  if (telling.length === 0 || !telling.some((word) => before.has(word.key))) return null;
  if (!doc.punctuated && now[0]!.key !== withoutLeadIns(previous)[0]?.key) return null;
  // Quote enough of the line before for the echo to be heard.
  const from = previous.words[Math.max(0, previous.words.length - 7)]!;
  return doc.text.slice(from.start, line.end);
}

/** Questions the creator asks, not ones they quote from somebody else. */
function asksViewer(doc: SpokenDoc, line: SpokenLine): boolean {
  if (!line.question) return false;
  const quoted = /["\u201C]/.test(doc.text.slice(line.start, line.end));
  return !quoted;
}

export function findHabits(corpus: Corpus, jokes: readonly Joke[]): VoiceHabit[] {
  if (!corpus.isEnglish) return [];
  const seen: Record<VoiceHabit["id"], Sighting[]> = {
    echo: [],
    "either-or": [],
    comparison: [],
    command: [],
    confession: [],
    question: [],
  };

  corpus.docs.forEach((doc, index) => {
    doc.lines.forEach((line, at) => {
      const echo = echoes(doc, line, doc.lines[at - 1]);
      if (echo) seen.echo.push({ doc: index, example: echo, rank: line.words.length });
      if (asksViewer(doc, line)) {
        const twoWay = /\bor\b/.test(said(line)) && line.words.length <= 10;
        seen[twoWay ? "either-or" : "question"].push({ doc: index, example: line.text, rank: line.words.length });
      }
      if (isCommand(line)) {
        const bare = withoutLeadIns(line).length;
        // Three to eight words show the habit best.
        seen.command.push({ doc: index, example: line.text, rank: bare < 3 ? 20 : Math.abs(bare - 4) });
      }
      if (CONFESSION.test(said(line))) seen.confession.push({ doc: index, example: line.text, rank: line.words.length });
    });
  });
  for (const joke of jokes) {
    if (joke.kind === "comparison") seen.comparison.push({ doc: joke.doc, example: joke.text, rank: joke.text.length });
  }

  return (Object.keys(seen) as VoiceHabit["id"][])
    .map((id) => ({ id, sightings: seen[id] }))
    .filter(({ sightings }) => sightings.length > 0)
    .map(({ id, sightings }) => ({
      id,
      label: LABELS[id],
      example: [...sightings].sort((a, b) => a.rank - b.rank)[0]!.example,
      transcripts: new Set(sightings.map((sighting) => sighting.doc)).size,
      total: sightings.length,
    }))
    .sort((a, b) => b.transcripts - a.transcripts || b.total - a.total)
    .map(({ id, label, example, transcripts }) => ({ id, label, example, transcripts }));
}
