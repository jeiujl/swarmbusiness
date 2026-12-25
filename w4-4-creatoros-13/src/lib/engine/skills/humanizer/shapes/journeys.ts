import { spanAt } from "../read";
import { swap } from "../tell";
import { look, shape, swapAll } from "./shape";

/** "Journey" where nobody goes anywhere: a diet, a skin routine, a business. Real trips are left alone. */

const REASON = "It turns a task into a film trailer.";
const COUNT = "(\\d+|two|three|four|five|six|seven|eight|nine|ten|twelve)[- ](day|week|month|year)s?[- ]";
/** These end the words in front of "journey" that describe it. */
const DESCRIBES = "(?!(?:is|are|was|were|a|an|the|of|in|on|to|and|for|with|my|your|has|have|had|that|it)\\b)[\\w'-]+ ";

/* ---------------------------- What it's about --------------------------- */

const TRAVEL =
  /\b(?:trains?|flights?|tickets?|miles?|km|kilomet\w+|bus|cars?|drive|drove|driving|roads?|motorway|station|airport|ferry|luggage|suitcase|map|passport|platform|taxi|bikes?|cycl\w+|walk\w*|on foot|hours?|minutes?|home|london|city|town|border|m\d+)\b/i;
const ONWARD = /^ (?:through|across|around|along|from|back|home|down|up|over|north|south|east|west)\b/;
/** "Rome" is a place. "Instagram growth" is an ambition with a capital letter. */
const PLACE = /^ (?:the )?\p{Lu}\p{Ll}[\p{L}'-]*(?![\p{L}'-]| (?:success|growth|fame|mastery|freedom|fluency|glory)\b)/u;
const DAILY_TRIP = /^ (?:(?:the|my|our|your|a) )?(?:work|school|uni|office|airport|hospital|shops?|beach|coast|mountains?|island|venue|gym)\b/i;
/** Something to do or to be, so nobody means a train: "to lose 10kg", "to financial freedom". */
const TO_DO =
  /^ (?:be|become|get|lose|gain|learn|build|make|find|grow|run|finish|reach|pay|buy|hit|create|improve|understand|help|save|quit|stop|eat|live|heal|write|cook|master|beat|overcome|change|launch|publish|earn|own|feel|love|start|have|turn|teach|replace|rebuild|regain|reclaim|double|open|sell)\b/i;
