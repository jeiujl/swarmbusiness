import { readSpeaker, type Speaker } from "../../brief/speaker";
import type { SeriesFormatId } from "../../rubrics";
import { countWords, fold } from "../../text";
import type { Transcript, VoiceProfile } from "../../types";
import { phrasePattern, quoteWith, readLines, shorten, type Line, type Quote } from "./quotes";
import type { SubjectKind } from "./subjects";

/**
 * Things a creator already does that could be a series. Each one is found by its
 * shape in the transcripts and brings its own proof.
 */
export type SignalKind =
  | "verdict"
  | "method"
  | "landing"
  | "reveal"
  | "callout"
  | "asked"
  | "mistake"
  | "belief"
  | "price"
  | "tally"
  | "before-after"
  | "checklist"
  | "plain-ask"
  | "plain-belief"
  | "plain-job"
  | "plain-snag";

export interface Signal {
  kind: SignalKind;
  /** Best first. The next one is for when another idea in the report already uses it. */
  formats: readonly SeriesFormatId[];
  /** Words of theirs that could be on the title card. Null when the subject has to name it. */
  title: string | null;
  quotes: Quote[];
  subjects: SubjectKind;
  /** Somebody has asked for this, by the creator's own account. */
  asked: boolean;
  /** For a plain idea: the quote shows them doing it, rather than only sounding like them. */
  shown: boolean;
}

interface Source {
  voice: VoiceProfile;
  speaker: Speaker;
  transcripts: readonly Transcript[];
  lines: readonly Line[];
}

const SHAPES: Record<SignalKind, { subjects: SubjectKind; formats: readonly SeriesFormatId[] }> = {
  verdict: { subjects: "claims", formats: ["verdict"] },
  method: { subjects: "jobs", formats: ["teach-one-thing"] },
  landing: { subjects: "jobs", formats: ["field-test", "teach-one-thing"] },
  reveal: { subjects: "jobs", formats: ["before-after"] },
  callout: { subjects: "jobs", formats: ["field-test", "teach-one-thing"] },
  asked: { subjects: "snags", formats: ["answer-a-comment"] },
  mistake: { subjects: "snags", formats: ["small-fix"] },
  belief: { subjects: "claims", formats: ["myth"] },
  price: { subjects: "jobs", formats: ["field-test", "verdict"] },
  tally: { subjects: "claims", formats: ["diary"] },
  "before-after": { subjects: "jobs", formats: ["before-after"] },
  checklist: { subjects: "jobs", formats: ["teach-one-thing"] },
  "plain-ask": { subjects: "snags", formats: ["answer-a-comment"] },
  "plain-belief": { subjects: "claims", formats: ["myth"] },
  "plain-job": { subjects: "jobs", formats: ["teach-one-thing", "field-test"] },
  "plain-snag": { subjects: "snags", formats: ["small-fix"] },
};

interface Details {
  subjects?: SubjectKind;
  shown?: boolean;
}

function signal(kind: SignalKind, title: string | null, quotes: readonly (Quote | null)[], details: Details = {}): Signal | null {
  const found = quotes.filter((quote): quote is Quote => quote !== null);
  if (found.length === 0) return null;
  return { kind, title, quotes: found, ...SHAPES[kind], asked: kind === "asked", shown: true, ...details };
}

/* ---------------------------- From their set phrases ------------------- */

const SMALL = new Set("a an the and or but of to in on for at by with from".split(" "));

