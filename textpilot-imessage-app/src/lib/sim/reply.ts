import type { Ask, World } from "./types";

/*
 * Reading the answer to "want me to?".
 *
 * This is where "nothing goes out without your yes" is kept. A yes is a whole
 * message that says go ahead and nothing else. A message that only has "book" or
 * "send" in it somewhere isn't one, so a phrasing nobody thought of costs the
 * visitor one more question. It can never cost them a booking.
 *
 * Everything here takes text that has been through `normalize`.
 */

/** What saying yes would do. "other" is for questions where nothing is at stake. */
export type Act = "book" | "buy" | "send" | "add" | "erase" | "other";

export type Answer =
  /** Go ahead. */
  | "yes"
  /** Don't, and stop asking. */
  | "no"
  /** Not now. The question stays open. */
  | "wait"
  /** They, or someone else, will do it. */
  | "mine"
  /** A question, which may or may not be about this. */
  | "asks"
  /** "Nice." Friendly, but not a decision. */
  | "weak"
  /** About this decision, and could be taken either way: "book it if they have parking". */
  | "unclear";

/* ---------------------------------------------------------------- the words */

const any = (...options: string[]) => `(?:${options.join("|")})`;
const whole = (...options: string[]) => new RegExp(`^${any(...options)}$`, "u");

/** A yes on its own, whatever the question. */
const CLEAR = whole(
  "y", "ya", "yes+", "yep+", "yeah+", "yup+", "yea", "aye", "sure(?: thing| why not)?", "please(?: do)?", "do (?:it|that|so)", "go (?:ahead|for it|on(?: then)?)",
  "let's (?:do (?:it|that|this)|go(?: for it)?)", "absolutely", "definitely", "certainly", "totally", "of course", "by all means", "(?:hell|heck) (?:yes|yeah)",
  "confirm(?:ed)?", "approved?", "deal", "why not", "make it (?:so|happen)", "(?:i'm|we're|count (?:me|us)) in", "(?:i|we) (?:do|would)",
  "(?:i|we)(?:'d| would) (?:love|like) (?:it|that|this|to)", "(?:i|we) want (?:it|this|that|this one|that one)", "lgtm", "(?:we're |you're )?good to go", "[👍👌✅🙌💯]+",
);

/** A yes when a question was just asked. After a piece of news it might only mean "nice". */
const AGREED = whole(
  "ok(?: then)?", "fine", "good", "great", "perfect", "lovely", "excellent", "brilliant", "all ?right", "(?:i )?love it",
  "(?:(?:that|it|this) )?(?:sounds|looks|seems|reads) (?:good|great|perfect|fine|lovely|right)(?: to me)?",
  "(?:that|it|this)(?:'s| is|'ll be| will be) (?:good|great|perfect|fine|lovely|ok|right)", "(?:(?:that|it|this) )?works(?: for (?:me|us))?",
  "(?:i'm |we're )?happy with (?:it|that|this)",
);

/** Pleasant noises. */
const NOISE = whole("no (?:problem|worries|biggie)", "cool", "nice(?: one)?", "sweet", "awesome", "amazing", "neat", "right", "correct", "exactly", "wow", "interesting", "got it", "noted", "oh+", "ah+", "ooh+", "[❤🎉🔥😍🙂😊😀😁🥳]+");
/** The ones that will do as a yes when nothing is at stake. */
const MILD = /^(?:cool|nice|sweet|awesome|neat|right|correct|exactly)\b/;

/** Said before or after an answer without changing it. */
const AROUND = whole("and", "then", "so", "well", "just", "now", "actually", "please", "thanks", "thank you", "cheers", "hm+", "um+", "uh+", "[🙏]+", "man", "mate", "buddy", "pilot", "text ?pilot");

const soft = (s: string) => CLEAR.test(s) || AGREED.test(s) || NOISE.test(s) || AROUND.test(s);

/** Said before a no or a wait: "ok wait, actually no". */
const BEFORE_NO = whole(
  "no+", "nope", "nah", "wait", "stop", "hm+", "actually", "sorry", "oh", "hey", "please", "ok", "yes", "yeah", "well", "so", "and", "but", "just", "um+", "uh+",
  "hang on", "hold on", "never ?mind", "on second thoughts?", "you know what", "i think", "honestly", "maybe", "for now",
);
const AFTER_NO = whole("thanks", "thank you", "please", "sorry", "actually", "after all", "for now", "then", "any ?more", "now", "today", "tonight", "ok", "yet", "man", "mate", "pilot");
/** What a "no" at the front turns the rest into: "no, that's fine". */
const NO_THANKS = whole("(?:that|it)(?:'s| is) (?:fine|ok|good|great|all|it|the one)", "all good", "(?:i'm|we're) (?:good|fine|ok|all set|set)", "(?:i|we)(?:'ll| will) (?:manage|live|pass|be fine)");

