import { isVerb } from "../../brief/verbs";
import { ADVERBS, CLAUSE_OPENERS, MODALS, PREPOSITIONS, SUBJECT_PRONOUNS } from "../../brief/words";
import { EXPERTS, GOOD_NEWS, NATIONS, PEOPLE } from "../../lexicons/inbox";
import { capitalize, decapitalize, normalize } from "../../text";
import type { Message } from "./message";
import type { Reel } from "./reel";
import { echo, said, toYou } from "./wording";

/**
 * The one thing in a comment that is worth picking up in the reply: the jumper,
 * the deposit, the grandad. Each finder returns null when it isn't sure, and
 * the writer uses a line that doesn't need it.
 */

/** Group 1 of the match, in the words they typed. */
function find(message: Message, pattern: RegExp): string | null {
  const match = pattern.exec(message.tidy);
  if (!match?.[1]) return null;
  const start = match.index + match[0].lastIndexOf(match[1]);
  return said(message, start, start + match[1].length);
}

const HELPER = /^(?:is|are|was|were|has|have|had|would|could|should|will|can|might|does|do|did|just|also|literally|actually|really|always|never|absolutely|who|that|which)$/;

const CHATTER = /^(?:and|or|but|so|lol|haha\w*|lmao|too|again|please|though)$/;

