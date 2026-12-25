import { capitalize } from "../../text";
import type { Span, VoiceFact } from "../../types";
import type { Corpus } from "./corpus";
import { pluralOf, type SaidLine } from "./said";

/**
 * Facts are the one thing a draft may repeat as true, so each pattern below is
 * narrow on purpose: first person, a number or a credential, and wording that
 * still reads as grammar once it is lifted out. When in doubt it stays out.
 */
export interface FoundFact extends VoiceFact, Span {
  doc: number;
}

/* ---------------------------- Building blocks -------------------------- */

const N = "([\\u00A3$\\u20AC\\u20B9\\u00A5]?\\d[\\d,.]*[km%]?)";
const ABOUT = "(?:(about|around|over|more than|nearly|almost|like|at least) )?";
const MONTH = "january|february|march|april|may|june|july|august|september|october|november|december";
const UNIT = "minutes|hours|days|weeks|months|years";
const TIME = `(this year|this month|this week|this summer|this winter|this season|last year|last month|last week|last summer|last winter|so far|in total|in my career|since \\w+(?: \\d{4})?|in (?:${MONTH}|\\d{4})|in (?:one|a|an|\\d+) (?:minute|hour|day|week|month|year|afternoon|weekend|${UNIT}))`;
/** Up to four describing words and a noun, with nothing that starts a new clause. */
const GLUE =
  "(?:a|an|the|and|or|but|so|i|i've|i'm|you|we|he|she|it|they|my|your|his|her|their|our|to|for|with|in|on|at|of|from|by|since|until|because|if|when|while|that|which|who|this|these|those|is|are|was|were|be|been|have|has|had|do|did|just|also|then|now|not|out|up|more|different|times|time|per|each|every|people|things?|percent|last|before|after|within|using|without|online|again|already|back|down|off|over)";
const NOUN = `(?!${GLUE}\\b)[\\p{L}][\\p{L}'-]*`;
const NOUNS = `(${NOUN}(?: ${NOUN}){0,3})`;

/** Past forms and what they turn into after a noun: "12 cakes baked". */
const DONE: Readonly<Record<string, string>> = Object.fromEntries(
  (
    "tested tried coached trained taught helped baked made built sold photographed shot edited designed planned delivered visited restored renovated painted " +
    "knitted sewn grown raised published launched interviewed reviewed cooked filmed styled audited fixed repaired installed hiked climbed played recorded " +
    "produced treated rescued lost saved earned counted finished completed cut translated shipped sent packed poured posted hosted organised organized donated " +
    "adopted fostered walked cycled opened refurbished upcycled mended tiled wired groomed tattooed catered brewed roasted harvested planted read written run"
  )
    .split(" ")
    .map((form) => [form, form])
    .concat([["wrote", "written"], ["rewrote", "rewritten"], ["sewed", "sewn"], ["grew", "grown"], ["ran", "run"]]),
);
const DONE_WORD = `(${Object.keys(DONE).join("|")})`;

/** "I photographed weddings for twelve years" is "12 years photographing weddings". */
const DOING: Readonly<Record<string, string>> = {
  photographed: "photographing", taught: "teaching", trained: "training", coached: "coaching", baked: "baking", sold: "selling", built: "building",
  designed: "designing", managed: "managing", ran: "running", cooked: "cooking", painted: "painting", played: "playing", fixed: "fixing", wrote: "writing",
  edited: "editing", treated: "treating", planned: "planning", cut: "cutting", restored: "restoring", grew: "growing", recruited: "recruiting", styled: "styling",
};

/** Someone wishing, guessing or quoting isn't stating a fact. */
const NOT_A_CLAIM =
  /\b(?:if i|when i|i wish|i want|i wanted|i'd|i would|i could|i might|i may|i should|i'll|i will|going to|gonna|hoping|imagine|pretend|supposedly|apparently|he says|she says|they say|he said|she said|they said|claims?|allegedly|used to think|not sure|i think|i guess|i dreamed|i dreamt)\b/i;