/** What saying yes is called, for each kind of decision, and what it can be said about. */
const ACTS: Record<Act, { alone?: string; verb: string; done: string; thing: string }> = {
  book: { alone: "book|reserve|confirm", verb: "book|reserve|confirm|take|grab|get|snag|lock|go with", done: "booked|reserved", thing: "table|reservation|booking|place|spot|restaurant" },
  buy: { alone: "book|buy|purchase|confirm|grab", verb: "book|buy|purchase|confirm|take|grab|get|snag|go with", done: "booked|bought", thing: "flights?|tickets?|fare|seat" },
  send: { alone: "send|fire away|ship", verb: "send|fire|ship|shoot|forward", done: "sent|texted|emailed|messaged|told|paid|asked", thing: "text|message|email|mail|note|draft|request|follow-?up|invite|reply" },
  add: { alone: "add|hold|save|schedule", verb: "add|hold|put|book|save|schedule|block", done: "added|scheduled", thing: "event|slot|time" },
  erase: { alone: "forget|erase|wipe", verb: "forget|erase|delete|clear|wipe", done: "erased", thing: "memor(?:y|ies)" },
  other: { verb: "do", done: "did", thing: "one" },
};

/** "Up to you" is a friend's way of saying yes, and it isn't one. */
const YOUR_CALL = "up to you|you decide|your call|whatever|you choose|you pick|surprise me|dealer's choice";

const TAIL = any("(?:with|on|using) (?:my|the)(?: usual| normal| regular| same)? card", "right now", "right away", "straight away", "immediately", "asap", "already", "for (?:me|us)", "anyway", "as(?: it)? is", "like that", "today", "now", "then");
const LEAD = any("you (?:can|may)", "feel free to", "(?:i|we) want(?: you)? to", "(?:i|we)(?:'d| would) (?:like|love)(?: you)? to", "you're (?:good|free|clear) to", "go ahead and", "please", "just", "let's");
const NEVER = any(
  "don't", "do not", "never", "not", "let's not", "better not", "(?:i'd |i would )?rather (?:not|you didn't)", "(?:you|we|i) (?:don't|do not|shouldn't)(?: (?:need|have) to)?", "no need to",
  "(?:i|we) (?:don't|do not) want(?: you)? to", "(?:can|could|would) (?:you|we) (?:please )?not",
);
/** One clause and no further: "don't send it, make it shorter" is more than a no. */
const REST = "[^,]*";

type Grammar = { go: RegExp; no: RegExp; wait: RegExp; mine: RegExp; about: RegExp };