/** Cuts a phrase where the noun ends: "bank account has left the chat" is "bank account". */
function nounFrom(text: string | null, maxWords = 3): string | null {
  if (!text) return null;
  const kept: string[] = [];
  for (const raw of text.trim().split(/\s+/)) {
    const word = raw.replace(/[^\p{L}\p{N}'-]/gu, "");
    const lower = word.toLowerCase();
    const ends =
      !word || HELPER.test(lower) || PREPOSITIONS.has(lower) || CLAUSE_OPENERS.has(lower) || SUBJECT_PRONOUNS.has(lower) || CHATTER.test(lower);
    const acts = ADVERBS.has(lower) || isVerb(lower, "s") || isVerb(lower, "past") || isVerb(lower, "ing");
    if (ends || (kept.length > 0 && acts)) break;
    kept.push(word);
    if (word !== raw) break;
  }
  return kept.length > 0 && kept.length <= maxWords ? echo(kept.join(" "), maxWords) : null;
}

const withThe = (noun: string | null) => noun && `the ${noun}`;
const isPlural = (noun: string) => /[^su']s$/.test(noun) || /^(?:people|kids|children)$/.test(noun);

/* ---------------------------- Praise ----------------------------------- */

const TOO_BROAD =
  /^(?:the )?(?:\w+ )?(?:videos?|content|page|account|reels?|posts?|stuff|work|channel|profile|feed|everything|one|this|that|it|series|clips?|way|things?|tips?|page|idea|style|person|creator|vibes?)$/;
/** Broad words are fine once something narrows them: "the onion skin tip". */
const NARROWED = /^(?:the )?\S+ \S+ (?:tip|style|way|bit|idea|trick)$/;

/** "Your voice is so calm" is about them, not about the video. */
const PART_OF_THEM = /^(?:\w+ )?(?:voice|accent|hair|smile|laugh|face|eyes|hands|nails|skin|energy|handwriting|humou?r|sense of humou?r)$/;

function praisable(noun: string | null): string | null {
  return noun && (!TOO_BROAD.test(noun) || NARROWED.test(noun)) ? noun : null;
}

/** "the lighting", "the onion skin tip", "the bit about the cousin". */
export function praisedThing(message: Message): string | null {
  const bit = find(message, /\b(the (?:bit|part) (?:about|where|with) [^.,!?\n\p{Extended_Pictographic}]+)/u);
  if (bit) return echo(bit, 9);
  const singled =
    find(message, /\bespecially (?:the|your|that) ([^.,!?\n]+)/) ??
    find(message, /\b(?:big fan of|huge fan of|obsessed with|here for|living for) (?:the|your|that|this|these|those) ([^.,!?\n]+)/) ??
    find(message, /\b(?:love|loved|loving|adore) (?:the|your|that|those|these) ([^.,!?\n]+)/) ??
    find(message, /^(?:omg |oh my god,? |ok |okay |and |wow,? )*the ([a-z'-]+(?: [a-z'-]+){0,2}?)(?: on this(?: one)?| in this(?: one)?| though)?\s*(?:[!>.]|\p{Extended_Pictographic}|$)/u) ??
    find(message, /\byour ([a-z]+(?: [a-z]+)?) (?:is|are|looks?|sounds?) (?:so |just |really |absolutely |such |always |looking |very )*[a-z]+/) ??
    find(message, /\bthe ([a-z-]+(?: [a-z-]+){0,2}) (?:has|have) (?:changed|saved|helped|made)\b/) ??
    find(message, /\bthe ([a-z-]+(?: [a-z-]+){0,2}) (?:is|are|was) (?:so |just |really |absolutely |such |pure )*(?:perfect|genius|gold|everything|gorgeous|beautiful|lovely|unreal|amazing|great|brilliant|stunning)\b/);
  const thing = praisable(nounFrom(singled, 4));
  return thing && PART_OF_THEM.test(thing) ? `my ${thing}` : withThe(thing);
}

const STRONG =
  "genius|gold|iconic|legendary|legend|obsessed|perfect|perfection|brilliant|amazing|incredible|gorgeous|stunning|beautiful|wow|magic|elite|masterpiece|fire|unreal|insane|phenomenal|superb|fantastic|awesome|wonderful|excellent|immaculate|impeccable|magnificent";

/** The biggest word they used: "Genius", ready to be raised an eyebrow at. */
export function strongWord(message: Message): string | null {
  const word = new RegExp(`\\b(${STRONG})\\b`).exec(message.tidy)?.[1];
  return word ? capitalize(word) : null;
}

/** "four times", "twice". */
export function rewatched(message: Message): string | null {
  const times = /\b(?:watched|rewatched|seen|replayed) (?:this|it) (?:about |like |maybe )?(twice|\w+ times)\b/.exec(message.tidy)?.[1];
  return times && !/^(?:a|the|so|many|some|few|of) /.test(times) ? spellNumber(times) : null;
}

/** "your whole team" in "Sharing this with my whole team". */
export function sharedWith(message: Message): string | null {
  const who = find(message, /\b(?:sharing|shared|sending|sent|showing|showed|send|show) this (?:with |to |on to )?(?:my|our) ([a-z -]+)/);
  const noun = nounFrom(who, 3);
  return noun && `your ${noun}`;
}

/** What it made better: "your commute". */
export function cheered(message: Message): string | null {
  const thing = /\bmade my (day|week|morning|night|evening|commute|year|month|lunch break|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.exec(message.tidy)?.[1];
  return thing ? `your ${/day$/.test(thing) && thing !== "day" ? capitalize(thing) : thing}` : null;
}

const EMOJI_NAMES: readonly (readonly [RegExp, string, string])[] = [
  [/\u{1F525}/gu, "fire", "fires"],
  [/[\u2764\u2665\u{1F495}-\u{1F49E}\u{1F90D}\u{1F90E}\u{1F5A4}\u{1F9E1}\u{1FAF6}]/gu, "heart", "hearts"],
  [/\u{1F44F}/gu, "clap", "claps"],
  [/\u2B50/gu, "star", "stars"],
  [/\u{1F44D}/gu, "thumb", "thumbs"],
  [/\u{1F64C}/gu, "pair of hands", "pairs of hands"],
];
const COUNT = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];

/** "Three fires" for three fire emoji. Null for a mixture, or for one on its own. */
export function countedEmoji(message: Message): string | null {
  const found = EMOJI_NAMES.map(([pattern, one, many]) => ({ one, many, count: (message.typed.match(pattern) ?? []).length })).filter(
    (item) => item.count > 0,
  );
  const [only] = found;
  if (found.length !== 1 || !only || only.count < 2) return null;
  const count = COUNT[only.count];
  return count ? `${count} ${only.many}` : null;
}

/* ---------------------------- Stories ---------------------------------- */

const NUMBER_WORDS: Record<string, string> = {
  "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten",
};

/** "6 months" to "six months", so it can start a sentence. */
function spellNumber(text: string): string {
  return text.replace(/^\d+(?=\s)/, (digits) => NUMBER_WORDS[digits] ?? digits);
}

const ONE_PERSON =
  "mum|dad|nan|nana|gran|granny|grandma|grandad|grandpa|grandmother|grandfather|mother|father|husband|wife|partner|boyfriend|girlfriend|son|daughter|brother|sister|cousin|aunt|auntie|uncle|best friend|friend|neighbour|flatmate|teacher";
const SHE = /mum|nan|gran(?!d)|grandma|grandmother|mother|wife|girlfriend|daughter|sister|aunt/;
const HE = /dad|grandpa|grandfather|father|husband|boyfriend|\bson\b|brother|uncle/;

export interface Relative {
  /** "your nan" */
  who: string;
  /** "She used to", not "she swears by". */
  past: boolean;
  she: string | null;
  /** "Smart woman, your mum." */
  woman: string | null;
}

export function relativeIn(message: Message): Relative | null {
  const noun = new RegExp(`\\bmy (?:late |own |dear )?(${ONE_PERSON})\\b`).exec(message.tidy)?.[1];
  if (!noun) return null;
  const she = SHE.test(noun) ? "she" : HE.test(noun) ? "he" : null;
  const past = new RegExp(`\\bmy (?:\\w+ )?${noun} (?:always |also |just )?(?:used to|\\w+ed|had|did|made|grew|kept|taught|said|told|was|knew|got|went|cooked|baked|sold|ran|wrote|built|sewed|swore)\\b`).test(message.tidy);
  return { who: `your ${noun}`, past, she, woman: she && (she === "she" ? "woman" : "man") };
}

/** Somebody they have to face again: "the client", "your boss". */
export function whoElse(message: Message): string | null {
  const match = /\b(the|my|our|a) (?:\w+ )?(client|customer|boss|manager|landlord|agent|tenant|teacher|buyer|seller|builder)\b/.exec(message.tidy);
  if (!match) return null;
  return match[1] === "my" || match[1] === "our" ? `your ${match[2]}` : `the ${match[2]}`;
}

/** What that person did: "Your boss read it out in the meeting". */
export function whatTheyDid(message: Message): string | null {
  const clause = find(message, /(?:^|[.!?,;] |\b(?:and|but|so|then) )((?:my|the|our) (?:\w+ )?(?:client|customer|boss|manager|landlord|agent|tenant|teacher|buyer|seller|builder) (?:\w+ed|read|said|sent|told|got|found|took|put|never|didn't|saw|heard)\b[^.,!?\n\p{Extended_Pictographic}]*)/u);
  const yours = clause && toYou(clause.trim());
  return yours ? echo(yours, 10) : null;
}

/** "to disappear" in "I wanted to disappear". */
export function wishedTo(message: Message): string | null {
  const wish = /\bwanted (to (?:disappear|hide|cry|sink|vanish|crawl[a-z ]*|run[a-z ]*|leave|scream|curl up[a-z ]*))(?=[^a-z ]|$| (?:and|but|so)\b)/.exec(message.tidy)?.[1];
  return wish && wish.split(" ").length <= 5 ? wish : null;
}

const LOSING = "lost|dropped|burnt|burned|ruined|broke|killed|smashed|set off|flooded|missed|forgot|wrecked|shrank|melted|deleted";
const UNTIL = "(?=[.,!?\\n\\u00B7]| (?:and|because|when|while|after|before|then|but|so|this|last|yesterday|today)\\b|\\p{Extended_Pictographic}|$)";

/** The thing that went: "the deposit", "the entire cake", "the basil". */
export function lostThing(message: Message): string | null {
  const taken = find(message, new RegExp(`\\b(?:${LOSING}) ((?:the|my|our|a|an) [a-z0-9 '-]+?)${UNTIL}`, "u"));
  const gone = nounFrom(find(message, /\b(?:my|our) ([a-z ]{2,24}?) (?:just |all |completely |totally )?(?:died|exploded|fell apart|collapsed|melted|cracked|sank|split)\b/), 2);
  const lost = taken ? toYou(taken)?.replace(/^an? /, "the ") : withThe(gone);
  if (!lost || /\b(?:mine|it|one|mind|voice)$/.test(lost)) return null;
  return echo(lost.replace(/ in the post$| at (?:the|a) .*$/, ""), 6);
}

/** "annoyed", from "still annoyed about it", so the reply can say that's allowed. */
export function stillFeels(message: Message): string | null {
  return /\bstill (?:so |a bit |very |quite )?(annoyed|cross|angry|upset|bitter|sad|gutted|furious|mad|embarrassed)\b/.exec(message.tidy)?.[1] ?? null;
}

const CLAUSE_JOINT = /[.!?\n,;]+| (?:and|but|so|then|because) (?=(?:i|we|my|our|it|the|today|now)\b)/;

/** Their good news with the people swapped round: "Your kids actually ate it". */
export function goodNews(message: Message): string | null {
  const start = message.tidy.search(GOOD_NEWS);
  if (start === -1) return null;
  let from = 0;
  for (const part of message.tidy.split(new RegExp(`(${CLAUSE_JOINT.source})`))) {
    const to = from + part.length;
    if (start >= from && start < to && !CLAUSE_JOINT.test(part)) return tidyNews(said(message, from, to));
    from = to;
  }
  return null;
}

const HAS_SUBJECT = /^(?:i|we|my|our|the|they|he|she|nobody|everyone|even|kids|both|all)\b/i;
const STARTS_ON_VERB = /^(?:passed|got|made|signed|ran|sold|finished|landed|won)\b/i;
/** Ends on something only they can see: "I finally did it". */
const pointsAway = (text: string) => /\b(?:this|that|mine|it)$/.test(text) && !/\b(?:ate|loved|finished) it$/.test(text);

function tidyNews(clause: string): string | null {
  const bare = clause
    .replace(/^(?:and|but|so|then|today|finally|yesterday|now|ok|okay) /i, "")
    .replace(/ (?:using|after|thanks to|because of|from) (?:you|your|this|watching)\b.*$/i, "")
    .replace(/(?:[\s,]*(?:lol|omg|thank you.*|today))+$/i, "")
    .trim();
  const mine = HAS_SUBJECT.test(bare) ? bare : STARTS_ON_VERB.test(bare) ? `I ${decapitalize(bare)}` : null;
  const yours = mine && toYou(mine);
  const enough = yours && (yours.split(" ").length >= 3 || /^you (?:passed|won)$/i.test(yours));
  if (!enough || pointsAway(yours)) return null;
  return capitalize(echo(yours, 9) ?? "") || null;
}

/** "two years", from "Took me two years to work this out". Not "it lasted two days". */
export function howLong(message: Message): string | null {
  const span = /\b(?:for|took (?:me|us)|been .{0,40}?|after|spent) ((?:two|three|four|five|six|seven|eight|nine|ten|\d+) (?:years|months|weeks))\b(?! (?:old|ago|pregnant))/.exec(message.tidy)?.[1];
  return span ? spellNumber(span) : null;
}

export function sinceYear(message: Message): string | null {
  return /\bsince ((?:19|20)\d\d)\b/.exec(message.tidy)?.[1] ?? null;
}

/* ---------------------------- Jokes ------------------------------------ */

/** "your laptop" in "my laptop would also like a nap". */
export function ownThing(message: Message): string | null {
  const noun = nounFrom(find(message, /\bmy ((?!god\b|own\b|life\b|first\b|last\b|bad\b|mind\b|year\b|list\b|era\b|turn\b|favourite\b|whole\b|entire\b|heart\b|day\b|week\b|to\b)[a-z]+(?: [a-z]+){0,3})/), 2);
  return noun && !isPlural(noun) ? `your ${noun}` : null;
}

export function caughtDoing(message: Message): boolean {
  return /\bnot me \w+ing\b/.test(message.tidy);
}

export function feelsAttacked(message: Message): boolean {
  return /\b(?:attacked|called out|calling me out|i feel seen)\b/.test(message.tidy);
}

const NOT_FUNNY = /^(?:it|this|that|one|way|thing|bit|part|me|you|only|same|first|last|video|reel|comments?|whole)$/;

function nameOfJoke(text: string): string | null {
  const noun = nounFrom(text, 3);
  return noun && !NOT_FUNNY.test(noun.split(" ").at(-1)!) && !isPlural(noun) ? `the ${noun}` : null;
}

/** The part of the reel they are laughing at: "the blazer", "the bin soup". */
export function funnyThing(message: Message, reel: Reel | null): string | null {
  const quoted = message.quoted && /\b(?:an?|the) ([\p{L} '-]+)$/u.exec(normalize(message.quoted).replace(/[.!?]+$/, ""))?.[1];
  if (quoted) return nameOfJoke(quoted);
  const { laughing, crying } = message.emoji;
  const wholeThing = (laughing || crying) && /^(?:omg |oh my god,? |lol |haha\w* )?(the [a-z'-]+ of [a-z'-]+)\s*(?:\p{Extended_Pictographic}|[.!]|$)/u.exec(message.tidy)?.[1];
  if (wholeThing) return echo(wholeThing, 4);
  const pointed =
    /\b(?:lol |lmao |omg |oh my god |haha\w* )?not the ([a-z'-]+(?: [a-z'-]+){0,2})/.exec(message.tidy)?.[1] ??
    /^(?:omg |oh my god,? |lol |haha\w* )?the ([a-z'-]+(?: [a-z'-]+)?)(?: (?:in|on|at|with|just|doing|judging|reading|watching)\b| \p{Extended_Pictographic})/u.exec(message.tidy)?.[1];
  if (pointed) return nameOfJoke(pointed);
  return reel && repeatedFrom(message, reel);
}

/** Two words in a row that the reel also says in a row: "bin soup". */
function repeatedFrom(message: Message, reel: Reel): string | null {
  const heard = message.tidy.match(/[\p{L}'-]+/gu) ?? [];
  const spoken = ` ${(reel.text.toLowerCase().match(/[\p{L}'-]+/gu) ?? []).join(" ")} `;
  for (let at = 0; at < heard.length - 1; at++) {
    const pair = heard.slice(at, at + 2);
    const isName = pair.every((word) => word.length > 2 && !HELPER.test(word) && !PREPOSITIONS.has(word) && !SUBJECT_PRONOUNS.has(word) && !/^(?:the|and|you|your|my|this|that)$/.test(word));
    if (isName && spoken.includes(` ${pair.join(" ")} `)) return nameOfJoke(pair.join(" "));
  }
  return null;
}

/* ---------------------------- Friends ---------------------------------- */

/** "on Monday", "tonight", "next weekend". */
export function planned(message: Message): string | null {
  const when = /\b(tonight|tomorrow|this weekend|next weekend|this week|next week|(?:on |this |next )(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/.exec(message.tidy)?.[1];
  return when ? when.replace(/\b\w+day$/, capitalize) : null;
}

export function asksFriend(message: Message): boolean {
  return /\b(?:should|shall|can|could) we\b|\bwe (?:need|have) to\b|\bwant to\b|\?\s*$/.test(message.tidy) && !/\bremember\b/.test(message.tidy);
}

/* ---------------------------- Requests --------------------------------- */

const ASK_END = /[\s,]*(?:\b(?:please|next|again|maybe|too|thank you|thanks|i beg(?: you)?|i'm begging|if you can|one day|sometime|soon|some time|on here|on youtube|asap)\b[\s,!.]*)+$/;
const THING_TO_MAKE =
  "(?:a |an |the |one |another |some |more |us |me |this |it )*(?:(?:full |quick |short |longer |whole |proper )?(?:videos?|reels?|posts?|tutorials?|guides?|series|versions?|one|parts?|episodes?|breakdown|review) )";

function wantedPhrase(text: string | null, lead = ""): string | null {
  const bare = (text ?? "").replace(/[.!?\s]+$/, "").replace(ASK_END, "").trim();
  if (!bare || /^(?:this|that|it|these|those|one|more|me|us|something|on|for)$/i.test(bare)) return null;
  const spoken = `${lead}${bare}`.replace(/\byou'd\b/g, "I'd").replace(/\byou would\b/g, "I would").replace(/\byou do\b/g, "I do");
  return echo(spoken, 10);
}

/** What they want to see: "landlord horror stories", "one for vegetarians". */
export function wantedPost(message: Message): string | null {
  const about = find(message, new RegExp(`\\b(?:do|make|see|get|have|love|film|want|need) ${THING_TO_MAKE}?(?:about|on|covering) ([^.!?\\n]+)`));
  if (about) return wantedPhrase(about);
  const forWhom = find(message, new RegExp(`\\b(?:do|make|need|want|get|have|love) ${THING_TO_MAKE}?(?:but )?for ([^.!?\\n]+)`));
  if (forWhom) return wantedPhrase(forWhom, "one for ");
  const how = find(message, /\b(?:see|know|hear) (how you(?:'d| would| do)? [^.!?\n]+)/);
  if (how) return wantedPhrase(how);
  const named =
    find(message, /\b(?:can|could|would|will|please|should)(?: you)?(?: please| also| maybe)? (?:do|make|test|try|review|cover|show|compare|film) ((?!us\b|me\b|a video\b|this\b|it\b|you\b)[^.!?\n]+)/) ??
    find(message, /^(?:ok |okay |now |oh |and |also |hey |please |next |haha\w* \w+\. )*(?:do|make|test|try|review|cover|film|show) ((?!us\b|me\b|this\b|it\b|you\b)[^.!?\n]+)/) ??
    find(message, /[.!?] (?:do|make|test|try|review|cover|film|show) ((?!us\b|me\b|this\b|it\b|you\b)[^.!?\n]+)/) ??
    find(message, /\bnext (?:one|video|reel) (?:on|about) ([^.!?\n]+)/);
  if (named) return wantedPhrase(named.replace(/^one (?=on |about )/i, "").replace(/^(?:on|about) /i, ""));
  return wantedPhrase(find(message, /\b(more (?!of\b)[a-z' -]+? (?:stuff|content|videos?|reels?|posts?|recipes?|ideas?|tips?))\b/));
}

/** Something they'd like to be handed: "the recipe". */
export function wantedFile(message: Message): string | null {
  const noun = new RegExp(
    "\\b((?:shopping |full |whole )?(?:recipe|prompt|template|pattern|list|link|pdf|guide|checklist|ingredients|measurements|settings|playlist|code|spreadsheet|printable|preset))s?\\b",
  ).exec(message.tidy)?.[1];
  return noun ? `the ${noun}` : null;
}

/** Something that would let more people in: "subtitles". */
export function accessAsk(message: Message): string | null {
  if (/\b(?:subtitles?|closed captions?)\b/.test(message.tidy)) return "subtitles";
  if (/\bcaptions?\b/.test(message.tidy) && /\b(?:sound off|deaf|hearing|can't hear|put|add|turn)\b/.test(message.tidy)) return "captions";
  if (/\b(?:slow|slower) (?:it |this |the \w+ )?(?:down)?\b/.test(message.tidy)) return "a slower version";
  return null;
}

/* ---------------------------- Pushback --------------------------------- */

/** "a nurse", "an Italian", as they put it. */
export function theirTrade(message: Message): string | null {
  const match = new RegExp(`\\b(?:as|i'm|i am|i've been|been|worked as) (an? (?:\\w+ )?(?:${EXPERTS}|${NATIONS}))\\b`).exec(message.tidy);
  if (!match) return null;
  const typed = said(message, match.index + match[0].length - match[1]!.length, match.index + match[0].length);
  return /^an? /i.test(typed) ? decapitalize(typed) : null;
}

/** Where they say it's different: "clay soil", "the US". */
export function theirException(message: Message): string | null {
  const where =
    find(message, /\b(?:not true|only true|isn't true|doesn't work|won't work|only works|doesn't apply|true|works?(?: \w+)?(?: for me)?) (?:for|in|on|with) ((?!me\b|us\b|everyone\b|this\b|it\b|that\b)[^.,!?\n]+)/) ??
    find(message, /\bdepends on ([^.,!?\n]+)/) ??
    find(message, /\b(?:advice|idea) (?:for|in|with) (?:anyone|someone|people) with ([^.,!?\n]+)/);
  return where && !/\b(?:me|i|you)\b/i.test(where) ? echo(where, 4) : null;
}

/** Their own trial of it: "Six months". */
export function theirRun(message: Message): string | null {
  const span = /\b(?:used|using|had|been|doing|done|for|it) (?:it |this |mine |one |them |that )*(?:\w+ )?(?:for |daily for |over )?(?:over |about |almost |nearly )?((?:a|one|two|three|four|five|six|seven|eight|nine|ten|\d+) (?:years?|months?|weeks?))\b/.exec(message.tidy)?.[1];
  return span ? spellNumber(span.replace(/^a /, "a ")) : null;
}

export function sharesWorry(message: Message): boolean {
  return /\b(?:easy (?:to say|for you|when)|must be (?:nice|lovely)|everyone has|we all have|not all of us|some of us|most people don't|only works if you're|not everyone|can't afford|good for you but)\b/.test(message.tidy);
}

export function asksSource(message: Message): boolean {
  return /\bsources?\b|\bcitation\b|\bsays who\b|\bstudies\b|\bstudy\b/.test(message.tidy);
}

/* ---------------------------- Criticism -------------------------------- */

/** What got in the way: "the music", "the captions". */
export function getsInTheWay(message: Message): string | null {
  const noun = /\b(music|sound|song|volume|audio|mic|background|text|captions?|subtitles?|zooming|camera work|camera|lighting|intro|font)\b/.exec(message.tidy)?.[1];
  return noun ? `the ${noun}` : null;
}

/** What they were waiting for: "the result", "the price". */
export function leftOut(message: Message): string | null {
  const noun =
    /\b(?:never|didn't|don't|forgot to|still didn't|haven't|doesn't) (?:actually |even |really )?(?:show\w*|say|said|explain\w*|mention\w*|tell|told)(?: us| me)? (the [a-z]+(?: [a-z]+)?|how much [a-z ]+|where [a-z ]+)/.exec(message.tidy)?.[1] ??
    /\b(?:skipped|missed|left out|forgot) (the [a-z]+(?: [a-z]+){0,3})/.exec(message.tidy)?.[1];
  return noun ? echo(noun, 5) : null;
}

/** The word they say is overused: "um". */
export function overusedWord(message: Message): string | null {
  return /\byou say (?:")?([a-z]+)(?:")? (?:a lot|too much|every|so much)/.exec(message.tidy)?.[1] ?? null;
}

/* ---------------------------- Everything else -------------------------- */

const CALENDAR = /^(?:january|february|march|april|may|june|july|august|september|october|november|december|\w+day|christmas|easter)\b/i;

/** "Lagos", from "greetings from Lagos". */
export function sayingHiFrom(message: Message): string | null {
  if (message.tidy.split(" ").length > 7) return null;
  const place = /\b(?:from|in) ((?:the )?\p{Lu}[\p{L}'-]+(?: \p{Lu}[\p{L}'-]+)?)/u.exec(message.typed)?.[1];
  return place && !CALENDAR.test(place) && echo(place, 3) ? place : null;
}

/** "soothing", from "this is so soothing". */
export function calledIt(message: Message): string | null {
  return /\b(?:so|really|very|incredibly) (calming|calm|soothing|satisfying|relaxing|cosy|cozy|cute|funny|clear|clean|relatable|wholesome|inspiring|smooth|honest|refreshing|peaceful|informative|interesting)\b/.exec(message.tidy)?.[1] ?? null;
}

/** What they are about to do, and were right to ask first: "paste a whole client call into it". */
export function aboutToDo(message: Message): string | null {
  const plan = find(message, /\bbefore i ([^.,!?\n]+)/);
  if (!plan || !isVerb(plan.split(" ")[0]!, "base") || MODALS.has(plan.split(" ")[0]!)) return null;
  const yours = toYou(plan.replace(/\s+(?:please|thanks|lol)$/i, ""));
  return yours && echo(yours, 10);
}

export const mentions = (message: Message, pattern: RegExp) => pattern.test(message.tidy);

/** One of the people in their life, for a loss or a worry: "your mum". */
export function closePerson(message: Message): string | null {
  const noun = new RegExp(`\\b(?:my|our) (?:\\w+ )?(${PEOPLE}|dog|cat|horse|baby)\\b`).exec(message.tidy)?.[1];
  return noun ? `your ${noun}` : null;
}