const JOBS =
  "nurse|midwife|doctor|gp|surgeon|dentist|hygienist|dietitian|dietician|nutritionist|physio|physiotherapist|physical therapist|chiropractor|osteopath|therapist|psychologist|counsellor|counselor|psychiatrist|pharmacist|paramedic|vet|teacher|lecturer|professor|tutor|coach|personal trainer|pt|yoga teacher|yoga instructor|pilates instructor|chef|baker|pastry chef|barista|bartender|sommelier|butcher|farmer|gardener|florist|landscaper|plumber|electrician|carpenter|joiner|builder|roofer|mechanic|engineer|architect|surveyor|interior designer|designer|graphic designer|illustrator|artist|photographer|videographer|filmmaker|editor|writer|author|copywriter|journalist|translator|developer|software engineer|data analyst|product manager|project manager|accountant|bookkeeper|tax adviser|tax advisor|financial adviser|financial advisor|mortgage broker|solicitor|lawyer|paralegal|barrister|recruiter|estate agent|realtor|hairdresser|hairstylist|stylist|barber|makeup artist|nail tech|beautician|esthetician|aesthetician|dermatologist|tattoo artist|tattooist|seamstress|tailor|potter|jeweller|silversmith|musician|music teacher|singer|dancer|wedding planner|event planner|celebrant|dog trainer|groomer|pilot|firefighter|police officer|social worker|carer|doula|childminder|scientist|biologist|chemist|physicist|researcher|historian|librarian|bookseller|marine biologist|sleep consultant|lactation consultant|locksmith|beekeeper";
const TITLE = "(?:registered|qualified|certified|chartered|licensed|trained|former|retired|senior|head|freelance|self-taught|practising|practicing|consultant|clinical|student|junior|mobile|paediatric|pediatric|children's|secondary school|primary school)";
const PLACE = "bakery|shop|studio|salon|cafe|café|restaurant|farm|agency|practice|clinic|gym|bookshop|brewery|garage|nursery|store|business|company|barbershop|florist|allotment";

/* ---------------------------- Wording it ------------------------------- */

interface Draft {
  text: string;
  number: string | null;
  kind: VoiceFact["kind"];
}

type Reader = (match: RegExpExecArray, context: { niche: string }) => Draft | null;

const hedge = (word: string | undefined) => {
  const key = word?.toLowerCase();
  if (!key) return "";
  if (key === "like" || key === "around" || key === "about") return "about ";
  return key === "almost" ? "nearly " : `${key} `;
};
const withMonths = (text: string) => text.replace(new RegExp(`\\b(?:${MONTH})\\b`, "gi"), (month) => capitalize(month.toLowerCase()));
const tail = (time: string | undefined) => (time ? ` ${withMonths(time.toLowerCase())}` : "");
const isVague = (nouns: string) => /^(?:of|years?|months?|weeks?|days?|hours?|minutes?|seconds?|times?|things?|people|ways?|steps?|tips?|reasons?|miles?|kilomet(?:re|er)s?|km|met(?:re|er)s?|laps?|more|other|new|old|big|good|bad|quid|grand)$/i.test(nouns);

/** "Tool" becomes "AI tools" when the niche is AI tools. */
function qualified(noun: string, niche: string): string {
  const many = pluralOf(noun.toLowerCase());
  return niche.toLowerCase().endsWith(` ${many}`) ? niche : many;
}

const say = (pattern: string) => new RegExp(pattern, "iu");

/* ---------------------------- What people say about themselves --------- */

