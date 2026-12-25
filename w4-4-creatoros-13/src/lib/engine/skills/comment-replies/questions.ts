import { isVerb } from "../../brief/verbs";
import { ADVERBS, CLAUSE_OPENERS, DETERMINERS, PREPOSITIONS } from "../../brief/words";
import type { Message } from "./message";
import { echo, embed, said, slot } from "./wording";

/** What kind of answer someone is waiting for. */
export type QuestionKind =
  | "name"
  | "place"
  | "cost"
  | "duration"
  | "temperature"
  | "frequency"
  | "amount"
  | "why"
  | "how"
  | "works"
  | "yourself"
  | "verdict"
  | "either"
  | "trouble"
  | "personal"
  | "link"
  | "unclear"
  | "open";

export interface Question {
  kind: QuestionKind;
  /** Their question, without what came before or after it. */
  text: string;
  /** The gap only the creator can fill: "[app name]". */
  slot: string;
  /** What it is about, safe to say back: "app", "frozen gnocchi". */
  noun: string | null;
  /** The part of a yes or no question worth repeating: "On wool". */
  part: string | null;
  plural: boolean;
  past: boolean;
}

/* ---------------------------- Finding the question --------------------- */

const OPENER =
  "(?:how|what|what's|which|when|when's|where|where's|who|who's|whose|why|do|does|did|is|are|was|were|can|could|would|will|should|have|has|any|anyone|(?:isn't|aren't|don't|doesn't|won't)(?= (?:i|you|we|they|it|he|she|this|that|the|these|those)\\b))";
const BEFORE =
  "(?:^|[.!?,;:\\n)\\u00B7] ?|\\b(?:so|but|and|ok|okay|wait|hi|hiya|heya|hey|hello|sorry|also|then|though|please|help|god|love|video|gone|babe|hun|girl|mate|random|amazing|gorgeous|lovely|beautiful|obsessed|now|yellow|wrong|jk) )";
const START = new RegExp(`${BEFORE}(${OPENER} .*)$`, "s");
/** Ways of asking that come before the question itself: "Any idea if…", "When you say rest it, …". */
const ROUNDABOUT =
  /\b(?:any(?:one|body)? (?:idea|know|got any idea)|does any(?:one|body) know|do you (?:know|happen to know)|(?:can|could) you tell me|(?:just |was )?(?:wondering|wondered|curious)|not sure|(?:i )?(?:need|dying|want|would love|love) to know|tell me|remind me|(?:can|may|could) i (?:just )?ask|mind if i ask|when you say [^,]{2,40},) (?=(?:if|whether|how|what|which|when|where|who|why|is|are|do|does|the name of)\b)/;

/** Cuts "sorry if this is a dumb question but" off the front and a second question off the end. */
function questionIn(tidy: string): string {
  const polite = tidy
    .replace(/^.*?\b(?:dumb|quick|random|genuine|serious|one|stupid|silly) question,?(?: but)? /, "")
    .replace(/^.*?(?=\b(?:any|anyone|anybody|does any(?:one|body)|do you (?:know|happen)|(?:can|could) you tell me|wondering|wondered|curious|when you say|need to know|dying to know|want to know|love to know|tell me|remind me|can i (?:just )?ask|may i ask|mind if i ask)\b)(.*)$/s, (whole, rest: string) => {
      const start = ROUNDABOUT.exec(rest);
      return start ? rest.slice(start.index + start[0].length).replace(/^the name of/, "what is the name of").replace(/^if /, "whether ") : whole;
    });
  const asks = new RegExp(`${BEFORE}${OPENER}\\b`);
  const parts = polite.match(/[^.!?]+(?:[.!?]+(?! )|[.!?]+|$)/g) ?? [polite];
  // The sentence with the question mark, if there is one. People explain themselves first.
  const marked = parts.find((part) => part.includes("?") && asks.test(part.trim()));
  const sentence = (marked ?? parts.find((part) => asks.test(part.trim())) ?? polite).replace(/[.!?]+\s*$/, "").trim();
  const from = /^(?:if|whether) /.test(polite) ? sentence.trim() : (START.exec(sentence.trim())?.[1] ?? sentence.trim());
  return from
    // "Which size did you go for, I'm 5'4": what comes after is about them.
    .replace(/, (?=(?:i'm|i am|i've|mine|my|we|we're|she|she's|he|he's|they're|asking|trying|thinking|because)\b).*$/, "")
    .replace(/ x+$/, "")
    .replace(/ (?:if you don't mind me asking|if you don't mind|please|though|thank you|lol)\s*$/g, "")
    .replace(/ (?:or|and)$/, "")
    .replace(/ or (?=(?:is|do|does|are|can|should|would|will|did|nah|no|not|what|something)\b).*$/, "")
    .replace(/[\s,.!?]+$/, "")
    .trim();
}