export function titleCase(text: string): string {
  const words = text.replace(/[.,;:!]+$/, "").split(/\s+/);
  return words.map((word, index) => (index > 0 && index < words.length - 1 && SMALL.has(word.toLowerCase()) ? word.toLowerCase() : word.replace(/^(["'(]*)(\p{Ll})/u, (_, lead: string, letter: string) => lead + letter.toUpperCase()))).join(" ");
}

function fromPhrase({ transcripts }: Source, phrase: string, wants: "after" | "before" | "alone"): (Quote | null)[] {
  const pattern = phrasePattern(phrase);
  return transcripts.map((transcript) => quoteWith(transcript, pattern, wants));
}

/** "So what I do is" becomes "What I Do", "What I would encourage you to do is" becomes "What I Would Encourage". */
function methodTitle(text: string): string | null {
  const core = text
    .replace(/^so,? /i, "")
    .replace(/ (?:is|was)$/i, "")
    .replace(/^(what (?:i|we) (?:would|'d) \p{L}+) you to do$/iu, "$1");
  return countWords(core) <= 5 ? titleCase(core) : null;
}

const verdict = (source: Source): Signal | null => {
  const pair = source.speaker.eitherOr;
  if (!pair) return null;
  return signal("verdict", titleCase(pair.text.replace(/^so,? /i, "")), fromPhrase(source, pair.text, "after"));
};

const method = (source: Source): Signal | null => {
  const phrase = source.speaker.method;
  if (!phrase) return null;
  return signal("method", methodTitle(phrase.text), fromPhrase(source, phrase.text, "after"));
};

const landing = (source: Source): Signal | null => {
  const phrase = [...source.speaker.landings].sort((a, b) => countWords(b.text) - countWords(a.text)).find((item) => countWords(item.text) > 1);
  return phrase ? signal("landing", titleCase(phrase.text), fromPhrase(source, phrase.text, "before")) : null;
};

const reveal = (source: Source): Signal | null => {
  const phrase = source.speaker.reveal;
  if (!phrase) return null;
  const isSum = /\b(?:maths?|numbers|sums?)\b/i.test(phrase.text);
  const title = isSum ? phrase.text : phrase.text.replace(/^(?:let's (?:see|look at|find out)|watch) (?=\S)/i, "");
  return signal(isSum ? "price" : "reveal", titleCase(title), fromPhrase(source, phrase.text, "after"));
};

const callout = (source: Source): Signal | null => {
  const said = source.speaker.callout;
  if (!said) return null;
  return signal("callout", titleCase(said), fromPhrase(source, said, "alone"));
};

/* ---------------------------- From what they say ----------------------- */

function linesMatching({ lines }: Source, pattern: RegExp): Line[] {
  return lines.filter((line) => pattern.test(line.text));
}

const asQuotes = (lines: readonly Line[]): Quote[] => lines.map(({ text, transcriptId }) => ({ text: shorten(text), transcriptId }));

const ASKED = /\b((?:everyone|everybody|people|they|you|clients|patients|students|followers|friends)(?: (?:all|always|often))? (?:keeps?|ask|asks|asked)(?: asking)?(?: me)?|i am often asked|i'm often asked|i get asked|i always get asked|a question from)\b/i;

const asked = (source: Source): Signal | null => {
  const found = linesMatching(source, ASKED).filter((line) => !/\bask(?:s|ed)? (?:for|yourself)\b/i.test(line.text));
  const words = ASKED.exec(found[0]?.text ?? "")?.[1]?.replace(/ me$/i, "");
  const isWhole = !!words && countWords(words) >= 3 && !/\bfrom$/i.test(words);
  return signal("asked", isWhole ? titleCase(words) : null, asQuotes(found));
};

const SLIPPED =
  /\b(i (?:walked off|forgot|burnt|burned|ruined|killed|broke|dropped|missed|wasted|messed up|got (?:it|this|that) wrong|did (?:it|this|that) (?:backwards|wrong|twice))(?: \p{L}+)?)\b/iu;

const mistake = (source: Source): Signal | null => {
  const found = linesMatching(source, SLIPPED);
  const words = SLIPPED.exec(found[0]?.text ?? "")?.[1]?.replace(/ (?:and|for|so|but|because|the|a|my|when|in|on|at)$/i, "");
  return signal("mistake", words && countWords(words) <= 5 ? titleCase(words) : null, asQuotes(found));
};

const ARGUES =
  /(?:^you (?:do not|don't) (?:need|have) to|\b(?:(?:packet|label|box|advert|internet|recipe|book) is (?:wrong|lying)|(?:do|does|is|are) not (?:ruin|punishment|a sign|dying|the same|bad|broken|failing)|widespread belief|common myth|isn't (?:true|the problem)|stop (?:boiling|throwing|buying|doing|saying|using)|convinced that)\b)/i;

const belief = (source: Source): Signal | null => {
  const found = linesMatching(source, ARGUES);
  const wrong = source.lines.find((line) => /^the \p{L}+ is (?:wrong|lying)\.?$/iu.test(line.text));
  const widespread = /\ba (widespread belief|common myth)\b/i.exec(found.map((line) => line.text).join(" "))?.[0];
  const quotes = asQuotes(wrong && !found.includes(wrong) ? [wrong, ...found] : found);
  return signal("belief", wrong ? titleCase(wrong.text) : widespread ? titleCase(widespread) : null, quotes);
};

const MONEY = /(?:[£$€]\d|\b(?:\w+ )?(?:pounds?|quid|dollars?|euros?|tenner|fiver)\b)/i;

const price = (source: Source): Signal | null => {
  const found = linesMatching(source, MONEY);
  const counted = source.lines.find((line) => /^i (?:counted|checked|timed it|weighed it|added it up)\.?$/i.test(line.text));
  const bare = found.find((line) => countWords(line.text) <= 3 && !/\b(?:one|this|that)\b/i.test(line.text));
  if (found.length < 2 && !counted) return null;
  return signal("price", counted ? titleCase(counted.text) : bare ? titleCase(bare.text) : null, asQuotes(counted ? [...found.slice(0, 1), counted, ...found.slice(1)] : found));
};

const TALLY = /\b(\p{L}+) number (\d+)\b|\bi(?:'ve| have) (?:tested|tried|read|made|cooked|reviewed|visited|fixed|planted) (\d+) (?:\p{L}+ )?(\p{L}+)s\b/iu;

/** "That's tool number 41 I've tested this year": a count that's still going up is a diary. */
const tally = (source: Source): Signal | null => {
  const found = linesMatching(source, TALLY);
  const [, before, first, second, after] = TALLY.exec(found[0]?.text ?? "") ?? [];
  const thing = (before ?? after ?? "").toLowerCase();
  // An app comes with a promise to log. A house or a loaf is something to show.
  return signal("tally", `${first ?? second} and Counting`, asQuotes(found), { subjects: /^(?:tool|app)$/.test(thing) ? "claims" : "jobs" });
};

const LATER = /\b((?:\w+|\d+) (?:days|weeks|months|years) later)\b/i;

const beforeAfter = (source: Source): Signal | null => {
  const found = linesMatching(source, LATER);
  const words = LATER.exec(found[0]?.text ?? "")?.[1];
  return signal("before-after", words ? titleCase(words) : null, asQuotes(found));
};

const checklist = (source: Source): Signal | null => {
  const found = linesMatching(source, /\b(?:things|questions|checks|steps|rules|signs) (?:i|to) (?:check|ask|look|do|follow|watch)\b/i);
  const before = /\bbefore i ([^.,!?]+)/i.exec(found[0]?.text ?? "")?.[0];
  return signal("checklist", before && countWords(before) <= 6 ? titleCase(before) : null, asQuotes(found));
};

/* ---------------------------- Without a habit to go on ----------------- */

/** What each plain idea leans on: a line that explains, disagrees, shows something or admits something. */
const LEANS_ON: Partial<Record<SignalKind, RegExp>> = {
  "plain-ask": /\b(?:because|that's why|the trick is|the reason|it just|which is why)\b/i,
  "plain-belief": /\b(?:is|are|it's|does|do) not\b|\b(?:isn't|aren't)\b(?! (?:it|they|he|she)\b)|\bwrong\b/i,
  "plain-job": /^(?:use|get|take|put|start|turn|read|click|try|show|keep|pull|save)\b|\b(?:i|we) (?:put|took|made|got|gave|tried|hid|went)\b|^[^.]+, [^.]+, [^.]+\.?$/i,
  "plain-snag": /\b(?:wrong|broke|nothing|worse|still|failed|lost|forgot|split|afraid|problem)\b/i,
};

const plain = (kind: SignalKind) => ({ voice, transcripts, lines }: Source): Signal | null => {
  const isSetPhrase = (text: string) => voice.phrases.some((phrase) => fold(phrase.text) === fold(text));
  const worth = lines.filter((line) => countWords(line.text) <= 24 && !isSetPhrase(line.text));
  const leans = worth.filter((line) => countWords(line.text) >= 3 && LEANS_ON[kind]!.test(line.text));
  const saysSomething = worth.filter((line) => countWords(line.text) >= 5);
  const picked = leans.length > 0 ? leans : saysSomething.length > 0 ? saysSomething : worth;
  const each = transcripts.flatMap(({ id }) => picked.find((line) => line.transcriptId === id) ?? []);
  return signal(kind, null, asQuotes(each), { shown: leans.length > 0 });
};

const FINDERS: readonly ((source: Source) => Signal | null)[] = [
  verdict, landing, method, belief, mistake, asked, callout, reveal, price, tally, beforeAfter, checklist,
  plain("plain-ask"), plain("plain-belief"), plain("plain-job"), plain("plain-snag"),
];

export function findSignals(voice: VoiceProfile, transcripts: readonly Transcript[]): Signal[] {
  const source: Source = { voice, speaker: readSpeaker(voice), transcripts, lines: readLines(transcripts) };
  const found = FINDERS.map((find) => find(source)).filter((item): item is Signal => item !== null);
  const seen = new Set<string>();
  return found.filter(({ kind, title }) => {
    const keys = [kind, ...(title ? [fold(title)] : [])];
    const isNew = keys.every((key) => !seen.has(key));
    keys.forEach((key) => seen.add(key));
    return isNew;
  });
}

export const isPlain = ({ kind }: Pick<Signal, "kind">) => kind.startsWith("plain-");

/** How many different transcripts back it up. */
export function backing({ quotes }: Signal): number {
  return new Set(quotes.map((quote) => quote.transcriptId)).size;
}
