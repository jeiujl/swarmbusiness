import { LEAD_INS, PEOPLE_WORDS } from "../../lexicons/words";
import type { Span, VoiceHumor } from "../../types";
import type { Corpus, SpokenDoc, SpokenLine, SpokenWord } from "./corpus";

/**
 * Jokes are quoted, never described from thin air. Each kind below is a shape
 * that can be pointed at. If none of them turn up, the profile says so.
 */
type JokeKind = "comparison" | "acts-human" | "own-goal" | "undercut" | "nickname" | "playing-up";

export interface Joke extends Span {
  doc: number;
  kind: JokeKind;
  text: string;
}

const STYLE: Record<JokeKind, string> = {
  comparison: "comparisons you don't see coming",
  "acts-human": "things that behave like people",
  "own-goal": "their own mistakes told straight",
  undercut: "a big line with a quiet correction",
  nickname: "silly names for ordinary things",
  "playing-up": "small problems played up",
};

const set = (text: string) => new Set(text.split(/\s+/).filter(Boolean));

/** What people are and do, and things don't. */
const HUMAN_ONLY = set(`
  dramatic committed nope sulk sulks sulking sulked jealous offended shy moody grumpy needy clingy rude smug polite
  begging crying cries cried gossiping judging judges judged panics panicked panicking quits resigned retired hungover
  bored lonely nervous embarrassed proud furious plotting diva flirting fighting arguing whispering screaming laughing
  apologised apologized gaslighting betrayed heartbroken passive-aggressive forgives forgave unforgiving
`);
/** Things nobody expects to meet in a sentence about something else. */
const ODD_THING =
  "museum|circus|zoo|warzone|war zone|crime scene|cement mixer|kitchen counter|spaceship|casserole|vending machine|lawnmower|toaster|dishwasher|washing machine|cactus|goldfish|hamster|pigeon|raccoon|penguin|goat|gremlin|vampire|wizard|superhero|astronaut|pirate|ghost|haunted house|hostage|hostage situation|escape room|obstacle course|jungle|swamp|volcano|tornado|hurricane|cult|courtroom|nightclub|casino|geography teacher|librarian|wedding|funeral|divorce|telenovela|soap opera|spreadsheet";
/** What people have and things don't: "my laptop would like a nap". */
const HUMAN_WANTS =
  /\b(?:would like|wants|want|needs|deserves|has|have|had|took|takes|is having|is taking|demands|filed for) (?:a|an|its|their|some|his|her|my)?(?: [a-z]+)? ?\b(nap|holiday|vacation|day off|lie down|tantrum|opinion|opinions|attitude|ego|feelings|personality|therapy|therapist|blazer|divorce|hug|gossip|agenda|favourites|favorites)\b/;