function grammar(act: Act, names: string[]): Grammar {
  const { alone, verb, done, thing } = ACTS[act];
  const called = names.map((n) => n.replace(/[^\p{L}\p{N}' ]/gu, "."));
  const the = "(?:the|that|this|my|our)";
  const who = any(...(act === "send" ? called : []), "him", "her", "them");
  const it =
    act === "erase"
      ? any("everything", "it all", "all(?: of it)?", "them all")
      : any("it", "that", "this", "them", `${the} (?:${thing}|one)`, "(?:this|that) one", ...(act === "send" ? [] : called));
  const tail = `(?: ${TAIL})*`;

  const go = [
    `(?:${LEAD} )?(?:${verb})(?: (?:me|us))? ${it}(?: (?:in|on|back|off|over|out|away))?${tail}`,
    ...(alone ? [`(?:${LEAD} )?(?:${alone})${tail}`] : []),
    ...(act === "book" || act === "buy" ? [`(?:i|we)(?:'ll| will) (?:take|have|go with) ${it}${tail}`] : []),
    ...(act === "send"
      ? [
          `(?:${LEAD} )?(?:${verb})(?: ${it})?(?: (?:off|over|out|on))? to ${who}${tail}`,
          `(?:${LEAD} )?send ${who}(?: ${it})?${tail}`,
          `(?:${LEAD} )?(?:text|email|message|tell) ${any("him", "her", "them")}(?: (?:it|that))?${tail}`,
        ]
      : []),
    ...(act === "add" ? [`(?:${LEAD} )?(?:${verb})(?: ${it})? (?:to|on|in) (?:my|the) calendar${tail}`] : []),
  ];

  const verbs = `${verb}|do|go ahead|bother|proceed${act === "send" ? "|text|email|message|tell|say|ask" : act === "other" ? "|change|move|cancel|add|hold|text|tell|send|book|draft|touch|worry|remind|nudge|ping|save|put" : ""}`;
  const no = [
    "don't", "do not", "never", "let's not", "(?:better|rather|(?:i'd|i would) rather) not", "(?:i'd|i would) rather you didn't",
    `${NEVER}(?: (?:even|ever|actually|please|just))? (?:${verbs})\\b${act === "other" ? "(?: [^ ,]+){0,4}" : REST}`,
    "(?:i|we) (?:don't|do not|didn't|no longer)(?: really)? (?:want|need|like|fancy)(?: (?:it|this|that|them|one|to|you to|this one|that one|anything))",
    `(?:i|we) (?:don't|do not|no longer)(?: really)? (?:want|need) (?:the|that|this|a) (?:${thing})`,
    "(?:(?:i|we)(?:'ve| have)? )?changed (?:my|our) minds?",
    `(?:let (?:it|that|them) go|scratch that|(?:release|drop|scrap|discard|delete|bin|undo|cancel|forget|skip|leave|ditch|stop) (?:it|this|that|them|this one|that one|(?:the|that|this|my) (?:${thing})))(?: (?:there|alone|be|out))?`,
    `(?:(?:i|we)(?:'ll| will) |hard )?pass(?: on (?:it|that|this|this one|that one|the (?:${thing})))?`,
    "not (?:this|that)(?: (?:one|time))?", "not (?:for me|interested|necessary|really|happening|a chance)", "(?:absolutely|definitely|probably|maybe|of course|certainly) not", "(?:hell )?no",
    "no (?:way|need|chance|deal|longer)", "(?:i )?(?:don't|do not) think so", "i think not", "nothing", "cancel", "skip", "undo", "[👎❌🙅]+",
    ...(act === "erase" ? ["keep (?:it|them|everything|it all|all of it)"] : []),
  ];

  const until = any("yet", "now", "for now", `until\\b${REST}`, `till\\b${REST}`, `before\\b${REST}`, `without\\b${REST}`);
  const when = any(
    "later", "again", "(?:in|after) (?:a|an|\\w+) \\w+", "at \\S+(?: ?[ap]m)?", "on \\w+", "next \\w+", "(?:this|in the) \\w+",
    "(?:tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: (?:morning|afternoon|evening|night))?(?: (?:at|around) \\S+(?: ?[ap]m)?)?",
  );
  const wait = [
    "not (?:yet|now|right now|just yet|quite yet)", "not sure(?: [^ ,]+){0,5}", "(?:hold|hang) (?:on|up)(?: (?:a|one) \\w+)?", "hold off(?: (?:on|for) [^,]*)?", "wait(?: up)?(?: (?:a|one) \\w+)?",
    "(?:(?:just|give me|gimme|need|i need) )?(?:a|one|two) (?:secs?|seconds?|mins?|minutes?|moment|bit)", "brb", "in a (?:bit|minute|min|sec|second|while|moment)",
    `(?:let me|lemme|(?:i|we)(?:'ll| will))(?: just)? (?:think|check|see|ask|look|sleep|talk|speak|confirm|decide|let you know|get back|double[- ]check|run (?:it|this) by)\\b${REST}`,
    `(?:i|we)(?: need to| have to| want to| should|'d like to)(?: just)? (?:(?:think|sleep|decide)\\b${REST}|(?:check|ask|talk|speak|confirm|see|look)\\b(?:${REST} first| (?:with|it|that|this|to)\\b${REST}))`,
    `(?:i'm|i am|we're)(?: still)? (?:not sure|unsure|thinking|undecided|deciding|on the fence)\\b${REST}`, "(?:i )?(?:don't|do not) know(?: yet)?", "no idea(?: yet)?",
    "(?:maybe|perhaps|possibly|probably)(?: (?:later|tomorrow|not yet))?", "later(?: on)?", "(?:some )?(?:other|another) time",
    `(?:ask|text|tell|remind|nudge|ping) me(?: again)?(?: about (?:it|this|that))? ${when}`,
    `${any("don't", "do not", "never")} (?:${verbs})(?: (?:${it}|anything))?(?: (?:just|right|quite))? ${until}`,
    `(?:${verb}) ${it} (?:later|another time|some other time${act === "send" ? "" : "|tomorrow"})`,
  ];

  // Someone doing it needs an "it": "Jake can get there by 8" is about the time.
  const one = any("it", "that", "this", "one", "them", `(?:the|that|this|a) (?:${thing})`, "somewhere(?: else)?", "something(?: else)?", ...called, ...(act === "send" ? ["him", "her", "me", "us"] : []));
  const did = `${verbs}|handle|sort|deal with|take care of`;
  const mine = [
    `(?:i|we)(?:'ll| will|'d rather|'m going to| can| could| should|'d prefer to| want to)(?: just)? (?:${did})\\b${REST}\\b(?:myself|ourselves|on my own|online|in person)\\b${REST}`,
    `(?:let me|(?:i|we)(?:'ll| will)) (?:do|handle|sort|deal with|take care of) (?:it|this|that)(?: [^,]*)?`,
    "leave (?:it|this|that) (?:to|with) me(?: [^,]*)?", "(?:i|we)(?:'ve)? got (?:it|this|that) covered(?: [^,]*)?", "(?:i'm|we're) (?:on it|handling it|doing it)(?: [^,]*)?",
    `(?:(?:i|we|he|she|they|[\\p{L}']+)(?:'ve| have| has|'s)? )?already (?:(?:${done})(?: ${one}(?: [^,]*)?)?|(?:got|did|done|sorted|handled)(?: (?:it|that|this|one))?)`,
    `(?:it|that|this)(?:'s| is| has|'s been| has been) (?:already )?(?:been )?(?:${done}|done|sorted|taken care of|handled)`,
    `(?:let |my )(?!me\\b|us\\b)[\\p{L}']+(?: will| can|'ll| is going to)? (?:${did}) ${one}(?: [^,]*)?`,
    `(?!(?:you|i|we|it|this|that|what|which|who|how|if|when)\\b)[\\p{L}]+(?:'ll| will| can| could| should|'s going to| is going to| wants to) (?:${did}) ${one}(?: [^,]*)?`,
  ];

  return {
    go: whole(...go),
    no: whole(...no),
    wait: whole(...wait),
    mine: whole(...mine),
    about: new RegExp(`\\b(?:${verb})\\b(?: \\w+)? (?:it|this|that|them|this one|that one|(?:the|this|that|my)(?: \\w+)? (?:${thing}|one))\\b|^(?:yes|yeah|yep|sure|ok|maybe|i guess|i suppose|${YOUR_CALL})\\b`, "u"),
  };
}

const known = new Map<string, Grammar>();
function grammarFor(act: Act, names: string[]): Grammar {
  const key = `${act}|${names.join("|")}`;
  let g = known.get(key);
  if (!g) {
    // Names can be anything a visitor types, so don't collect them for ever.
    if (known.size > 60) known.clear();
    known.set(key, (g = grammar(act, names)));
  }
  return g;
}

/* ------------------------------------------------------------------ a text */

/** One text, ready for reading. */
export type Said = {
  /** Lower-cased, shorthand expanded, polite openers removed. For matching. */
  t: string;
  /** What they typed, same openers removed. For titles and messages. */
  raw: string;
  /** Like `t`, openers and all. "Ok" and "great" are answers too. */
  all: string;
  /** "Can you book it?" is a request, whatever the question mark says. */
  request: boolean;
};

/**
 * How sure we have to be that a text is about an open question.
 *
 * now:    it's the question that is open. Plain answers count.
 * before: they wandered away from it, so the text has to say what it's about.
 * last:   nothing else understood the text, so a hint is enough. Never enough for a yes.
 */
export type Pass = "now" | "before" | "last";

/* ---------------------------------------------------------------- the reader */

/** Nobody needs this many letters to say yes. */
const LONGEST = 120;

/** Takes small words off both ends: "yes, sounds good, book it please" leaves "book it". */
function peel(t: string, before: (s: string) => boolean, after = before): { core: string; off: string[] } {
  const off: string[] = [];
  // Punctuation only separates things here, so each phrase is a run of words between commas.
  let rest = t.replace(/[,.;:!?]+/g, " , ").replace(/\s+/g, " ").replace(/^[ ,]+|[ ,]+$/g, "");
  const take = (fits: (s: string) => boolean, end: boolean) => {
    const words = rest.split(" ");
    for (let n = Math.min(5, words.length); n > 0; n--) {
      const phrase = (end ? words.slice(-n) : words.slice(0, n)).join(" ");
      if (phrase.includes(",") || !fits(phrase)) continue;
      off.push(phrase);
      rest = (end ? words.slice(0, -n) : words.slice(n)).join(" ").replace(/^[ ,]+|[ ,]+$/g, "");
      return true;
    }
    return false;
  };
  while (rest && take(before, false));
  while (rest && take(after, true));
  return { core: rest.replace(/ , /g, ", "), off };
}

const QUESTION =
  /^(?:what|when|where|who|whose|why|how|which|is|are|am|was|were|does|did|do (?:you|i|we|they)|can (?:i|we|they|it|he|she|this|that)|could (?:i|we|they|it|be)|should|would (?:it|you|they|i|we)|will (?:it|you|they|there|he|she|i|we|this|that)|has|have (?:you|they|we)|any)\b/;

export type Context = {
  /** What the thing or the person might be called. */
  names?: string[];
  /** The last thing said was a question, so "great" answers it. */
  asked?: boolean;
};

/** `raw` keeps the question mark. Leave it off when the text was a request: "can you book it?" */
export function readAnswer(t: string, raw: string, act: Act, { names = [], asked = true }: Context = {}): Answer | undefined {
  if (!t || t.length > LONGEST) return undefined;
  const g = grammarFor(act, names);

  const { core: refusal, off: before } = peel(t, (s) => BEFORE_NO.test(s), (s) => AFTER_NO.test(s));
  const { core: plain } = peel(t, () => false);
  // "I'll ask him" puts it off. "I'll ask him myself" takes it over.
  if (/\b(?:myself|ourselves|on my own)\b/.test(refusal) && g.mine.test(refusal)) return "mine";
  if (g.wait.test(refusal) || g.wait.test(plain)) return "wait";
  if (g.no.test(refusal) || g.no.test(plain)) return "no";
  const refused = before.some((s) => /^(?:no+|nope|nah|stop|never ?mind)$/.test(s));
  if (refused && (!refusal || NO_THANKS.test(peel(t, (s) => BEFORE_NO.test(s), () => false).core))) return "no";

  if (/^why not$/.test(plain)) return "yes";
  if (/\?\s*$/.test(raw) || QUESTION.test(plain)) return "asks";
  if (g.mine.test(refusal)) return "mine";

  const { core, off } = peel(t, soft);
  if (core) return g.go.test(core) || CLEAR.test(core) ? "yes" : g.about.test(plain) ? "unclear" : undefined;
  if (off.every((s) => AROUND.test(s) && !CLEAR.test(s))) return undefined;
  return off.some((s) => CLEAR.test(s) || (asked && AGREED.test(s))) ? "yes" : "weak";
}

/** The whole text first, since an opener can be the answer, then without its openers. */
function readBoth(s: Said, act: Act, context: Context): Answer | undefined {
  const raw = s.request ? s.raw.replace(/[?\s]+$/, "") : s.raw;
  const whole = readAnswer(s.all, raw, act, context);
  return whole && whole !== "unclear" && whole !== "asks" ? whole : readAnswer(s.t, raw, act, context);
}

/* ------------------------------------------------------- was it the last thing said */

export function lastSaid(w: World): string {
  const m = w.messages.findLast((x) => x.from === "pilot" && x.kind === "text");
  return m?.kind === "text" ? m.text : "";
}
const isQuestion = (text: string) => /\?\s*$/.test(text);

/** The open question is also the last thing TextPilot said, so "great" answers it. */
export const justAsked = (w: World) => w.asked && isQuestion(lastSaid(w));
/** It has asked something else since: "Want me to tell Sam?" A bare "yes" is about that. */
const askedElse = (w: World) => !w.asked && isQuestion(lastSaid(w));

/* ----------------------------------------------- questions with nothing at stake */

/** Good enough for "want me to prep you?". Anything that books, buys or sends goes through `readFor`. */
export function readReply(w: World, s: Said, pass: Pass = "now"): Answer | undefined {
  if (pass !== "now" || askedElse(w)) return undefined;
  const asked = justAsked(w);
  const said = readBoth(s, "other", { asked });
  return said === "weak" && asked && MILD.test(s.all) ? "yes" : said;
}

/** A yes, a no or a kind word when nothing is waiting for one. */
export const readNoise = (s: Said) => readBoth(s, "other", { asked: false });

/* ------------------------------------------------------------- which question */

/** "Jake, Sam and Ana" and what else they might be called. One of them alone isn't all of them. */
const people = (to: string) => {
  const names = to.toLowerCase().split(/, | and /);
  return names.length > 1 ? [to.toLowerCase(), "everyone", "everybody", "the group", "all of them", "all three", "both(?: of them)?"] : [names[0], names[0].split(" ")[0]];
};

/** The decision a question is waiting for, if a yes to it would do something. */
export function stake(a: Ask): { act: Act; names: string[] } | undefined {
  switch (a.id) {
    case "table": {
      const place = a.place.toLowerCase().replace(/’/g, "'");
      return { act: "book", names: place ? [...new Set([place, place.replace(/^the /, ""), place.replace(/^the /, "").split(" ")[0]])] : [] };
    }
    case "fare":
      return { act: "buy", names: ["the flight to new york", "the new york flight"] };
    case "receipt":
      return { act: "send", names: ["jake"] };
    case "outbound":
      return { act: "send", names: people(a.to) };
    case "event-pick":
      return { act: "add", names: [] };
    case "forget-all":
      return { act: "erase", names: [] };
    default:
      return undefined;
  }
}

/** How the visitor answered a decision. There is no undoing a wiped memory, so only a plain yes will do for that. */
export function readDecision(w: World, a: Ask, s: Said): Answer | undefined {
  const at = stake(a);
  return readBoth(s, at?.act ?? "other", { names: at?.names, asked: justAsked(w) && a.id !== "forget-all" });
}

/** Whether a text says which decision it's about: "book it", "send it to Jake". A bare "yes" could be for anything. */
export function names(a: Ask, t: string): boolean {
  const at = stake(a);
  if (!at) return false;
  const { verb, done, thing } = ACTS[at.act];
  const called = at.names.filter(Boolean).map((n) => n.replace(/[^\p{L}\p{N}' ]/gu, "."));
  return new RegExp(`\\b(?:${[verb, done, thing, ...(at.act === "send" ? ["text|email|message|tell"] : []), ...called].join("|")})\\b`, "u").test(t);
}

/** Whether a text starts out on that decision: "book it if there's parking", "sure, I guess". */
export function opensWith(a: Ask, t: string): boolean {
  const at = stake(a);
  return at !== undefined && new RegExp(`^(?:${LEAD} )?(?:${ACTS[at.act].verb})\\b|^(?:yes+|yeah+|yep|sure|ok|fine|maybe|i guess|i suppose|${YOUR_CALL})\\b`, "u").test(t);
}

/** The same, for a question that may not be the one they have in mind. Then the text has to say so. */
export function readFor(w: World, a: Ask, s: Said, pass: Pass): Answer | undefined {
  if (pass === "last") return undefined;
  return (pass === "now" && !askedElse(w)) || names(a, s.t) ? readDecision(w, a, s) : undefined;
}

/* ------------------------------------------------------ staying on the subject */

export const wordList = (...lists: (string | Iterable<string>)[]) => new Set(lists.flatMap((l) => (typeof l === "string" ? l.toLowerCase().split(/[^\p{L}\p{N}']+/u) : [...l])).filter(Boolean));

/** True when every word is one you'd use while still talking about the same thing. Numbers always are. */
export function only(text: string, words: Set<string>): boolean {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .split(/[^\p{L}\p{N}']+/u)
    .every((x) => !x || words.has(x) || /^\d+(?:[ap]m?|ish|st|nd|rd|th)?$/.test(x));
}

/** What people put in front of an answer: "ok, and then". */
export const LEAD_IN = "(?:(?:ok|yes|yeah|no|sure|now|and|then|please|actually|sorry|wait|well|so)[, ]+)*";

/** For a text nothing else understood: "I'm not after anything cheaper" isn't asking for a cheaper place. */
export const NEGATED = /\b(?:don't|do not|doesn't|didn't|isn't|not|never|no|without|won't|wouldn't|stop)\b/;

/** Words around a time that is an answer and nothing more: "um, let's say five-ish please". */
export const SMALL_TALK = wordList(`
  yes yeah yep ok okay sure no nah please thanks thank you so um uh hmm oh well actually just then and or but maybe perhaps probably i i'd i'll guess think say let's how what about
  make it that this set for at on in by around about sometime anytime any time do try can could would will be is it's that's works work good best better fine great perfect like prefer rather want need to me my us we
  the a an ish or something instead right exactly sharp
`);