const AMBITION = /^ (?:[\w'-]+ ){0,2}(?:success|growth|fame|mastery|freedom|fluency|glory|health|happiness|recovery|wellness|better|becoming)\b/i;
/** A term of the trade: "map your customer journey", "the hero's journey". */
const OF_THE_TRADE = /\b(?:customer|client|buyer|user|patient|passenger|learner|guest|hero)(?:'s)?$/i;

/** Said about the journey itself, not about what it's for: "my incredible weight loss journey". */
const PRAISE =
  /^(?:(?:very|really|truly|long|short|return|whole|entire|next|last|first|same|own|new|personal|exciting|amazing|incredible|beautiful|wonderful|transformative|transformational|magical|life-changing|lifelong|epic|wild|crazy|remarkable|inspiring|inspirational|rewarding|unique|unforgettable|special|deep|profound|bumpy|messy|emotional|powerful|ongoing|challenging|difficult|tough|hard|little|big|real|hour|[\w-]+-hour|\d+|train|bus|car|coach|boat|sea|overnight|outward|homeward),?(?: |$))+/i;
/** "My creative journey" needs a noun once the journey goes. */
const NOUN_FOR: Readonly<Record<string, string>> = {
  creative: "creative work",
  entrepreneurial: "business",
  professional: "career",
  spiritual: "spiritual life",
  financial: "finances",
  academic: "studies",
  educational: "studies",
  musical: "music",
  artistic: "art",
  athletic: "training",
  digital: "work online",
  medical: "treatment",
};

function topicOf(about: string): string {
  const topic = about.trim().replace(PRAISE, "").trim();
  const last = topic.split(" ").at(-1)!;
  return topic.slice(0, topic.length - last.length) + (NOUN_FOR[last.toLowerCase()] ?? last);
}

/** What stands around the word in "follow my sourdough journey to 100 loaves". */
interface Trip {
  /** "follow", "join me on", "throughout". Often empty. */
  verb: string;
  /** "my", "the", "a". */
  owner: string;
  /** "sourdough". Empty when nothing says what it's about. */
  topic: string;
  hasGoal: boolean;
  /** "My sourdough journey started in May". */
  hasBegun: boolean;
  /** The sentence up to here, and what follows. */
  lead: string;
  next: string;
}

function isHonest({ verb, owner, topic, hasGoal, hasBegun, lead, next }: Trip, sentence: string): boolean {
  // "A culinary journey" is on the word list, with a meal in its place.
  if (OF_THE_TRADE.test(topic) || /\b(?:culinary|sensory)$/i.test(topic) || /^ of\b/.test(next)) return true;
  if (hasGoal) return PLACE.test(next) || DAILY_TRIP.test(next) || (!topic && !TO_DO.test(next) && !AMBITION.test(next) && TRAVEL.test(sentence));
  if (ONWARD.test(next)) return true;
  if (topic) return false;
  if (TRAVEL.test(sentence)) return true;
  if (!verb) return !hasBegun || !(owner in WHO);
  if (/^an?$/.test(owner)) return !beginning(verb) && !isAfterBe(lead);
  return owner === "the" && !beginning(verb) && !/^(?:on|enjoy|trust|embrace|part of)$/i.test(verb);
}

/* ---------------------------- What to say instead ----------------------- */

const WHO: Readonly<Record<string, string>> = { my: "I", our: "we", your: "you", his: "he", her: "she", their: "they" };
const WHOSE: Readonly<Record<string, string>> = { i: "my", me: "my", we: "our", us: "our", you: "your", he: "his", she: "her", they: "their" };

const isIng = (verb: string) => /ing\b/i.test(verb);
/** "I'm on a journey", but not "wherever you are on your journey". */
const isAfterBe = (lead: string) => /(?:\b(?:am|is|are|was|were|been|be|being|here's|this is)|'(?:m|s|re)) (?:all |still |also |now |currently )?$/i.test(lead) && !/\bwhere/i.test(lead);

/** "Embarked on" and "began" both come down to "started". */
function beginning(verb: string): string | null {
  if (!/^(?:embark|start|beg[aiu]n)/i.test(verb)) return null;
  if (isIng(verb)) return "starting";
  if (/^(?:\w+ed\b|beg[au]n)/i.test(verb)) return "started";
  return /^\w+s\b/i.test(verb) ? "starts" : "start";
}

/** Whose it is. "She's on a fitness journey" is about hers, "anyone on a fitness journey" about theirs. */
function whose({ verb, owner, lead }: Trip): string {
  if (owner in WHO) return owner;
  if (/^join/i.test(verb)) return "my";
  const who = [...lead.matchAll(/\b(?:i|me|we|us|you|he|she|they)\b/gi)].at(-1)?.[0].toLowerCase();
  return who ? WHOSE[who]! : beginning(verb) === "start" && !lead.trim() ? "your" : "their";
}

/** "My journey to lose 10kg": there's a verb to work with. */
function trying(trip: Trip): string {
  const { verb, owner, lead } = trip;
  const starts = beginning(verb);
  if (starts) return `${starts} trying to`;
  if (/^continu/i.test(verb)) return isIng(verb) ? "still trying to" : "keep trying to";
  if (/^(?:join|follow)/i.test(verb)) return `${watching(verb)} while ${WHO[whose(trip)]} try to`;
  if (/^(?:on|along|in|during|throughout)$/i.test(verb)) return isAfterBe(lead) ? "trying to" : "while trying to";
  if (verb && !isTelling(verb)) return `${verb} trying to`;
  return `${verb} ${owner === "a" ? "an" : owner} attempt to`.trim();
}

/** "My journey to 100 loaves": there's something to get to. Null cuts it: "becoming parents took four years". */
function gettingThere({ verb, owner, lead, next }: Trip): string | null {
  const own = owner in WHO ? owner : "the";
  const starts = beginning(verb);
  if (starts) return `${starts} working towards`;
  if (/^continu/i.test(verb)) return isIng(verb) ? "still working towards" : "keep working towards";
  if (/^join/i.test(verb)) return `${verb} ${own} way to`;
  if (/^follow/i.test(verb)) return `${watching(verb)} on ${own} way to`;
  if (/^(?:on|along|in|during|throughout)$/i.test(verb)) return `on ${own} way to`;
  if (isTelling(verb) || (!verb && isAfterBe(lead))) return `${verb} ${own} road to`.trim();
  if (verb) return `${verb} the way to`;
  if (owner in WHO && /^ (?:[\w'-]+ )?(?:growth|recovery)\b/i.test(next)) return owner;
  return /^ \p{L}+ing\b/u.test(next) ? null : "getting to";
}

/** "Started running", "started working on my sobriety". */
function begin(starts: string, topic: string, own: string): string {
  if (/ing$/i.test(topic)) return `${starts} ${topic}`;
  return / work$/i.test(topic) ? `${starts} ${own}` : `${starts} working on ${own}`;
}

/** "My sourdough journey" is my sourdough. */
function aboutTopic(trip: Trip): string {
  const { verb, owner, topic, lead, next, hasBegun } = trip;
  const starts = beginning(verb);
  const own = `${whose(trip)} ${topic}`;
  const typed = `${owner in WHO || hasBegun || /'s /.test(topic) ? `${owner} ` : ""}${topic}${hasBegun ? " started" : ""}`;
  if (starts) return /^ with\b/.test(next) && !/ing$/i.test(topic) ? `${starts} ${own}` : begin(starts, topic, own);
  if (hasBegun && !verb && owner in WHO) return `${WHO[owner]} ${begin("started", topic, own)}`;
  if (/^continu/i.test(verb)) return `${isIng(verb) ? "still" : "keep"} working on ${own}`;
  if (/^(?:join|follow)/i.test(verb) && /^(?:my|our)$/.test(whose(trip))) return `${watching(verb)} while ${WHO[whose(trip)]} work on ${own}`;
  if (/^(?:join|follow)/i.test(verb) || isTelling(verb) || (!verb && isAfterBe(lead))) return `${verb} ${owner} ${topic} story`.trim();
  if (/^(?:throughout|during)$/i.test(verb)) return `while working on ${own}`;
  if (/^(?:on|along)$/i.test(verb)) {
    if (!lead.trim()) return `while working on ${own}`;
    const isAtWork = isAfterBe(lead) || !(owner in WHO) || /\b(?:learn\w*|lessons?|mistakes?)\b/i.test(lead);
    return `${isAtWork ? "working on" : "with"} ${own}`;
  }
  return `${verb} ${typed}`.trim();
}

/** "My journey", and nothing about what it is. Null cuts it. */
function aboutNothing({ verb, owner, hasBegun }: Trip): string | null {
  const starts = beginning(verb);
  if (starts) return starts;
  if (hasBegun && !verb) return `${WHO[owner]} started`;
  if (/^continu/i.test(verb)) return isIng(verb) ? "carrying on" : "carry on";
  if (/^(?:join|follow)/i.test(verb)) return watching(verb);
  if (isTelling(verb)) return `${verb} ${owner} story`;
  return /^(?:enjoy|trust|embrac|part of)/i.test(verb) ? `${verb} it` : null;
}

const isTelling = (verb: string) => /^(?:shar|document)/i.test(verb);
const watching = (verb: string) => (/^join/i.test(verb) ? verb.replace(/ on$/i, "") : isIng(verb) ? "following along" : "follow along");

/* ---------------------------- The shapes -------------------------------- */

const VERBS =
  "embark(?:s|ed|ing)? (?:on|upon)|start(?:s|ed|ing)?|begins?|beg[au]n|beginning|continu(?:e|es|ed|ing)|join(?:ing)? me on|follow along (?:on|with)|follow(?:ing)?|" +
  "enjoy(?:ing)?|shar(?:e|ed|ing)|trust(?:ing)?|embrac(?:e|ing)|document(?:ed|ing)?|throughout|on|along|part of|during|in|of";

export const journey = shape(
  look("journey", "buzzword", "strong", REASON),
  `\\b(?:(${VERBS}) )?(my|your|our|their|his|her|this|the|an?) ((?:${DESCRIBES}){0,3}?)journeys?(?: of ((?!an?\\b|the\\b|\\d)[\\w-]+)|( (?:to|towards?))(?= )|( (?:started|began))(?= (?:in|at|on|with|when|after|as|because|last|back|a|two|three|four|five|six|ten|\\d+)\\b))?(?![\\w-])`,
  (match, reading, kind) => {
    const [whole, verb = "", owner = "", about = "", subject = "", goal, begun] = match;
    const end = match.index + whole.length;
    const sentence = spanAt(reading.sentences, match.index) ?? { start: match.index, end };
    const trip: Trip = {
      verb,
      owner: owner.toLowerCase(),
      topic: subject || topicOf(about),
      hasGoal: goal !== undefined,
      hasBegun: begun !== undefined,
      lead: reading.flat.slice(sentence.start, match.index),
      next: reading.flat.slice(end, end + 40),
    };
    if (isHonest(trip, reading.flat.slice(sentence.start, sentence.end))) return null;
    if (trip.hasGoal) return swapAll(match, reading, kind, TO_DO.test(trip.next) ? trying(trip) : gettingThere(trip));
    if (trip.topic) return swapAll(match, reading, kind, aboutTopic(trip));
    // "I'm on a journey" and nothing else.
    const isAll = /^an?$/.test(trip.owner) && isAfterBe(trip.lead);
    return swapAll(match, reading, kind, aboutNothing(trip), isAll ? { dropsSentence: "when empty" } : {});
  },
);

/** "Join me on a 6-week journey into mindfulness" is six weeks of it. "A journey through Italy" is a trip. */
export const journeyInto = shape(
  look("journey-into", "buzzword", "strong", REASON),
  `\\b(?:(embark(?:s|ed|ing)? on|tak(?:e|es|ing)|took|on) )?(?:an?|the|this|our|my|your) (?:${DESCRIBES}){0,2}?(?:${COUNT})?(?:[a-z-]+ )?journey (?:into|through)(?= )`,
  (match, reading, kind) => {
    const end = match.index + match[0].length;
    if (/^ (?:the )?\p{Lu}\p{Ll}/u.test(reading.flat.slice(end, end + 12))) return null;
    const [, verb = "", count, unit] = match;
    const time = count && `${count.toLowerCase()} ${unit!.toLowerCase()}s`;
    const starts = beginning(verb);
    if (starts) return swapAll(match, reading, kind, time ? `${starts} ${time} of` : starts);
    if (/^on$/i.test(verb)) return swapAll(match, reading, kind, time ? `for ${time} of` : "for");
    if (verb && !time) return swapAll(match, reading, kind, LOOKS[verb.toLowerCase()]!);
    return swapAll(match, reading, kind, time ? `${verb ? `${verb} ` : ""}${time} of` : null);
  },
);
const LOOKS: Readonly<Record<string, string>> = { take: "look at", takes: "looks at", taking: "looking at", took: "looked at" };

/** "Writing a book is a journey." */
export const isJourney = shape(
  look("is-a-journey", "buzzword", "strong", REASON),
  `(?:\\b(is|was|has been)|('s been|'s)) (?:such |quite |truly |really )?(?:an?|the) (?:${COUNT})?((?:${DESCRIBES}){0,2})journey(?: of (?!an?\\b|the\\b)[\\w-]+)?(?:,? not an? [\\w-]+)?(?! (?:to|from|home|back|by|of|time))\\b`,
  (match, reading, kind) => {
    const [whole, be, short, count, unit, about = ""] = match;
    const sentence = spanAt(reading.sentences, match.index);
    if (sentence && TRAVEL.test(reading.flat.slice(sentence.start, sentence.end))) return null;
    // "Life is a journey" is on the word list, mug and all.
    if (topicOf(about) || /\blife $/i.test(reading.flat.slice(0, match.index))) return null;
    const time = count ? `${count.toLowerCase()} ${unit!.toLowerCase()}s` : "time";
    return swap(kind, match.index, match.index + whole.length, `${TAKES[(be ?? short)!.toLowerCase()]} ${time}`);
  },
);
const TAKES: Readonly<Record<string, string>> = { is: "takes", was: "took", "'s": " takes", "has been": "has taken", "'s been": "'s taken" };

/** "Motherhood is a beautiful, messy, and exhausting journey." */
export const wildJourney = shape(
  look("is-a-journey", "buzzword", "strong", REASON),
  `(?:\\b(?:is|was|has been)|'s been|'s) ((?:such )?an? )((?:[\\w-]+, ){1,3}(?:(?:and|yet|but) )?[\\w-]+|[\\w-]+ (?:and|yet|but) [\\w-]+) journey\\b(?! (?:to|from|of|back|home)\\b)`,
  (match, reading, kind) => {
    const { start, end } = spanAt(reading.sentences, match.index) ?? { start: match.index, end: match.index };
    if (TRAVEL.test(reading.flat.slice(start, end))) return null;
    const [whole, lead, list] = match;
    const listAt = match.index + whole.lastIndexOf(list!);
    const stop = match.index + whole.length;
    return { ...kind, start: match.index, end: stop, edits: [{ start: listAt - lead!.length, end: listAt, text: "" }, { start: listAt + list!.length, end: stop, text: "" }] };
  },
);

/** "Your fitness journey starts here." and "Your journey to better skin starts with water." */
export const journeyStarts = shape(
  look("journey-starts", "sign-off", "strong", REASON),
  `\\b(your|the|my|our) (?:[\\w-]+ ){0,3}?journey( (?:to|towards?|of) (?:[\\w'-]+ ){1,4}?| )(?:starts|begins|continues) (here|today|now|with)\\b`,
  (match, reading, kind) => {
    const [whole, owner, goal = "", when] = match;
    if (when!.toLowerCase() !== "with") return swapAll(match, reading, kind, null, { dropsSentence: "always" });
    // "Better skin starts with water."
    if (goal.trim()) return swap(kind, match.index, match.index + whole.indexOf(goal) + goal.search(/ (?:to|towards?|of) /) + /^ \w+/.exec(goal)![0].length, null);
    return swapAll(match, reading, kind, STARTS_WITH[owner!.toLowerCase()]!);
  },
);
const STARTS_WITH: Readonly<Record<string, string>> = { your: "start with", the: "start with", my: "I start with", our: "we start with" };