const PERSON_PRONOUN = /^(?:i|we|he|she|you|who|my|your|(?:i|we|he|she|you)'(?:m|re|s|ve|d|ll))$/;
const PLAYED_UP = /\b(?:i'm begging|i am begging|i beg you|send help|melts? down|melting down|lost my mind|losing my mind|i nearly cried|i cried|i screamed|i died|i'm dead|for my sins|war crime|crime against|pray for me|the drama|the audacity|in this economy|(?:back|out|over) (?:from|in) (?:the|her|his) grave|don't tell my|confession time|brings? it up|holds? a grudge|sizes are lies)\b/;
const MISHAP = /\b(?:i|we) (?:once |just |also |then |only |accidentally )?(?:walked off|forgot|burnt|burned|ruined|flooded|dropped|broke|killed|melted|exploded|set fire|glued|shrank|locked myself|fell|lost|panicked)\b.*\b(?:and|so) (?:we|i|now|it|everyone|nobody|the)\b|\bi once (?:missed|lost|forgot|dropped|broke|burnt|burned|locked|sent|drove|left|told|cried|fell|paid)\b|\bi (?:\w+ ){1,5}once and (?:they|it|we|i|he|she|the)\b/;
const ONLY_FOR_SHOW = /\b(?:was|is|were|are) (?:just )?(?:decoration|decorative|for show|theatre|theater|a suggestion|a costume|a prop|vibes)\b/;
const NICKNAME = /\b(?:i|we|he|she|(?:my|our) (?:\w+ )?(?:eldest|youngest|kids?|husband|wife|partner|mum|mom|dad|son|daughter|sister|brother|nan|gran|grandma|grandad|flatmate|neighbour|neighbor|boyfriend|girlfriend|dog|cat|team|friends?)) (?:calls?|called|named|naming) (?:it|him|her|them|this|that|mine|ours) (?!out\b|back\b|up\b|off\b|in\b|when\b|if\b|a day\b|the\b|and\b|because\b|every\b|at\b|to\b)[a-z]/;
const ODD_LIKENESS = new RegExp(
  `\\blike (?:it has|it's got|it had|it's a|it is a|it was a|it's wearing|he has|she has|they have|(?:i|he|she|they|we|it) (?:was|were|is|are|owed|owes)|i'm|they're|someone|a (?!lot|little|bit|few|week|month|minute|real|proper|normal)|an (?!actual|hour)|my |the (?!one|ones|other|rest|same|idea|look))|\\bit's giving [a-z]|\\b(?:it's|is|you're|you are|i'm|they're|that's|not) (?:a|an) (?:\\w+ )?(?:${ODD_THING})\\b`,
);
const NOT_A_LIKENESS =
  /\b(?:would|i'd|you'd|we'd|they'd|do|don't|didn't|does|doesn't|i|you|we|they|people|really|also|things|something|anything|stuff|foods|tools|apps|brands|words|look|looks|looked|smell|smells|taste|tastes|feel|feels|felt|sound|sounds|sounded|seems|just|more) like\b/;

const words = (line: SpokenLine) => line.words.map((word) => word.key).join(" ");

/** Up to this many words, the whole line is the joke: "It's not laundry, it's a museum." */
const WHOLE_LINE = 12;

/** The clause around a word, so a long sentence is quoted only where it is funny. */
function clauseAround(doc: SpokenDoc, line: SpokenLine, target: SpokenWord): Span {
  if (doc.punctuated && line.words.length <= WHOLE_LINE) return { start: line.start, end: line.end };
  const breaks = (word: SpokenWord, previous: SpokenWord) => /[,;:.!?\u2013\u2014]/.test(doc.text.slice(previous.end, word.start));
  const at = line.words.indexOf(target);
  let from = at;
  while (from > 0 && !breaks(line.words[from]!, line.words[from - 1]!)) from--;
  let to = at;
  while (to < line.words.length - 1 && !breaks(line.words[to + 1]!, line.words[to]!)) to++;
  while (from < at && LEAD_INS.has(line.words[from]!.key)) from++;
  return { start: line.words[from]!.start, end: line.words[to]!.end };
}

function actsHuman(doc: SpokenDoc, line: SpokenLine): SpokenWord | null {
  const wants = HUMAN_WANTS.exec(words(line));
  const found = wants
    ? words(line).slice(0, wants.index).split(" ").length - 1
    : line.words.findIndex((word) => HUMAN_ONLY.has(word.key));
  if (found < 1) return null;
  const nearby = line.words.slice(Math.max(0, found - 5), found);
  const possessive = nearby.findIndex((word) => word.key === "my" || word.key === "your");
  const aboutPeople = nearby.some((word, index) =>
    PEOPLE_WORDS.has(word.key) || (PERSON_PRONOUN.test(word.key) && index !== possessive),
  );
  if (aboutPeople) return null;
  // "They are so committed" is only funny if "they" are slugs.
  const pronounOnly = nearby.every((word) => !/^(?:they|them|it|it's|they're|this|that)$/.test(word.key)) === false;
  const context = doc.lines.slice(Math.max(0, line.words[0]!.line - 3), line.words[0]!.line + 1);
  if (pronounOnly && context.some((near) => near.words.some((word) => PEOPLE_WORDS.has(word.key)))) return null;
  return line.words[found]!;
}

function jokeIn(doc: SpokenDoc, line: SpokenLine, previous: SpokenLine | undefined): { kind: JokeKind; span: Span } | null {
  const said = words(line);
  const whole = { start: line.start, end: line.end };
  const at = (pattern: RegExp) => {
    const match = pattern.exec(said);
    if (!match) return whole;
    const index = said.slice(0, match.index).split(" ").length - 1;
    return clauseAround(doc, line, line.words[index]!);
  };

  if (ODD_LIKENESS.test(said) && !NOT_A_LIKENESS.test(said) && !line.question) return { kind: "comparison", span: at(ODD_LIKENESS) };
  const human = actsHuman(doc, line);
  if (human) return { kind: "acts-human", span: clauseAround(doc, line, human) };
  if (MISHAP.test(said)) return { kind: "own-goal", span: whole };
  if (NICKNAME.test(said)) return { kind: "nickname", span: at(NICKNAME) };
  if (PLAYED_UP.test(said)) return { kind: "playing-up", span: at(PLAYED_UP) };
  if (ONLY_FOR_SHOW.test(said)) return { kind: "undercut", span: whole };
  if (previous && /^(?:well|okay maybe|ok maybe|or not|almost)\b/.test(said) && previous.words.length <= 6 && line.words.length <= 10) {
    return { kind: "undercut", span: whole };
  }
  return null;
}

export function findJokes(corpus: Corpus): Joke[] {
  if (!corpus.isEnglish) return [];
  return corpus.docs.flatMap((doc, index) =>
    doc.lines.flatMap((line, at) => {
      const joke = jokeIn(doc, line, doc.lines[at - 1]);
      return joke ? [{ doc: index, kind: joke.kind, ...joke.span, text: doc.text.slice(joke.span.start, joke.span.end) }] : [];
    }),
  );
}

const MAX_EXAMPLES = 4;

export function describeHumor(jokes: readonly Joke[]): VoiceHumor {
  if (jokes.length === 0) {
    return { present: false, style: "No jokes in these transcripts. Drafts stay straight.", examples: [] };
  }
  const kinds = [...new Set(jokes.map((joke) => joke.kind))]
    .map((kind) => ({ kind, count: jokes.filter((joke) => joke.kind === kind).length }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map(({ kind }) => STYLE[kind]);
  const list = kinds.length < 3 ? kinds.join(" and ") : `${kinds.slice(0, -1).join(", ")}, and ${kinds.at(-1)}`;

  // One of each kind first, so the quotes show the range.
  const ranked = jokes.map((joke, index) => ({ joke, turn: jokes.slice(0, index).filter((other) => other.kind === joke.kind).length }));
  const examples = ranked.sort((a, b) => a.turn - b.turn).slice(0, MAX_EXAMPLES).map(({ joke }) => joke.text);
  return { present: true, style: `${list.charAt(0).toUpperCase()}${list.slice(1)}.`, examples };
}
