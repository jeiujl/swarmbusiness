/**
 * Finds the shop's emergency keywords in what a caller typed. The simulator uses it to set urgency,
 * Settings uses it for "try a message", and message bubbles use it to light a word up.
 *
 * It compares words, never patterns, so nothing an owner types into Settings can break it.
 */

export interface KeywordMatch {
  /** The keyword as Settings spells it: "leak". */
  keyword: string;
  /** What the caller typed: "LEAKING". */
  text: string;
  /** Where it sits in the message. `end` is exclusive. */
  start: number;
  end: number;
  /** "not flooding", "no leak". Worth showing, never urgent. */
  negated: boolean;
}

export interface TextPart {
  text: string;
  /** Null for the plain text between keywords. */
  match: KeywordMatch | null;
}

interface Word {
  /** Lower case, one apostrophe style, no possessive. */
  value: string;
  start: number;
  end: number;
  /** Punctuation, a dash or a line break stands before it, so it starts a new clause. */
  opensClause: boolean;
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

const WORD = /[\p{L}\p{M}\p{N}]+(?:['’‘ʼ`´][\p{L}\p{M}\p{N}]+)*/gu;

/** Anything between two words other than spaces, quotes, slashes and a tight hyphen. */
const CLAUSE_BREAK = /[^\s"“”'’‘/-]|\n|\s-|-\s/;

function readWords(text: string): Word[] {
  const words: Word[] = [];
  let previousEnd = 0;
  for (const found of text.matchAll(WORD)) {
    const start = found.index;
    words.push({
      value: canonical(found[0]),
      start,
      end: start + found[0].length,
      opensClause: CLAUSE_BREAK.test(text.slice(previousEnd, start)),
    });
    previousEnd = start + found[0].length;
  }
  return words;
}

/** "Isn’t" and "isnt" are one word, and so are "pipe's" and "pipe". "We'll" must not become "well". */
function canonical(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFC")
    .replace(/[’‘ʼ`´]/g, "'")
    .replace(/n't$/, "nt")
    .replace(/'s$/, "");
}

/* ------------------------------------------------------------------ */
/* Endings                                                             */
/* ------------------------------------------------------------------ */

/** One short syllable that doubles its last letter: drip, dripping. */
const DOUBLES = /^[^aeiou]*[aeiou][bdfgklmnprstz]$/;

function withEndings(word: string): string[] {
  if (word.length < 3) return [word];
  if (word.endsWith("e")) return [word, `${word}s`, `${word}d`, `${word.slice(0, -1)}ing`];
  if (/[^aeiou]y$/.test(word)) {
    const stem = word.slice(0, -1);
    return [word, `${stem}ies`, `${stem}ied`, `${word}ing`];
  }
  const plural = /(?:[sxzo]|[cs]h)$/.test(word) ? `${word}es` : `${word}s`;
  const stem = DOUBLES.test(word) ? word + word.slice(-1) : word;
  return [word, plural, `${stem}ed`, `${stem}ing`];
}

/** How to undo an ending: which one, how many letters to cut, what may have stood there before. */
const ENDINGS: readonly [RegExp, number, readonly string[]][] = [
  [/ies$/, 3, ["y"]],
  [/(?:[sxz]|[cs]h)es$/, 2, ["", "e"]],
  [/[^su]s$/, 1, [""]],
  [/ing$/, 3, ["", "e"]],
  [/[^e]ed$/, 2, ["", "e"]],
];

/**
 * An owner may type the keyword with an ending already on it, so "flooding" has to find "flooded"
 * too. Some guesses are not words ("smok"). Nobody types those, so they do no harm.
 */
function rootsOf(word: string): string[] {
  for (const [ending, letters, tails] of ENDINGS) {
    if (!ending.test(word)) continue;
    const stem = word.slice(0, -letters);
    // "spring" only looks like it has an ending.
    if (stem.length < 2 || !/[aeiouy]/.test(stem)) break;
    // "dripp" came from "drip".
    return [word, ...tails.map((tail) => stem + tail), stem.replace(/([^aeiou])\1$/, "$1")];
  }
  return [word];
}

const formsOf = (word: string) => new Set(rootsOf(word).flatMap(withEndings));

/* ------------------------------------------------------------------ */
/* Keyword list                                                        */
/* ------------------------------------------------------------------ */

interface Entry {
  keyword: string;
  /** Accepted spellings for each word of the phrase. */
  words: Set<string>[];
}

/** Entries by every spelling of their first word, longest phrase first. */
type Lookup = Map<string, Entry[]>;

let lastKey = "";
let lastLookup: Lookup = new Map();

/** Settings re-checks one list on every keystroke, so the last list stays compiled. */
function lookupFor(keywords: readonly string[]): Lookup {
  const key = keywords.join("\u0000");
  if (key === lastKey) return lastLookup;

  const lookup: Lookup = new Map();
  for (const keyword of keywords) {
    const words = readWords(keyword).map((word) => formsOf(word.value));
    for (const spelling of words[0] ?? []) {
      const entries = lookup.get(spelling) ?? [];
      entries.push({ keyword, words });
      lookup.set(spelling, entries);
    }
  }
  for (const entries of lookup.values()) entries.sort((a, b) => b.words.length - a.words.length);

  lastKey = key;
  lastLookup = lookup;
  return lookup;
}

/* ------------------------------------------------------------------ */
/* Negation                                                            */
/* ------------------------------------------------------------------ */

type Role =
  /** Carries no meaning of its own: "no ACTIVE leak". */
  | "filler"
  /** Links a subject to a state: "not like IT'S flooding". Never follows a denying "no". */
  | "link"
  /** "CAN'T SEE any flooding" denies it. "Can't stop the flooding" does not. */
  | "sense"
  /** Points at something that exists: "didn't fix THE leak". */
  | "pointer"
  | "no"
  | "not"
  | "cant"
  | "stopped";

const ROLES = new Map<string, Role>(
  (
    [
      ["filler", "a an any more longer real really actual actually active actively current"],
      ["filler", "currently visible visibly even yet exactly quite sign signs kind sort of"],
      ["link", "it its there theres is are was were be been being have has had got i we that"],
      ["link", "think like look looks looking seem seems appear appears to"],
      ["sense", "see seeing seen smell smelling smelled hear hearing heard feel feeling notice"],
      ["pointer", "the this my our your"],
      ["no", "no non never zero"],
      ["not", "not nor nothing isnt arent wasnt werent aint dont doesnt didnt hasnt havent hadnt"],
      ["cant", "cant cannot couldnt"],
      ["stopped", "stopped"],
    ] as const
  ).flatMap(([role, words]) => words.split(" ").map((word) => [word, role] as const)),
);

const SAYS_NO: ReadonlySet<Role> = new Set(["no", "not", "cant"]);

/** How many words back a "not" can sit. */
const REACH = 5;

interface Sentence {
  words: readonly Word[];
  /** First word of each keyword found, by its last word. */
  spans: ReadonlyMap<number, number>;
  /** Words inside a keyword that itself says no. The "no" in "no heat" denies nothing else. */
  taken: ReadonlySet<number>;
}

/**
 * Reads backwards from a keyword to see whether the caller is denying it. Only small words may stand
 * in between: "not draining, leaking" typed without its comma must still count as a leak, because a
 * missed emergency costs a shop far more than a false alarm.
 */
function isNegated(sentence: Sentence, first: number): boolean {
  const { words, spans, taken } = sentence;
  let linked = false;
  let pointed = false;
  let sensed = ROLES.get(words[first]?.value ?? "") === "sense";
  let any = false;

  for (let at = first - 1; at >= Math.max(0, first - REACH); at -= 1) {
    const word = words[at];
    if (!word || words[at + 1]?.opensClause || taken.has(at)) return false;

    // "no smoke or sparks": step over the other half of the pair and keep looking.
    if (word.value === "or" && !word.opensClause) {
      at = spans.get(at - 1) ?? at - 1;
      if (taken.has(at)) return false;
      continue;
    }

    switch (ROLES.get(word.value)) {
      case "filler":
        any ||= word.value === "any";
        break;
      case "sense":
        sensed = true;
        linked = true;
        break;
      case "link":
        linked = true;
        break;
      case "pointer":
        pointed = true;
        break;
      case "no":
        // "no its flooding" answers a question. It does not deny the flood.
        return !linked && !pointed;
      case "not":
        return !pointed;
      case "cant":
        return (sensed || any) && !pointed;
      case "stopped":
        // Unless it "hasn't stopped".
        return !isNegated(sentence, at);
      default:
        // "didn't find any leaks": after "any" the verb no longer matters.
        if (!any) return false;
    }
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

/**
 * Every keyword in `text`, in reading order and never overlapping. Matches whole words and phrases in
 * any case, with common endings ("leak" finds "leaking"), and flags the ones the caller denies.
 */
export function matchKeywords(text: string, keywords: readonly string[]): KeywordMatch[] {
  const words = readWords(text);
  const lookup = lookupFor(keywords);

  const found: { keyword: string; first: number; last: number }[] = [];
  const spans = new Map<number, number>();
  const taken = new Set<number>();

  for (let first = 0; first < words.length; first += 1) {
    const entry = lookup.get(words[first]?.value ?? "")?.find((candidate) =>
      candidate.words.every((spellings, offset) => {
        const word = words[first + offset];
        return word && spellings.has(word.value) && (offset === 0 || !word.opensClause);
      }),
    );
    if (!entry) continue;
    const last = first + entry.words.length - 1;
    found.push({ keyword: entry.keyword, first, last });
    spans.set(last, first);
    if (SAYS_NO.has(ROLES.get(words[first]?.value ?? "") ?? "filler")) {
      for (let at = first; at <= last; at += 1) taken.add(at);
    }
    first = last;
  }

  return found.map(({ keyword, first, last }) => {
    const start = words[first]?.start ?? 0;
    const end = words[last]?.end ?? start;
    const negated = !taken.has(first) && isNegated({ words, spans, taken }, first);
    return { keyword, text: text.slice(start, end), start, end, negated };
  });
}

/** Cuts a message into plain and matched parts for display. The parts always add up to `text`. */
export function splitByKeywords(text: string, keywords: readonly string[]): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const match of matchKeywords(text, keywords)) {
    if (match.start > from) parts.push({ text: text.slice(from, match.start), match: null });
    parts.push({ text: match.text, match });
    from = match.end;
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: null });
  return parts;
}