const PATTERNS: readonly (readonly [RegExp, Reader])[] = [
  // "That's tool number 41 I've tested this year"
  [
    say(`\\b([\\p{L}-]+) number ${N} (?:that )?(?:i've|i have) ${DONE_WORD}(?: ${TIME})?`),
    ([, noun, count, verb, time], { niche }) => ({ text: `${count} ${qualified(noun!, niche)} ${DONE[verb!.toLowerCase()]}${tail(time)}`, number: count!, kind: "count" }),
  ],
  // "I've paid off £18,000 of debt in three years"
  [
    say(`\\b(?:i|we|i've|we've) (paid off|cleared) ${ABOUT}${N}(?: (?:dollars|pounds|euros))?(?: (?:of|in) (${NOUN}(?: ${NOUN})?))?(?: in ${N} (${UNIT}))?`),
    ([, , about, count, what, span, unit]) => ({
      text: `${hedge(about)}${count} of ${what ?? "debt"} paid off${span ? ` in ${span} ${unit!.toLowerCase()}` : ""}`,
      number: count!,
      kind: "result",
    }),
  ],
  // "I went from 3 clients to 40 in six months"
  [
    say(`\\b(?:i|we) went from ${N} (?:${NOUNS} )?to ${N}(?: ${NOUNS})?(?: (in \\d+ (?:${UNIT})))?`),
    ([, from, first, to, second, time]) => (first || second ? { text: `from ${from} ${first ?? second} to ${to}${tail(time)}`, number: to!, kind: "result" } : null),
  ],
  // "Last month we shipped 1,400 candles", "I've tested 41 AI tools this year"
  [
    say(`(?:\\b((?:last|this) (?:week|month|year|spring|summer|autumn|winter|season)) (?:, )?)?\\b(?:i've|i have|we've|we have|i|we) (?:now |already |personally |just |probably )?${DONE_WORD} ${ABOUT}${N} ${NOUNS}( online)?(?: ${TIME})?`),
    ([, early, verb, about, count, nouns, online, time]) =>
      isVague(nouns!)
        ? null
        : { text: `${hedge(about)}${count} ${nouns} ${DONE[verb!.toLowerCase()]}${online ?? ""}${tail(time ?? early)}`, number: count!, kind: "count" },
  ],
  // "I see about forty faces a week"
  [
    say(`\\b(?:i|we) (?:see|teach|coach|train|treat|bake|make|cook|shoot|photograph|edit|write|read|answer|groom|walk|cut|serve|sell|pour|pack|feed|host|run|fix) ${ABOUT}${N} ${NOUNS} (?:a|per|every|each) (day|week|month|year)`),
    ([, about, count, nouns, unit]) => (isVague(nouns!) ? null : { text: `${hedge(about)}${count} ${nouns} a ${unit!.toLowerCase()}`, number: count!, kind: "count" }),
  ],
  // "In fourteen years of practice I have yet to..."
  [
    say(`\\b(?:in|after|with) (?:my )?${ABOUT}${N} years (of|as a|as an|in) ${NOUNS}(?: ,)? (?:i|i've|i'm|we|we've)\\b`),
    ([, about, count, link, nouns]) => ({ text: `${hedge(about)}${count} years ${link!.toLowerCase()} ${nouns}`, number: count!, kind: "credential" }),
  ],
  // "I was a nurse for eleven years", "I've been a teacher for twenty years"
  [
    say(`\\b(?:i've been|i have been|i was) (a|an) ${NOUNS} for ${ABOUT}${N} years`),
    ([, article, nouns, about, count]) => ({ text: `${hedge(about)}${count} years as ${article!.toLowerCase()} ${nouns}`, number: count!, kind: "credential" }),
  ],
  // "I photographed weddings for twelve years"
  [
    say(`\\bi (${Object.keys(DOING).join("|")}) ${NOUNS} for ${ABOUT}${N} years`),
    ([, verb, nouns, about, count]) => ({ text: `${hedge(about)}${count} years ${DOING[verb!.toLowerCase()]} ${nouns}`, number: count!, kind: "credential" }),
  ],
  // "I've been baking sourdough for 12 years"
  [
    say(`\\b(?:i've|i have|we've|we have) been ([\\p{L}]+ing(?: ${NOUN}(?: ${NOUN})?)?) for ${ABOUT}${N} (years|months)`),
    ([, doing, about, count, unit]) =>
      /^(?:going|trying|thinking|meaning|waiting|asking|wondering|using|doing|having|getting|looking|telling|saying|feeling)\b/i.test(doing!)
        ? null
        : { text: `${hedge(about)}${count} ${unit!.toLowerCase()} of ${doing}`, number: count!, kind: "credential" },
  ],
  [
    say(`\\b(?:i've|i have) been sober for ${ABOUT}${N} (years|months|days)`),
    ([, about, count, unit]) => ({ text: `${hedge(about)}${count} ${unit!.toLowerCase()} sober`, number: count!, kind: "time" }),
  ],
  // "I spent ten years as a chef"
  [
    say(`\\b(?:i|i've|i have) (?:spent|worked) (?:for )?${ABOUT}${N} years ((?:as an?|in|[\\p{L}]+ing)) ${NOUNS}`),
    ([, about, count, link, nouns]) => ({ text: `${hedge(about)}${count} years ${link!.toLowerCase()} ${nouns}`, number: count!, kind: "credential" }),
  ],
  // "I learned English at 24", "I started running at 51"
  [
    say(`\\bi (learned|learnt|started|took up|quit|opened) ((?:to )?${NOUN}(?: ${NOUN})?) at (?:age )?(\\d{2})\\b(?! (?:am|pm|o'clock|degrees|pounds|quid|a|per|minutes|hours|miles|%))`),
    ([, verb, what, age]) => ({ text: `${verb!.toLowerCase()} ${what} at ${age}`, number: age!, kind: "time" }),
  ],
  [say(`\\bi was diagnosed (?:with ([\\p{L}]+) )?at (\\d{2})\\b`), ([, what, age]) => ({ text: `diagnosed ${what ? `with ${what} ` : ""}at ${age}`, number: age!, kind: "time" })],
  // "We started this in my mum's garage in 2019"
  [
    say(`\\b(?:i|we) (started|opened|launched|founded) (?:this|it|the \\w+|my \\w+|our \\w+) ((?:in|from|at|on) (?:my|our|a|the) ${NOUN}(?: ${NOUN}){0,2} )?in (\\d{4})`),
    ([, verb, where, year]) => ({ text: `${verb!.toLowerCase()} ${where ?? ""}in ${year}`, number: year!, kind: "time" }),
  ],
  // "I haven't bought a stock cube since March"
  [
    /\b(?:i|we) (?:haven't|have not) (had|bought|used|needed|paid for|thrown away|missed|lost|ordered|touched) (?:an? |any |the |another |single )*((?!it\b|that\b|this\b|one\b|them\b)[\p{L}'-]+(?: (?!since\b)[\p{L}'-]+){0,3}) since (\w+(?: \d{4})?)/iu,
    ([, verb, nouns, when]) => ({
      text: `no ${nouns}${verb!.toLowerCase() === "had" ? "" : ` ${verb!.toLowerCase()}`}${tail(`since ${when}`)}`,
      number: null,
      kind: "result",
    }),
  ],
  // "It took me nineteen more prompts to get a form that actually sends"
  [
    say(`\\bit took (?:me|us) ${ABOUT}(?:another )?${N} (more )?${NOUNS} (to (?:[\\p{L}\\d'-]+ ?){2,8})`),
    ([, about, count, more, nouns, goal]) => ({ text: `${hedge(about)}${count} ${more ?? ""}${nouns} ${goal!.trim()}`, number: count!, kind: "count" }),
  ],
  // "I did three years of receipts in one afternoon"
  [
    say(`\\b(?:i|we) did ${N} (${UNIT}) of ${NOUNS} in (one|a|an|\\d+) (minute|hour|day|week|afternoon|morning|weekend|evening|${UNIT})`),
    ([, count, unit, nouns, span, end]) => ({ text: `${count} ${unit!.toLowerCase()} of ${nouns} done in ${span} ${end}`, number: count!, kind: "result" }),
  ],
  // "I got a homepage in four minutes"
  [
    say(`\\b(?:i|we) got ((?:an? )?${NOUN}(?: ${NOUN}){0,3}) in ${ABOUT}${N} (minutes|hours|days|weeks|months)`),
    ([, thing, about, count, unit]) => ({ text: `${thing} in ${hedge(about)}${count} ${unit!.toLowerCase()}`, number: count!, kind: "result" }),
  ],
  // "i got basil until october from one two pound pot"
  [
    say(`\\b(?:i|we) got ([\\p{L}-]+(?: [\\p{L}-]+)?) (until|from) ((?:${MONTH}))(?: from ((?:one|a|\\d+) (?:[\\p{L}\\d-]+ ){0,3}[\\p{L}]+?)(?= on | in | and | ,|$))?`),
    ([, thing, link, end, source]) =>
      /^(?:it|this|that|them|some|so|really|to|a|the|an)\b/i.test(thing!)
        ? null
        : { text: `${thing}${tail(`${link} ${end}`)}${source ? ` from ${source}` : ""}`, number: null, kind: "result" },
  ],
  // "i found levis for six pounds"
  [
    say(`\\b(?:i|we) (?:found|got|bought) ((?:an? |some |these |this )?${NOUN}(?: ${NOUN}){0,2}) for ${ABOUT}${N} (pounds|dollars|euros|quid|pence|cents)`),
    ([, thing, about, count, unit]) => ({ text: `${thing!.replace(/^(?:some|these|this) /i, "")} for ${hedge(about)}${count} ${unit!.toLowerCase()}`, number: count!, kind: "result" }),
  ],
  // "This curry costs four pounds and feeds five of us". Without the second half it's a price tag, not something they did.
  [
    say(`\\bthis ([\\p{L}-]+(?: [\\p{L}-]+)?) costs? (?:me |us )?${ABOUT}${N}(?: (pounds|dollars|euros|quid|pence|cents))? and (feeds|serves|makes|lasts) ${N}(?: (days|weeks|portions|people))?`),
    ([, thing, about, count, unit, verb, served, what]) => ({
      text: `a ${thing} for ${hedge(about)}${count}${unit ? ` ${unit.toLowerCase()}` : ""} that ${verb!.toLowerCase()} ${served}${what ? ` ${what}` : ""}`,
      number: count!,
      kind: "result",
    }),
  ],
  // "I ran my first marathon at 51"
  [
    say(`\\bi (?:ran|finished|did|completed|sold|published|opened|played) my (first ${NOUN}(?: ${NOUN})?) at (?:age )?(\\d{2})\\b`),
    ([, what, age]) => ({ text: `${what} at ${age}`, number: age!, kind: "time" }),
  ],
  // "I've got three kids", "I run two salons"
  [
    say(`\\b(?:i've got|i have got|i have|i got|i own|i run|we run|we own) ${N} (kids|children|boys|girls|sons|daughters|dogs|cats|horses|chickens|hens|hives|allotments|shops|salons|studios|stores|cafes|restaurants|bakeries|companies|businesses)\\b`),
    ([, count, who]) => ({ text: `${count} ${who!.toLowerCase()}`, number: count!, kind: "credential" }),
  ],
  [
    say(`\\b(?:i'm|i am) (?:a |an )?(?:busy |single |working |proud )?(mum|mom|dad|mother|father|parent) (?:of|to) ${N}\\b`),
    ([, who, count]) => ({ text: `${who!.toLowerCase()} of ${count}`, number: count!, kind: "credential" }),
  ],
  // "I'm a registered dietitian", "I work as a nurse"
  [
    say(`\\b(?:i'm|i am|i work as|i trained as|i qualified as|as) (?:a |an )((?:${TITLE} ){0,2}(?:${JOBS}))\\b(?=(?: ,)? (?:i|i've|here|in|for|with|at|and i|and i've|and we|so i)\\b| ,|$)`),
    ([, job]) => ({ text: job!.toLowerCase(), number: null, kind: "credential" }),
  ],
  [
    say(`\\b(?:i|we) (?:run|own|founded|started) (?:a|an|my own|our own) ((?:small |little |tiny |family |independent |online |mobile |two-person )?(?:[\\p{L}-]+ )?(?:${PLACE}))\\b`),
    ([, place]) => ({ text: `runs a ${place!.toLowerCase()}`, number: null, kind: "credential" }),
  ],
];

/** Every pattern needs one of these, so most lines can be skipped at a glance. */
const WORTH_A_LOOK = /\d|\b(?:i'm|i am|as an?|i work|i trained|i qualified|haven't|have not|run|own|founded|started|got)\b/i;

const MAX_FACTS = 6;
const ORDER: Record<VoiceFact["kind"], number> = { credential: 0, count: 1, result: 2, time: 3 };

export function findFacts(corpus: Corpus, lines: readonly SaidLine[], niche: string): FoundFact[] {
  if (!corpus.isEnglish) return [];
  const found: FoundFact[] = [];
  for (const line of lines) {
    if (!WORTH_A_LOOK.test(line.text)) continue;
    for (const [pattern, read] of PATTERNS) {
      const match = pattern.exec(line.text);
      if (!match) continue;
      const before = line.text.slice(0, match.index + match[0].length);
      const insideQuote = (line.text.slice(0, match.index).match(/"/g) ?? []).length % 2 === 1;
      if (line.line.question || insideQuote || NOT_A_CLAIM.test(before)) continue;
      const draft = read(match, { niche });
      if (!draft || draft.text.split(/\s+/).length > 16) continue;

      const doc = corpus.docs[line.doc]!;
      const text = capitalize(draft.text.replace(/\bi\b/g, "I").replace(/\s+/g, " ").trim());
      if (found.some((fact) => fact.text.toLowerCase() === text.toLowerCase())) continue;
      found.push({ ...draft, text, ...line.span(match.index, match[0].length), doc: line.doc, transcriptId: doc.id, quote: line.line.text });
      break;
    }
  }
  return found.sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || Number(b.number !== null) - Number(a.number !== null)).slice(0, MAX_FACTS);
}
