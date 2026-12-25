import { COMMAND_VERBS, FUNCTION_WORDS } from "../../lexicons/words";

/** Just enough English grammar to mend a sentence after something was cut out of it. */

const set = (text: string): ReadonlySet<string> => new Set(text.split(/\s+/).filter(Boolean));

/* ---------------------------- Verbs ------------------------------------ */

const IRREGULAR_PAST: Readonly<Record<string, string>> = Object.fromEntries(
  (
    "be:was become:became begin:began break:broke bring:brought build:built buy:bought catch:caught choose:chose come:came cost:cost " +
    "cut:cut do:did draw:drew drink:drank drive:drove eat:ate fall:fell feel:felt fight:fought find:found fit:fit fix:fixed fly:flew forget:forgot " +
    "get:got give:gave go:went grow:grew have:had hear:heard hide:hid hit:hit hold:held hurt:hurt keep:kept know:knew lead:led learn:learned leave:left " +
    "let:let lose:lost make:made mean:meant meet:met pay:paid put:put read:read ride:rode rise:rose run:ran say:said see:saw sell:sold " +
    "send:sent set:set show:showed shut:shut sing:sang sit:sat sleep:slept speak:spoke spend:spent split:split spread:spread stand:stood steal:stole stick:stuck " +
    "swim:swam take:took teach:taught tell:told think:thought throw:threw understand:understood wake:woke wear:wore win:won write:wrote"
  )
    .split(" ")
    .map((pair) => pair.split(":") as [string, string]),
);
const PAST_FORMS = new Set(Object.values(IRREGULAR_PAST));

/** "Save" to "saves". */
export function thirdPerson(verb: string): string {
  if (verb === "have") return "has";
  if (verb === "be") return "is";
  if (/(?:[sxz]|ch|sh|o)$/.test(verb)) return `${verb}es`;
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ies`;
  return `${verb}s`;
}

/** One short syllable doubles its last letter: "stop" to "stopped". */
const doubles = (verb: string) => /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(verb);

/** "Save" to "saved". */
export function pastTense(verb: string): string {
  if (IRREGULAR_PAST[verb]) return IRREGULAR_PAST[verb];
  if (/e$/.test(verb)) return `${verb}d`;
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ied`;
  return doubles(verb) ? `${verb}${verb.at(-1)}ed` : `${verb}ed`;
}

function ingForm(verb: string): string {
  if (/[^aeiou]e$/.test(verb) || /ue$/.test(verb)) return `${verb.slice(0, -1)}ing`;
  return doubles(verb) ? `${verb}${verb.at(-1)}ing` : `${verb}ing`;
}

/** A word and the shapes it turns up in: "hustle", "hustles", "hustled", "hustling". Phrases stay as they are. */
export function formsOf(term: string): string[] {
  if (/[^\p{L}]/u.test(term) || term.length < 4 || FUNCTION_WORDS.has(term)) return [term];
  return [...new Set([term, thirdPerson(term), pastTense(term), ingForm(term)])];
}

const AUXILIARY = set(`
  is are was were am be been has have had do does did can could will would shall should may might must cannot
  isn't aren't wasn't weren't hasn't haven't hadn't don't doesn't didn't can't couldn't won't wouldn't shouldn't mustn't ain't
`);
/** "It's", "they're", "I'd": subject and verb in one. */
const SUBJECT_AND_VERB = /^(?:i|you|we|they|he|she|it|that|there|here|what|who)'(?:s|m|re|ve|d|ll)$/;
const SUBJECT = set("i you we they he she it this that these those there nobody everyone everybody someone somebody nothing everything");

export const isSubject = (key: string) => SUBJECT.has(key) || SUBJECT_AND_VERB.test(key);

/** Looks like a verb that can carry a sentence. "-ing" on its own can't. */
export function isVerb(key: string): boolean {
  if (AUXILIARY.has(key) || SUBJECT_AND_VERB.test(key) || PAST_FORMS.has(key) || COMMAND_VERBS.has(key)) return true;
  if (/[a-z]{3}ed$/.test(key)) return true;
  return /s$/.test(key) && !/ss$/.test(key) && (COMMAND_VERBS.has(key.slice(0, -1)) || COMMAND_VERBS.has(key.slice(0, -2)) || COMMAND_VERBS.has(`${key.slice(0, -3)}y`));
}

/* ---------------------------- Clauses ---------------------------------- */

/** A clause that opens with one of these leans on another one. */
const LEANS = set(`
  if when whenever while because cause since although though unless until till once after before as whether that which who whose
  with without by in on at for from to of like than through during between into over under about including especially even not
`);
const DETERMINER = set("the a an my your our their his her its this that these those some most many every each both all no another one");

/** Can these words stand between two full stops? */
export function standsAlone(keys: readonly string[]): boolean {
  const [first = "", second = ""] = keys;
  if (keys.length < 2) return false;
  if (isSubject(first)) return SUBJECT_AND_VERB.test(first) || keys.slice(1).some(isVerb);
  if (LEANS.has(first) || /ing$/.test(first)) return false;
  if (COMMAND_VERBS.has(first) && !AUXILIARY.has(second)) return true;
  // "Oil the pan": whatever comes before "the" is being used as a verb.
  if (keys.length > 2 && !FUNCTION_WORDS.has(first) && !DETERMINER.has(first) && DETERMINER.has(second)) return true;
  // In "the call" and "40 orders" the second word is a thing.
  return keys.slice(1).some((key, index) => isVerb(key) && !(index === 0 && (DETERMINER.has(first) || /^\d/.test(first))));
}

export const leansOnAnother = (key: string) => LEANS.has(key);

/* ---------------------------- Small words ------------------------------ */

const SOUNDS_LIKE_VOWEL = /^(?:hour|honest|honou?r|heir|x-ray|mba|seo|faq|nft|f\d|8|11\b|18\b|80)/i;
const SOUNDS_LIKE_CONSONANT = /^(?:uni(?!n|m)|use|usu|euro|ewe|one|once|ufo|utili)/i;

/** "a" or "an", by how the next word sounds. */
export function article(nextWord: string): "a" | "an" {
  if (SOUNDS_LIKE_VOWEL.test(nextWord)) return "an";
  return /^[aeiou]/i.test(nextWord) && !SOUNDS_LIKE_CONSONANT.test(nextWord) ? "an" : "a";
}

/** Rough, but right for the nouns people put after "here's". */
export function isPlural(noun: string): boolean {
  return /^(?:people|children|men|women|feet|teeth)$/.test(noun) || (/s$/.test(noun) && !/(?:ss|us|is|'s)$/.test(noun));
}