/* ---------------------------- What it is about ------------------------- */

const NOUN_END = /^(?:is|are|was|were|do|does|did|can|could|would|should|will|you|your|i|it|its|we|they|that|this|these|those|the|my|a|an|there|here|called|again|please|though|for|from|in|on|at|with|about|to|if|when|because|and|or|but|so|too|now|used|use|using)$/;
const NOT_A_THING = /^(?:it|this|that|these|those|they|them|one|ones|thing|things|stuff|you|he|she|happens|happened|else|about|time|mean|did|if|when|kind|sort|type|catch|point|difference|do|does)$/;

/** Up to three words that name something: "paint colour", "green chair". */
function thingAfter(text: string): string | null {
  const kept: string[] = [];
  for (const raw of text.trim().split(/\s+/)) {
    const word = raw.replace(/[^\p{L}\p{N}'-]/gu, "");
    const isCan = /^cans?$/.test(word) && /^(?:watering|tin|oil|petrol|paint|spray|rubbish|trash|beer)$/.test(kept.at(-1) ?? "");
    if (!word || (NOUN_END.test(word) && !isCan) || CLAUSE_OPENERS.has(word) || (kept.length > 0 && PREPOSITIONS.has(word))) break;
    kept.push(word);
    if (kept.length === 4 || word !== raw) break;
  }
  while (kept.length > 0 && (ADVERBS.has(kept.at(-1)!) || DETERMINERS.has(kept.at(-1)!))) kept.pop();
  const name = kept.join(" ");
  return !name || kept.length > 3 || NOT_A_THING.test(kept.at(-1)!) ? null : echo(name, 3);
}

const NAMED =
  /\b(?:app|apps|tool|tools|software|website|site|programme|program|platform|brand|song|music|track|font|filter|preset|book|podcast|show|film|game|shop|store|company|place|cafe|restaurant|hotel|mic|microphone|camera|lens|laptop|phone|printer|machine|oven|pan|knife|blender|mixer|car|bike|paint|shade|stain|varnish|variety|breed|yarn|wool|fabric|pattern|seeds?|plant|plants|rose|tomato|trainers|shoes|jacket|jumper|dress|lipstick|foundation|serum|shampoo|product|products|supplement|plugin|template|model|film stock)$/;

/** "app name" for things with a name, "which tray it is" for the rest. */
function nameSlot(noun: string, plural = false, past = false): string {
  if (/ (?:name|brand|size|colour|color|length|width|weight|model|make)$/.test(noun)) return slot(noun);
  return slot(NAMED.test(noun) ? `${noun} name` : `which ${noun} ${plural ? (past ? "they were" : "they are") : past ? "it was" : "it is"}`);
}

const STUFF_TO_LINK = /^(?:link|recipe|pattern|template|list|pdf|guide|prompt|code|discount code|tutorial|playlist|file)s?$/;

/* ---------------------------- Kinds ------------------------------------ */

/** Things people have rather than own: "what's your morning routine". */
const OWN_WAY = /^what(?:'s| is| was) your ((?:\w+ ){0,2}(?:routine|setup|secret|process|method|plan|diet|workflow|approach|strategy|schedule|story|trick|take|opinion|goal|job|advice))\b/;
const FAVOURITE = /^(?:what|which|who)(?:'s| is| are| was| were)? your (?:all time |absolute |current )?favou?rite\b ?(.*)$/;
/** "Do you ever get nervous?" is about them. "Do you need a mic?" is about anybody. */
const ABOUT_THE_CREATOR = /^whether you(?:'re|'ve)? (?!can|could|should|need|have to|get to|would)/;

const PERSONAL =
  /\bhow old (?:are you|is (?:your|the) (?:dog|cat|baby|son|daughter|kid|little one))|\bwhere (?:do|does|did) you (?:live|grow up)|\bwhere are you (?:from|based)|\bare you (?:married|single|from|pregnant|irish|scottish|welsh|english|american|australian|a teacher|a doctor|a nurse)|\bwhat do you do for (?:work|a living)|\byour (?:real|full|last) name\b|\bhow tall\b|\bwhat's your (?:dog|cat|name|age|star sign|accent)|\b(?:dog|cat|baby|son|daughter)'?s? name\b/;
const TROUBLE =
  /\b(?:what (?:did i do|am i doing|have i done|went) wrong|(?:mine|my \w+(?: \w+)?|it|they)(?:'s| is| has| keeps?| was| are| have)? (?:keeps?|kept|went|gone|going|came out|coming out|turned|turning|won't|isn't|smells?|cracked|split|sank|collapsed|stuck|sticking|burnt|dying|died)\b)/;
const VERDICT =
  /\b(?:worth (?:it|paying|the|getting|buying|trying|learning|doing|a)|should i (?:buy|get|bother|switch|upgrade|try|pay)|any good|(?:is|are) (?:it|this|they|these|that) (?:any )?(?:good|legit|better|overrated|a (?:scam|gimmick))|better than|(?:would|do) you (?:actually |really )?recommend|which (?:one )?(?:would|do) you (?:pick|recommend|choose|prefer)|or nah|the catch)\b/;

/** The two things they are choosing between: "plain flour or self raising", "record the call or just join it". */
function eitherOf(text: string): string | null {
  const match = /^(.*?\S) or (\S.*)$/.exec(text);
  if (!match) return null;
  const right = match[2]!.split(" ");
  const left = match[1]!.split(" ");
  if (right.length > 6) return null;
  const isAction = isVerb(right.find((word) => !ADVERBS.has(word) && word !== "just") ?? "", "base") && right.length > 1;
  const opensWithPreposition = PREPOSITIONS.has(right[0]!) || /^(?:after|before)$/.test(right[0]!);
  const startsHere = (at: number) => {
    const before = left[at - 1]!;
    if (isAction) return isVerb(left[at]!, "base") && /^(?:it|i|you|we|they|to|just|do|does)$/.test(before);
    if (opensWithPreposition) return PREPOSITIONS.has(left[at]!);
    return isVerb(before, "base") || /^(?:is|are|was|were|be|it|them|you|i|we|they|using|used|with|the|a|this|that)$/.test(before);
  };
  let from = left.length - 1;
  while (from > 0 && left.length - from < (isAction ? 6 : 4) && !startsHere(from)) from--;
  const options = `${left.slice(from).join(" ")} or ${right.slice(0, 5).join(" ")}`;
  return options.replace(/^(?:this|that|it|them) (?=\S+ (?:\S+ )?or )/, "");
}

const WORKS = /^(?:do|does|will|would|can|could|is|are|did|should)n?'?t? (?:it|this|that|they|these|those|the \w+(?: \w+)?)(?: still| also| even| actually| really)? (?:(?:work|fit|go|count|apply|hold up|ship|run|do|be|ok|okay|good|fine|suitable|safe|alright)s?) (if|with|on|for|in|without|when|as|to|through|over|under|after|during) (.+)$/;
const CAN_I = /^(?:can|could|should|may|do|would) (?:i|we|you|one|people)(?: also| still| just| actually| really| even| need to| have to)* (?!need|have|ever|recommend|think|know|mean|sell|offer)(.+)$/;

function yesOrNoPart(text: string): string | null {
  // "Use parmesan?" is a strange answer to "do I have to use parmesan".
  if (/\b(?:have|need) to\b/.test(text)) return null;
  const works = WORKS.exec(text);
  if (works) return echo(`${works[1]} ${works[2]}`, 8);
  const using = /^(?:can|could|would|should) (?:i|we|you) (?:use|swap in|add|put in|try|substitute) (.+?)(?: (?:instead|in|for|with|on)\b.*)?$/.exec(text)?.[1];
  if (using) return echo(using, 4);
  const action = CAN_I.exec(text)?.[1];
  return action && action.split(" ").length <= 4 && isVerb(action.split(" ")[0]!, "base") && !/^you\b/.test(action) ? echo(action, 4) : null;
}

const about = (kind: QuestionKind, text: string, gap: string, more: Partial<Question> = {}): Question => ({
  kind,
  text,
  slot: gap,
  noun: null,
  part: null,
  plural: /\b(?:are|were|these|those|they)\b/.test(text),
  past: /\b(?:was|were|did)\b/.test(text),
  ...more,
});

const asGap = (text: string, fallback: string) => slot(embed(text) ?? fallback);

/** Reads what they want to know. `author` keeps the gap unique when nothing else does. */
export function readQuestion(message: Message, author: string): Question {
  const text = questionIn(message.tidy);
  const mine = author ? `your answer to ${author}` : "your answer";
  const bare = /^(?:the )?([a-z]+(?: [a-z]+)?)\s*\?*$/.exec(message.tidy.trim())?.[1];

  if (bare && !/^(?:how|what|why|when|where|who|which|really|seriously|huh|hello|thoughts|same|again|and|part two)\b/.test(bare)) {
    const noun = bare.replace(/ (?:name|please)$/, "");
    if (/^(?:price|cost|prices)$/.test(noun)) return about("cost", bare, slot("what it costs"));
    if (/^(?:link|links)$/.test(noun)) return about("link", bare, slot("where to find the link"));
    if (STUFF_TO_LINK.test(noun)) return about("link", bare, slot(`where to find the ${noun}`), { noun });
    return about("name", bare, nameSlot(noun), { noun });
  }
  if (/^(?:how|what|why|when|where|who|which|huh)?\??$/.test(text) || text.split(" ").length < 2) return about("unclear", text, slot(mine));
  const how = /^how come (.+)$/.exec(text)?.[1];
  if (how) return about("why", text, slot(`why ${how}`));
  const supposing = /^(?:and |but |so |what )*if (.+)$/.exec(text)?.[1];
  if (supposing) return about("open", text, slot(`what happens if ${supposing}`));
  const favourite = FAVOURITE.exec(text);
  if (favourite) {
    const thing = thingAfter(favourite[1]!);
    return about("either", text, slot(thing ? `your favourite ${thing}` : "your favourite"));
  }
  const own = OWN_WAY.exec(text)?.[1];
  if (own) return about("open", text, slot(`what your ${own} is`));
  const file = /\b(?:link|recipe|pattern|template|list|pdf|guide|prompt|code|tutorial|playlist|spreadsheet)\b/.exec(text)?.[0];
  if (file && /^where(?:'s| is| can)|any chance|\bhave (?:a|the|you)\b/.test(text)) {
    return about("link", text, slot(`where to find the ${file}`), { noun: file === "link" ? null : file });
  }

  if (PERSONAL.test(text)) return about("personal", text, asGap(text, mine));
  if (TROUBLE.test(message.tidy) && !/^(?:how much|which|where|who)\b/.test(text)) return trouble(message, text, mine);

  const measure = readMeasure(text, mine);
  if (measure) return measure;
  const named = readName(text, message);
  if (named) return named;
  if (/^which (?:one )?of\b/.test(text)) return about("either", text, asGap(text, mine));
  if (VERDICT.test(message.tidy)) return about("verdict", text, slot(embed(text) ?? "whether you'd recommend it"));

  const either = eitherOf(message.tidy.replace(/[?!.\s]+$/, "").replace(/^.*[?!.] /, ""));
  if (either && !/^(?:is|do|does|are|nah|no|not|what|something|anything|so)\b/.test(either.split(" or ")[1]!)) return about("either", text, slot(either));

  const topic = /^(?:what|how) about (.+)$/.exec(text)?.[1];
  if (topic) return about("open", text, slot(`what you'd say about ${topic}`));
  const options = /^any ((?:good |other |quick )?(?:alternatives?|tips?|recommendations?|advice|ideas?|suggestions?) (?:to|for|on|about|with) .+)$/.exec(text)?.[1];
  if (options) return about("open", text, slot(options));
  if (/^why\b/.test(text)) return about("why", text, asGap(text, mine));
  if (/^how\b/.test(text)) return about("how", text, asGap(text, mine));

  const embedded = embed(text);
  if (ABOUT_THE_CREATOR.test(embedded ?? "")) return about("yourself", text, slot(embedded!));
  if (/^whether/.test(embedded ?? "")) return about("works", text, slot(embedded!), { part: yesOrNoPart(text) });
  return about("open", text, slot(embedded ?? mine));
}

function readMeasure(text: string, mine: string): Question | null {
  const charged = /^(?:how much (?:is it |are they )?for|what (?:are|is) your (?:prices?|rates?|fees?|charges?)(?: for)?) ?(.*)$/.exec(text);
  if (charged) return about("cost", text, slot(charged[1] ? `what you charge for ${charged[1]}` : "what you charge"));
  if (/^what(?:'s| is| was) the damage\b/.test(text)) return about("cost", text, slot("what it cost"), { past: true });
  if (/^how long\b/.test(text)) return about("duration", text, asGap(text, mine));
  if (/^(?:how hot|what (?:temp|temperature|heat|gas mark))\b/.test(text)) return about("temperature", text, slot("the temperature"));
  if (/^how (?:often|many times)\b/.test(text)) return about("frequency", text, asGap(text, mine));
  const charge = /^how much (?:do|would|did) (?:you|they|people) (?:charge|ask|pay|spend)\b.*$/.exec(text);
  if (charge) return about("cost", text, asGap(text.replace(/^how much/, "what"), "what it costs"));
  const cost = /^how much (?:is|was|are|were|does|do|did|would) (?:the |your |that |this )?(.*?)(?: cost| costs| be| to buy| go for| set)?(?: you| them)?(?: back)?$/.exec(text) ?? /^what (?:does|did|do) (?:the |your |that |this )?(.+?) cost\b/.exec(text);
  if (cost) {
    const noun = thingAfter(cost[1]!);
    return about("cost", text, slot(noun ? `what the ${noun} cost` : "what it cost"), { noun });
  }
  const amount = /^how (?:much|many) (.+)$/.exec(text);
  const noun = amount && thingAfter(amount[1]!);
  return amount && noun ? about("amount", text, asGap(text, `how much ${noun}`), { noun }) : null;
}

function readName(text: string, message: Message): Question | null {
  const whereGot =
    /^where(?:'s| is| are| was)? (?:the |that |your |this |those |these )?(.+?) from\b/.exec(text) ??
    /^where (?:did|do|can|could|would) (?:you|i|we) (?:get|buy|find|order|source|pick up) (?:the |that |your |this |those |these |a |an |some )?(.+)$/.exec(text);
  if (whereGot) {
    const noun = thingAfter(whereGot[1]!);
    const plural = noun !== null && /[^s]s$/.test(noun);
    return about("place", text, slot(noun ? `where the ${noun} ${plural ? "are" : "is"} from` : "where it's from"), { noun, plural });
  }
  const maker = /^who (?:makes|made|sells) (?:the |that |your |those )?(.+)$/.exec(text);
  if (maker) {
    const noun = thingAfter(maker[1]!);
    return about("name", text, slot(noun ? `who makes the ${noun}` : "who makes it"), { noun, plural: false });
  }
  const kindOf = /^(?:which|what) (?:kind|type|sort|brand|make|model|colour|color|size|variety) (?:of )?(.+)$/.exec(text);
  const attribute = /^(?:which|what) (size|colour|color|brand|make) (?!is\b|are\b|was\b|were\b|did\b|do\b|of\b)/.exec(text)?.[1];
  const sizeOf = /^(?:which|what) (size|colour|color|brand|make|model|variety|length|width|weight|thickness) (?:is|are|was|were) (?:the |that |your |this |those )?(.+)$/.exec(text);
  if (sizeOf) {
    const noun = thingAfter(sizeOf[2]!);
    return about("name", text, slot(noun ? `${noun} ${sizeOf[1]}` : `the ${sizeOf[1]}`), { noun: noun ? `${noun} ${sizeOf[1]}` : sizeOf[1]!, plural: false });
  }
  const match =
    kindOf ??
    /^which ((?!one\b|of\b).+)$/.exec(text) ??
    /^what(?:'s| is| was| are| were) (?:the name of )?(?:the|that|your|this|those|these) (.+)$/.exec(text) ??
    /^what ((?!is\b|are\b|do\b|does\b|did\b|happens\b|about\b|if\b|would\b|can\b|should\b|makes\b|made\b|time\b|else\b|you\b|i\b|a\b|an\b).+)$/.exec(text);
  const noun = match && thingAfter(match[1]!.replace(/^name of (?:the |that |your )?/, ""));
  if (!noun) return null;
  const typed = said(message, message.tidy.indexOf(noun), message.tidy.indexOf(noun) + noun.length);
  const plural = /[^s]s$/.test(noun) && /\b(?:are|were|those|these)\b/.test(text);
  const past = /\b(?:was|were|did)\b/.test(text);
  if (attribute) return about("open", text, slot(`what ${attribute} ${noun} ${/[^s]s$/.test(noun) ? "they are" : "it is"}`));
  return about("name", text, nameSlot(noun, plural, past), { noun: echo(typed, 3) ?? noun, plural });
}

function trouble(message: Message, text: string, mine: string): Question {
  const state = /\b(?:went|gone|going|came out|turned|coming out) (?:all |really |so |a bit |very )?([a-z]+)\b/.exec(message.tidy)?.[1];
  const keeps = /\bkeeps? ([a-z]+ing)\b/.exec(message.tidy)?.[1];
  const wont = /\bwon't ([a-z]+)\b/.exec(message.tidy)?.[1];
  const gap = state
    ? `why it goes ${state}`
    : keeps
      ? `why it keeps ${keeps}`
      : wont
        ? `why it won't ${wont}`
        : /\bwrong\b/.test(text)
          ? "what went wrong"
          : (embed(text) ?? mine);
  const part = state ? echo(state, 1) : keeps ? echo(keeps, 1) : null;
  return about("trouble", text, slot(gap), { part });
}
