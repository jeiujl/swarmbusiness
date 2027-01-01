import { fileNoteIn } from "@/lib/attached";
import type { OpenOrder } from "@/lib/desk";
import { splitMessages } from "@/lib/engine/messages";
import { sentencesOf } from "@/lib/engine/sentences";
import { textRows, type TextRow } from "@/lib/engine/rows";
import { atomize, plain } from "@/lib/engine/text";
import { lostBecause, OTHER_REASON } from "@/lib/export/lost";
import type { Quote, SourceDoc, Span } from "@/lib/types";

/**
 * What a customer says about a quote we sent. The button that closes a quote goes
 * by this, so a yes is only a yes when nothing beside it changes the order, and
 * what cannot be told is left to a person.
 */

export type AnswerKind =
  /** They take it as it is. */
  | "yes"
  /** They do not take any of it. */
  | "no"
  /** They want it with a change, or take a part of it. */
  | "changes"
  /** A question, or nothing that can be told. */
  | "asks";

export interface QuoteAnswer extends Span {
  kind: AnswerKind;
  /** The words it goes by. Empty when they wrote none of their own. */
  words: string;
}

const words = (list: string) => list.trim().split(/\s*\n\s*/).join("|");
const any = (list: string, flags = "") => new RegExp(String.raw`(?<![a-z\d-])(?:${words(list)})(?![a-z])`, flags);

/* ------------------------------------------------------------------ */
/* Their own words                                                     */
/* ------------------------------------------------------------------ */

/** How our own paper and the mail around it begin when they come back with no mark in front. Out of a PDF it stands in columns. */
const OUR_TITLE = /(?:^|\s{2,})quote q-?\d{4,9}(?:, revision \d{1,3})?$/;
const OUR_ROWS = /(?:^|\s{2,})good through\b|^to order, reply with\b/;
const OUR_MAIL = /^your quote is attached: \d|^to order, reply with (?:a go-ahead|your po number)\b|^we have your order[.,] (?:po\b|send us your po number\b|with a question, call\b)/;
const SMALL_PRINT = /\bintended (?:only |solely )?(?:for|recipients?)\b|\bconfidential(?:ity)?\b|\bprivileged\b/;

/** The rows a customer wrote himself, without our quote under them and without the small print. */
function ownRows(rows: TextRow[]): TextRow[] {
  const end = rows.findIndex(
    ({ text }, i) =>
      OUR_MAIL.test(text) || SMALL_PRINT.test(text) || (OUR_TITLE.test(text) && rows.slice(i + 1, i + 14).some((row) => OUR_ROWS.test(row.text))),
  );
  return end < 0 ? rows : rows.slice(0, end);
}

/** A message, and the files that came with it. The rows that name them are ours. */
function withFiles(rows: TextRow[]): { message: TextRow[]; files: TextRow[] } {
  const noteOf = ({ text }: TextRow) => (text.startsWith("[") ? fileNoteIn(text) : null);
  const at = rows.findIndex((row) => ["file", "unread"].includes(noteOf(row)?.kind ?? ""));
  const isTheirs = (row: TextRow) => noteOf(row) === null;
  return at < 0 ? { message: rows.filter(isTheirs), files: [] } : { message: rows.slice(0, at).filter(isTheirs), files: rows.slice(at).filter(isTheirs) };
}

/** "Hi Renee,", "Good morning all -" */
const HELLO = /^(?:hi|hey|hello|hola|dear|good (?:morning|afternoon|evening|day)|morning|afternoon|evening)\b(?:[^,.!:;?]{0,30}(?:[,.!:;]|-(?=\s))|(?: [a-z'-]{1,14}){0,2}$)\s*/;
/** "Hey Renee yes go ahead" */
const HELLO_NAME = /^(?:hi|hey|hello|hola|dear) \p{Lu}\p{Ll}{1,14}\s+/iu;
/** "Renee, please ..." */
const A_NAME = /^\p{Lu}\p{Ll}{1,14}(?: \p{Lu}\p{Ll}{1,14})?(?:\s?[,:]|\s-)\s+/u;
/** Words that can stand there and are no name. More than one of a thing is none either. */
const NO_NAME =
  /^(?:yes|yep|yeah|yup|ok|okay|sure|no|nope|nah|approved|accepted|confirmed|agreed|thanks|thank|please|pls|sorry|also|so|well|great|perfect|correct|right|good|sounds|looks|unfortunately|actually|and|but|then|just|only|cancel|hold|po|quote|quotation|absolutely|definitely|too|way|not|si|adelante|gracias|after|since|go|skip|take|add|everything|nothing|all|line|item|order|same|again|fyi|ps|update|question|change|one|two|three|breaker|belt|motor|filter|wire|fuse)\b|^\p{L}+s(?:\s|$|[,:])/iu;

interface Said extends Span {
  /** In plain lower case, single spaced. */
  text: string;
}

const spaced = (text: string) => text.replace(/\s+/g, " ").trim();

/** "Go ahead Renee, PO 5512": the name is nothing they want. */
const CALLED = /(?<=\b(?:go ahead|go for it|good to go|proceed|yes|yep|ok|okay|it|them|please|thanks) )\p{Lu}\p{Ll}{1,14}(?=\s?(?:[,.!;?-]|$))/giu;
const withoutName = (written: string, said: string): string =>
  written.length !== said.length ? said : [...written.matchAll(CALLED)].reduce((rest, { 0: name, index }) => (/^\p{Lu}/u.test(name) ? rest.slice(0, index) + " ".repeat(name.length) + rest.slice(index + name.length) : rest), said);

/** How much of a sentence is its greeting: "Hi all, are you open on Friday?" */
export function helloIn(raw: string, text = plain(raw)): number {
  const hello = (HELLO.exec(text) ?? HELLO_NAME.exec(raw))?.[0].length ?? 0;
  const name = NO_NAME.test(raw.slice(hello)) ? 0 : (A_NAME.exec(raw.slice(hello))?.[0].length ?? 0);
  const all = hello + name;
  return all + /^\s*/.exec(text.slice(all))![0].length;
}

/** Their sentences, each without a greeting in front of it. */
function saidIn(raw: string, text: string, rows: TextRow[]): Said[] {
  return sentencesOf(text, rows).flatMap(({ start, end }): Said[] => {
    const from = start + helloIn(raw.slice(start, end), text.slice(start, end));
    return from < end ? [{ start: from, end, text: withoutName(spaced(raw.slice(from, end)), spaced(text.slice(from, end))) }] : [];
  });
}

/* ------------------------------------------------------------------ */
/* What a word is about                                                */
/* ------------------------------------------------------------------ */

/** All of the quote, a part of it, or something else altogether. */
type About = "all" | "part" | "other";

const THE = String.raw`(?:(?:the|this|that|my|our|your|all|of|entire|whole|full|complete|above|attached|existing|open|rest of|el|la|los|las|su) )*`;
/** What can follow a verb that has no object of its own: "cancel, the job got pulled". */
const NO_OBJECT =
  /^(?:$|[.,;:!?)(-]|(?:because|cause|cuz|since|as|so|we|i|they|he|she|due|if|when|until|till|for now|per|thanks?|thx|ty|and|or|but|then|today|tomorrow|now|by|asap|at|from|unless|please|pls|right away|later|earlier|already|any ?time|after|before|on (?:us|me)|man|brother|bro|bud|buddy|sir|ma'?am|boss|guys|this (?:time|week|morning|afternoon)|the (?:customer|job|owner|gc|client|project|boss|inspector) (?:is|was|got|has|had|went|just|cancel\w*|pulled|backed|changed|decided|fell|wants?|said))\b)/;
/** "The one before it", "my earlier order": not this quote. */
const ANOTHER =
  /^(?:(?:the|my|our|that|this|your) )?(?:(?:other|previous|earlier|old|older|prior|first|last|duplicate|second|extra|original) (?:one|order|quote|po|request|e-?mail|version|copy)s?|(?:one|order|quote|request|po) (?:before|prior|from (?:before|last|yesterday|mon|tues|wednes|thurs|fri|satur|sun))|e-?mails?|account|appointment|meeting|call)\b/;
const NUMBERED = new RegExp(String.raw`^${THE}(?:(?:order|quote|quotation|request|number|no\.?|#) ?)*(?:q[- ]?|(?<=(?:quote|quotation|number|no\.|#) ?))(\d{4,9})\b`);
const WHOLE = new RegExp(
  String.raw`^${THE}(?:(?:order|quote|quotation|request|rfq|job|bid|deal|project|proposal|list|lot|thing|material|materials|stuff|package|purchase order|p\.?o\.?|(?:items|lines|parts|goods)(?! ?#?\d))\b|(?:it|this|that|them|'?em|these|those|everything|all|both|one)(?= all\b| one\b| already\b| later\b| before\b| after\b| please| pls| now| asap| today| tomorrow| off\b| out\b| over\b| up\b| on\b| for\b| from\b| at\b| to\b| by\b| and\b| or\b| but\b| because| since| as\b| so\b| with\b| we\b| i\b| this\b| that\b| then\b| in\b| here\b| right\b| if\b| when\b| anymore| any more|[^\w ]|\s*$))`,
);
/** "The order for the GFIs", "the quote on line 3": a part of it after all. */
const OF_A_PART =
  /^ (?:for|on|of|in|from|with) (?:lines? ?#?\d|items? ?#?\d|(?:the|those|these) (?!(?:[a-z\d'-]+ ){0,3}(?:job|project|site|house|building|unit|school|shop|panel|quote|order|customer)\b|whole\b|entire\b))/;

/** What the words behind a verb are about. `mine` are the numbers this quote goes by. */
function aboutWhat(rest: string, mine: Set<string>): About {
  const said = rest.trimStart().replace(/^(?:(?:please|pls|just|also|now|us|me|for (?:us|me)|with|on(?! (?:us|me)\b)|to|for) |w\/ ?)+/, "");
  if (NO_OBJECT.test(said) || mine.has(/^\d{4,9}(?![\w-])/.exec(said)?.[0] ?? "")) return "all";
  if (ANOTHER.test(said)) return "other";
  const number = NUMBERED.exec(said)?.[1];
  if (number) return mine.has(number) ? "all" : "other";
  const whole = WHOLE.exec(said);
  if (!whole) return "part";
  const named = /q[- ]?(\d{4,9})\b/.exec(said.slice(whole[0].length, whole[0].length + 24))?.[1];
  if (named && !mine.has(named)) return "other";
  return OF_A_PART.test(said.slice(whole[0].length)) ? "part" : "all";
}

/** What stands in front of "is too high" or "is dead" in the same breath. */
function beforeIt(said: string, at: number): About {
  const clause = said.slice(0, at).split(/[,;:]|\b(?:and|but|because|since|so)\b/).at(-1)!.trim();
  if (/\b(?:lines?|items?) ?#?\d/.test(clause)) return "part";
  const thing = /(?:^|\b(?:on|for|of) )(?:the|those|these|that) ([a-z\d'"/-]+)/.exec(clause)?.[1];
  return thing && !/^(?:quote|quotation|order|job|bid|project|price|prices|pricing|numbers?|total|customer|owner|client|gc|whole|entire|boss|deal|one|rest|work|contract|thing|request)$/.test(thing) ? "part" : "all";
}

/* ------------------------------------------------------------------ */
/* Yes, no, and what changes                                           */
/* ------------------------------------------------------------------ */

const ELSE = String.raw`(?:someone|somebody|some one|another|a different|a diff|the other|other|one of the other|your competitor|graybar|rexel|grainger|menards|lowe'?s|(?:the )?home depot|ferguson)`;
/** They took it somewhere else. The words behind it say how much of it. */
const TOOK_ELSEWHERE = any(
  String.raw`
  (?:went|going|gone|go|decided) with ${ELSE}(?: (?:else|supplier|place|store|branch|house|vendor|guys?|company|outfit|quote|bid)){0,2}
  (?:went|going|go|gone) (?:in )?(?:another|a different|the other|other) (?:way|route|direction)
  (?:went|going|gone) elsewhere
  (?:gave|giving|awarded|give) (?:it|this|these|the (?:job|order|work|bid)) to
`,
  "g",
);
/** "Bought it at Grainger", "found them cheaper". What they bought stands in the middle. */
const BOUGHT_ELSEWHERE = any(
  String.raw`
  (?:bought|buying|ordered|ordering|found|finding|got|getting|picked up|purchased|purchasing|sourced|sourcing)\b([^.!?;,]{0,40}?) (?:elsewhere|somewhere else|some place else|someplace else|(?:from |at |with )?(?:someone|somebody) else|cheaper|for less|(?:from |at |with )(?:another|a different|the other|our other) (?:supplier|place|store|branch|house|vendor|guys?|company|outfit)|online|(?:at|from) (?:graybar|rexel|grainger|menards|lowe'?s|(?:the )?home depot|ferguson|amazon))
`,
  "g",
);
const PASSES = any(
  String.raw`
  (?:we'?ll|i'?ll|we will|i will|will|going to|gonna|have to|had to|decided to|want to|need to|we|i'?m|we'?re|gotta)(?: (?:have to|just|probably|going to|gonna))? pass(?:ing)?(?! (?:it|this|that|them|these|the quote|q-?\d+) (?:on|along|to|over)\b)(?! (?:along|over|on to|through|out|by|inspection)\b)
  pass(?:ing)? on(?! to\b)
`,
  "g",
);
const NOT_GOING = any(
  String.raw`
  (?:not|won'?t|wont|will not|never|no longer|isn'?t|aren'?t|can'?t|cannot|can not)(?: (?!but\b)[a-z']+){0,3}? (?:mov(?:e|ing) (?:forward|ahead)|go(?:ing)? (?:forward|ahead|through)|proceed(?:ing)?|order(?:ing)?|buy(?:ing)?|pursu(?:e|ing)|happening|accept(?:ing)?)
  not (?:interested|needed|necessary|this time)
  (?:no longer|don'?t|dont|do not|won'?t|wont|will not|not going to|not gonna)(?: be)? (?:need(?:ed|ing)?|use|using|want(?! (?:to|you)\b))
  decided (?:not to (?:do|go (?:ahead|forward|with)|(?:move|moving) (?:ahead|forward)|proceed|order|buy|use|build)|against)
`,
  "g",
);
const JOB_DIED = any(
  String.raw`
  (?:lost|didn'?t (?:get|win|land)|did not (?:get|win|land)) (?:the|that|this|our) (?:(?!line|item)[a-z'-]+ ){0,2}?(?:job|bid|work|contract|project|customer)
  lost (?:it|out|this one|that one)
  (?:beat|undercut) (?:you|your (?:price|quote|number))
  (?:fell|fallen) (?:through|apart)
  (?:job|project|deal|bid|work|customer|owner|client|gc) (?:has |just |was |is |got )?(?:went away|backed out|pulled (?:out|the plug)|changed (?:his|her|their) mind)
  (?:customer|owner|client|gc) (?:has |just |has just |have )?(?:cancell?ed|pulled|killed)
  (?:is|was|got|has been|been|'s|are|now) (?:all )?(?:dead|cancell?ed|killed|scrapped|shelved|off the table|called off)
  (?:job|project|it|order) (?:is |was |got |has been )pulled
  (?:job|project|deal) is off
`,
  "g",
);
const TOO_DEAR = any(
  String.raw`
  (?:too|way too|a (?:bit|little) too|still too|much too) (?:high|expensive|pricey|steep|much|rich)(?! (?:trouble|work|time))
  (?:over|above|out of|outside) (?:our|my|the|their|his|her) (?:budget|price range)
  (?:you'?re|you are|you were|(?:price|prices|pricing|numbers?|total) (?:is|are|was|were)) (?:really |pretty |a (?:bit|little) |way |still )?high
  (?:can'?t|cannot) afford
`,
  "g",
);
const PLAINLY_NO = any(
  String.raw`
  no,? thank(?:s| you)
  no[- ]go(?: on)?
  (?:it'?s|it is|that'?s|that is|is|be) a (?:hard )?no
  not this time
  maybe next time
  not interested
  no gracias
  muy caro
`,
  "g",
);
/** "No.", "Nope, thanks", "Q-10428: no" */
const ONLY_NO = /^(?:no|nope|nah|never ?mind|nvm|forget it|pass)(?:[ ,.!]+(?:thanks?|thank you|thx|sorry|for now|on (?:this|that|it)(?: one)?|this time)){0,3}[ ,.!]*$|[:-] ?(?:no|nope|pass)[ .!]*$/;
const NO_TO = /(?:^|[,;:] ?|\b(?:and|but) )no (?:to|on|for)\b/g;
/** Verbs that take something off. What stands behind them says whether it is the whole quote. */
const TAKES_OFF = any(
  String.raw`
  cancel(?:l?ed|l?ing|en|e|ar|ation of)?
  void(?:ed)?
  scrap
  scratch
  kill
  nix
  skip
  omit
  remove
  delete
  strike
  drop(?! (?:it|them|this|these|those|everything|the order|q-?\d+) (?:off|at|by)\b| ?ship)
  forget(?: about)?
  never ?mind
  disregard
  ignore
  exclude
  call(?:ed|ing)? (?:it |this |that )?off
`,
  "g",
);
/** "Take the GFIs off", "leave line 3 out" */
const LEAVES_OUT = /(?<![a-z\d-])(?:take|leave|pull|knock|cut|get|quitar?|quitale) ((?!it off\b|a look\b|care\b)[^.,;!?]{1,40}?)(?: |^)(?:off|out|de la)(?![a-z])|(?<![a-z\d-])(?:take|leave|pull|knock) (?:off|out)( [^.,;!?]{1,40})/g;
const HOLDS = /(?<![a-z\d-])hold(?: off)?(?: on)?(?= (?!off\b|on\b))/g;

/** They take it, with nothing more said. */
const TAKES = any(
  String.raw`
  go(?:ing)? ahead(?: (?:with|on))?
  go for it
  proceed(?: (?:with|on))?
  (?:move|moving|go|going) forward(?: (?:with|on))?
  good to go(?: (?:with|on))?
  green light(?: (?:on|for))?
  let'?s (?:do|go with|roll with|roll|run with|order|book|get)
  approved?(?! ?:(?! ?(?:(?:your|our|the) )?(?:quote|q-?\d))| by\b)(?: (?:for|on))?
  (?:my|our) (?:approval|authorization|go[- ]ahead|ok|okay)(?: (?:for|of|on))?
  (?:said|says|gave (?:us |me )?|got) (?:yes|ok|okay|the (?:ok|okay|go[- ]ahead|green light))(?: (?:for|to|on))?
  accept(?:ed|ing)?
  signed off(?: on)?
  (?:we'?re|we are|i'?m) (?:a go|in)(?: (?:on|with))?
  you (?:have|got|get) the (?:job|order|sale)
  going with you(?: guys)?(?: on)?
  (?:go|going) with (?:you|your)
  (?:go|going) with(?= (?:the|those|these|this|that|line|lines|q-?\d|quote)\b)
  adelante(?: con)?
  aprobad[oa]
  mandelo
`,
  "g",
);
/** The same with a verb that says nothing without what stands behind it: "order it", "we'll take Q-10428". */
const ORDERS = any(
  String.raw`
  (?<!(?:the|my|our|your|this|that|an|whole|last|in|on|of|for|each|any|purchase|work|sales|change) |(?<!\b(?:ok|okay|good|fine|like|want|ready|going|need|free|clear) )to )order(?! (?:was|is|has|number|#|no|from|status|for|confirm\w*)\b)
  ship(?! (?:to|via|date|when|method)\b)
  (?:book|place|process|enter|release|run)
  (?:we'?ll|i'?ll|we will|i will|will|we'?d like to|i'?d like to|like to|want to|going to|gonna|we|i) (?:take|have|do|buy)(?! (?:a look|care|time|some time|until|\d|not)\b)
  take (?:it|them) all
  send (?:it|them|everything|the (?:order|material|parts|rest|stuff|lot))(?= all\b| over\b| out\b| please| pls| now| asap| today| tomorrow| with\b| on\b|[^\w ]|\s*$)
`,
  "g",
);
/** "Signed copy attached": the paper itself asks for it. A signed tax form is another matter. */
const SIGNED = any(
  String.raw`
  (?:here'?s|here is|attached is|see|find|returning|sending(?: back)?|attached)(?: (?:the|our|your|my|a|attached|back))* signed(?= (?:copy|quote|quotation|proposal|page|version|one|pdf|order|p\.?o)\b| ?[.,;!]| ?$)
  signed (?:copy|quote|quotation|proposal|page|version|one|pdf|order)(?: q-?\d+)?(?: is)? (?:attached|enclosed|below|back)
  signed (?:and|&) (?:attached|returned|scanned|sent|dated|approved)
  (?:we|i|he|she|boss|owner|customer)(?:'ve| have| has)? signed (?:it|this|the quote|your quote|q-?\d+)
`,
  "g",
);
const YES_FIRST = /^(?:yes|yep|yeah|yup|yessir|sure|absolutely|definitely|affirmative|correct|si)(?![a-z])/;
/** "Yes we got it" says something else. */
const YES_BUT_WHAT = /^[a-z]+[, ]{1,2}(?:we|i|they|it|he|she|that|there|you)(?:'[a-z]+)? /;
/** "Do it.", "Sold", "Order confirmed" */
const ONLY_YES = /^(?:(?:yes|ok|okay|please|just|perfect|great)[ ,]{1,2})*(?:go|do it|sold|deal|buy (?:it|them)|(?:order )?confirmed|get (?:it|them|this) (?:on order|ordered|going|moving))(?![a-z])(?! (?:to|if|when|with|the|by)\b)/;
const YES_LAST = /[:,-] ?(?:yes|yep|approved|accepted|ok|okay)(?: please| pls)?[ .!]*$|(?<![a-z])(?:it'?s|that'?s|is) a yes(?![a-z])/;
/** "OK on the belts", "good with Q-10428" */
const FINE_WITH = /(?:^|(?<![a-z])(?:we'?re|we are|i'?m|i am) )(?:ok|okay|good|fine|great|happy|perfect|alright|all good)(?: to go)? (?:on|with|w\/|for|to(?! (?:order|ship|send|go|proceed|process|place|release|book|buy|pull|enter|start|get|cut)\b))(?= )/;
/** Kind words that are a yes when nobody has to be asked first. */
const LIKES = any(
  String.raw`
  (?:looks|look|looking|sounds|sound) (?:good|great|fine|right|ok|okay|perfect)
  (?:it|that|this|all|everything|price|pricing|q-?\d+) works
  works for (?:us|me)
  (?:(?:q-?\d+|quote|price|pricing|numbers|everything|it all|that|this) (?:is|are)|q-?\d+) (?:all )?(?:good|fine|great|ok|okay|perfect|acceptable)(?! (?:until|till|through|thru|for)\b)
  (?:happy|good|fine|ok) with (?:it|that|this|the (?:quote|price|pricing|numbers))
  de acuerdo
  esta bien
`,
  "g",
);
const REST_IS = /\b(?:the rest|the others?|everything else|otherwise)\b/;
/** A PO number is a yes in itself. A mail box is no PO. */
const GIVES_PO =
  /(?<![a-z\d-])(?:p\.? ?o\.?|purchase order)(?! ?box)(?:(?: (?:number|no\.?|num|is|will be))*[ :#-]{0,3}(?=[a-z/-]{0,6}\d)[a-z\d][a-z\d/-]+| (?:is )?(?:attached|to follow|coming|below|enclosed))|(?:here'?s|here is|see|attached is|sending) (?:our|the|my|a|attached) (?:p\.? ?o\.?|purchase order)(?![a-z])/;

/** Not a yes: "don't go ahead yet", "not approved", "before you ship". */
const NOT_THAT =
  /(?<![a-z])(?:do not|don'?t|dont|not|never|no need to|didn'?t|won'?t|can'?t|cannot|before (?:you|we|i)|until|unless|whether|without|haven'?t|hasn'?t|isn'?t|no|wait to|hold off(?: on)?|did you|should (?:we|i)|ready to)\b(?:(?!\bbut\b)[^,.;:]){0,26}$/;
/** It hangs on something that has not happened. */
const NOT_YET = any(
  String.raw`
  not yet
  yet
  let me (?:check|run|see|talk|get|ask|know|look|review|think)
  (?:i'?ll|we'?ll|i will|we will|will|gonna|going to) (?:let you know|get back|check|think|see|talk|be in touch|advise|confirm|review|look)
  (?:get|getting) back to you
  run (?:it|this|that) (?:by|past)
  check(?:ing)? with
  waiting (?:on|for|to)
  pending
  think(?:ing)? (?:about it|it over)
  hold off
  on hold
  not ready
  still (?:deciding|looking|waiting|reviewing|working|thinking)
  (?:haven'?t|have not|not) decided
  undecided
  needs? (?:to get |an? |his |her |their |my |the )?(?:approval|okay|ok|signature|sign-?off)
  get (?:approval|sign-?off|the ok)
  (?:once|after|as soon as) (?:we|i|he|she|they|the|it|you)
  unless
  provided
  as long as
  assuming
  subject to
  only if
`,
);
const IF = /(?<!\b(?:know|call|call me|call us|text me|tell me|holler|shout|ask|see|email me|yell) )\bif (?!(?:possible|able|needed|need be|you can(?=$|[.,;!?])|you (?:have|need|got) (?:any|more)|(?:there'?s|there is|there are) any|any questions)\b)/;

const ASKING =
  /\?\s*$|^(?:(?:and|also|so|but|or|btw|ps|hey|ok|okay|quick question|question)[ ,:]{1,2})*(?:(?:what|when|where|who|which|how|why)\b|any (?:news|word|updates?|chance|idea|luck|way)\b|(?:can|could|may|will|would|should|shall|is|are|was|were|did|does|has|am) (?:you|u|we|i|it|he|she|they|the|this|that|these|those|there|your|our|my|any|anybody|anyone|q-?\d|quote)\b|(?:do|have) (?:you|u|we|i|they|any)\b)|\b(?:where|when|what|how (?:much|long|soon|many)) (?:is|are|can|will|do|does|did|would)\b/;
/** "Could you please take the GFIs off?" is a wish, whatever stands at its end. */
const WISH = /(?:^|[,;] ?)(?:(?:and|also|so|but|ok|okay|hey)[ ,]{1,2})*(?:can|could|would|will) (?:you|u|we|i|y'?all)(?: guys)?(?! (?:still|even|ever)\b)( (?:please|pls|kindly))?(?: (?:just|also|then|maybe|go ahead and))* /;
const ABOUT_PRICE = /\b(?:better|price|prices|pricing|priced|cheaper|discount|match|beat|sharpen|cost|costs|deal on|come down)\b/;

const COUNT = String.raw`(?:\d{1,5}|an?|one|two|three|four|five|six|eight|ten|twelve|a dozen|some|another|a few|a couple)`;
/** Anything beside a yes that makes it another order. */
const CHANGES = any(
  String.raw`
  lines? ?#?\d+
  items? ?#?\d+
  instead(?: of)?
  rather than
  in place of
  except(?:ing)?(?: for)?
  exclud(?:e|es|ed|ing)
  minus
  less (?:the|lines?|items?|\d)[^.,;!?]*
  other than
  all but
  everything but
  but not
  without the
  not (?:the|\d+) (?!cheapest|best|lowest|only|end|same)[a-z\d]+
  make (?:it|that|them|those|the [^.,;!?]{1,30}?|line ?#?\d+|q[a-z\d-]+)(?: to)? (?:an? (?:even )?dozen|\d{1,5})(?! ?(?:am|pm|a\.m|p\.m|o'?clock|st|nd|rd|th)\b|[:/]\d)
  (?:change|switch|swap|replace|substitute|revise|update|re-?quote|adjust|modify|amend|redo)(?:d|ing)?(?! my mind)
  correct (?:the|my|our|line|qty|quantity)
  [a-z\d]+ (?:yes|no),? (?:and |but )?[a-z\d]+ (?:yes|no)
  with (?:the following |one |a |some |these |two )?(?:changes?|exceptions?|corrections?)
  should (?:be|read|say)(?! (?:fine|good|ok|okay|all|here|there|no)\b)
  supposed to be
  (?:only|just) (?:(?:need|needs|want|take|taking|send|ship|order|do|doing|get|going with) )?(?:the (?!order|quote|p\.?o|one\b|thing|whole|only)[a-z\d"'/-]+|(?:those|these) [a-z\d"'/-]+|lines? ?#?\d|items? ?#?\d|\d+ (?!min|minute|hour|day|week|thing)|${COUNT} of|on (?:the|line)|for (?:the|line))
  (?:add|adding|throw in|toss in|tack on|include|need|want|also|plus|and|along with|get me|send me|bring)(?: (?:also|in|on|me|us))? (?:\d{1,5}(?! ?(?:am|pm|day|days|week|weeks|hour|hours|min|minutes|%|/|:))|another|a (?:box|case|roll|bag|pack|can|reel|spool|pair|couple|few|dozen)|two|three|four|five|six|ten|twelve) ?(?!of (?:january|february|march|april|may|june|july|august))[a-z"'-]
  no (?!changes?|need|problem|rush|hurry|questions?|worries|issues?|later|more than|thanks?|thank|go\b|one|longer|p\.?o|matter|doubt|way|charge|idea|news|word|answer|reply|to\b|on\b|for\b)[a-z]{3,}s
  (?:add|include|throw in) (?:the|some|a|an|one|those) (?!po\b|p\.o|job|freight|tax|invoice|note|tag|name)[a-z\d]
  \d+ (?:more|extra|less|fewer|additional)
  (?:one|two|three|a few|a couple|some) (?:more|extra|less|fewer)
  (?:up|bump|cut|reduce|lower|raise|increase|decrease|drop|change)\b[^.,;!?]{1,40} to \d+
  (?:double|triple|halve|half) (?:the|that|those|it|up)
  back ?orders?
  split
  (?:hold|ship|send|cancel) the (?:rest|others?|remainder|balance)
  pero
  excepto
  menos (?:el|la|los|las)
  sin (?:el|la|los|las)
  solo
  solamente
  en (?:vez|lugar) de
  agregu?e?[a-z]{0,3}
  cambi[a-z]{1,4}
`,
);
/** "Belts only for now", "line 1 only" */
const ONLY_THOSE = /^(?:(?:yes|ok|okay|q-?\d+)[ ,:-]*)?(?:the |go ahead with )?(?:[a-z\d'"/-]+ ){1,4}only(?=[ .,!]|$)(?! (?:if|when|after|one|because|thing))/;
/** "Go ahead, but ...", unless a yes stands behind it. */
const BUT = /\b(?:but|though|however)\b(?! (?:go|yes|ok|okay|we'?ll take|we will take|i'?ll take|please (?:go|proceed|order|book)|that'?s (?:fine|ok|okay)|let'?s|thanks?|no|not (?:a|by)|we (?:went|lost|decided|found|bought))\b)/;

interface Reading {
  yes: "none" | "likes" | "takes";
  no: "none" | "dear" | "no";
  /** Where in the sentence the last yes and the last no stand. */
  yesAt: number;
  noAt: number;
  changes: boolean;
  asks: boolean;
  /** Put as a question, and a wish all the same: "can you add a box of wire nuts". */
  wishes: boolean;
  /** It hangs on something else. */
  later: boolean;
}

/** One sentence by itself. */
function readOne({ text: said }: Said, mine: Set<string>): Reading {
  const found: Reading = { yes: "none", no: "none", yesAt: -1, noAt: -1, changes: false, asks: false, wishes: false, later: false };
  const wish = WISH.exec(said);
  const isAsking = ASKING.test(said);
  // "Can we cancel" asks whether, and "could you please cancel" asks for it.
  const isPolite = wish !== null && (wish[1] !== undefined || /\b(?:please|pls)\b/.test(said));
  const inQuestion = isAsking && !isPolite;
  found.asks = isAsking && !wish;
  found.wishes = wish !== null && !ABOUT_PRICE.test(said);
  found.later = NOT_YET.test(said) || IF.test(said);

  const sayNo = (about: About, at: number, no: "dear" | "no" = "no") => {
    // "Cancel my last order" is about another one, unless they name none at all.
    if (about === "other" && mine.size > 0) return;
    if (about === "part") found.changes ||= !found.asks;
    else if (!inQuestion && at >= found.noAt) [found.no, found.noAt] = [no === "dear" && found.no === "no" ? "no" : no, at];
  };
  const sayYes = (about: About, at: number, yes: "likes" | "takes" = "takes") => {
    if (about === "other") return;
    if (about === "part") found.changes ||= !found.asks;
    else if (!inQuestion && at >= found.yesAt) [found.yes, found.yesAt] = [found.yes === "takes" ? "takes" : yes, at];
  };
  const isNegated = (at: number) => NOT_THAT.test(said.slice(0, at));
  /** What a refusal has used up is no yes: "not going to go ahead". */
  const refused: Span[] = [];
  const isFree = (at: number) => !refused.some(({ start, end }) => at >= start && at < end);
  const each = (pattern: RegExp, read: (hit: RegExpExecArray, after: string) => void) => {
    for (const hit of said.matchAll(pattern)) read(hit, said.slice(hit.index + hit[0].length));
  };
  const refuse = (hit: RegExpExecArray) => refused.push({ start: hit.index, end: hit.index + hit[0].length });

  each(NOT_GOING, (hit, after) => {
    refuse(hit);
    if (/\b(?:ready|yet|until|till|unless|before|today|right now|for now|at the moment)\b/.test(hit[0] + after.slice(0, 40))) return void (found.later = true);
    if (/needed|necessary|happening/.test(hit[0])) return sayNo(beforeIt(said, hit.index), hit.index);
    sayNo(aboutWhat(after.replace(/^ (?:any ?more|any longer)/, ""), mine), hit.index);
  });
  each(TOOK_ELSEWHERE, (hit, after) => {
    refuse(hit);
    if (!isNegated(hit.index)) sayNo(/^ (?:on|for) /.test(after) ? aboutWhat(after, mine) : "all", hit.index);
  });
  each(BOUGHT_ELSEWHERE, (hit) => sayNo(/\b(?:price|deal|quote|number)\b/.test(hit[1]) ? "all" : aboutWhat(hit[1], mine), hit.index));
  each(PASSES, (hit, after) => {
    if (!isNegated(hit.index)) sayNo(/ on$/.test(hit[0]) || /^ on /.test(after) ? aboutWhat(after, mine) : "all", hit.index);
  });
  each(JOB_DIED, (hit) => {
    refuse(hit);
    if (!isNegated(hit.index)) sayNo(beforeIt(said, hit.index), hit.index);
  });
  each(TOO_DEAR, (hit) => {
    if (!/\bnot (?:at all )?$/.test(said.slice(0, hit.index))) sayNo(beforeIt(said, hit.index), hit.index, "dear");
  });
  each(PLAINLY_NO, (hit, after) => sayNo(/^ (?:on|for|to) /.test(after) ? aboutWhat(after, mine) : "all", hit.index));
  each(NO_TO, (hit, after) => sayNo(aboutWhat(after, mine), hit.index));
  if (ONLY_NO.test(said)) sayNo("all", said.length);
  each(TAKES_OFF, (hit, after) => {
    if (!isFree(hit.index)) return;
    refuse(hit);
    if (isNegated(hit.index)) return;
    // "Is it too late to cancel", "what if we cancel": nobody has cancelled anything.
    const about = aboutWhat(after, mine);
    if (about === "part" && isAsking && !wish) return;
    sayNo(about, hit.index);
  });
  each(LEAVES_OUT, (hit) => {
    const about = aboutWhat(hit[1] ?? hit[2], mine);
    if (about === "part" && !isNegated(hit.index)) found.changes ||= !found.asks;
  });
  each(HOLDS, (hit, after) => {
    const about = aboutWhat(after, mine);
    if (about === "all") found.later = true;
    else if (about === "part") found.changes ||= !found.asks;
  });

  each(TAKES, (hit, after) => {
    if (!isFree(hit.index)) return;
    if (isNegated(hit.index)) return void (found.later = true);
    sayYes(aboutWhat(after, mine), hit.index);
  });
  each(ORDERS, (hit, after) => {
    if (!isFree(hit.index)) return;
    if (isNegated(hit.index)) return void (found.later = true);
    // "Can you ship it by Friday, please?" asks first and orders later.
    if (isAsking && /^ship|^send/.test(hit[0])) return;
    sayYes(/^take|^send/.test(hit[0]) ? "all" : aboutWhat(after, mine), hit.index);
  });
  each(SIGNED, (hit) => {
    if (!isNegated(hit.index)) sayYes("all", hit.index);
  });
  const yes = YES_FIRST.exec(said);
  if (yes && !YES_BUT_WHAT.test(said)) sayYes(/^,? (?:please )?(?:to|for|on) /.test(said.slice(yes[0].length)) ? aboutWhat(said.slice(yes[0].length).replace(/^,/, ""), mine) : "all", 0);
  if (YES_LAST.test(said)) sayYes("all", said.length);
  if (ONLY_YES.test(said)) sayYes("all", 0);
  const fine = FINE_WITH.exec(said);
  if (fine) sayYes(aboutWhat(said.slice(fine[0].length), mine), 0, "likes");
  each(LIKES, (hit) => {
    if (!isNegated(hit.index) && !REST_IS.test(said.slice(0, hit.index))) sayYes(beforeIt(said, hit.index), hit.index, "likes");
  });
  const po = GIVES_PO.exec(said);
  if (po && isFree(po.index) && !isNegated(po.index) && found.no === "none") sayYes("all", po.index);

  const cue = CHANGES.test(said) || ONLY_THOSE.test(said);
  if (cue) found.changes ||= isAsking ? wish !== null && !ABOUT_PRICE.test(said) : true;
  if (found.yes !== "none" && found.no === "none" && BUT.test(said.slice(Math.max(0, found.yesAt)))) found.changes ||= !inQuestion;
  if (isAsking && ABOUT_PRICE.test(said)) [found.changes, found.asks] = [false, true];
  // A wish that is neither a yes nor a change is a question after all.
  if (wish && isAsking && !found.changes && found.yes === "none" && found.no === "none") found.asks = true;
  return found;
}

/* ------------------------------------------------------------------ */
/* The whole message                                                   */
/* ------------------------------------------------------------------ */

const LONGEST = 240;

/** Their words from one place to another, cut between two words when there are too many of them. */
function spoken(raw: string, start: number, end: number): Omit<QuoteAnswer, "kind"> {
  let to = end;
  if (to - start > LONGEST) to = start + Math.max(1, raw.slice(start, start + LONGEST).search(/\s\S*$/));
  while (to > start && /\s/.test(raw[to - 1])) to--;
  return { start, end: to, words: spaced(raw.slice(start, to)) };
}

/** Whether these are the goods of the quote, all of them and as many. */
export function sameGoods(goods: { skuId?: string; qty: number }[], quote: Quote): boolean {
  const left = [...quote.lines];
  for (const { skuId, qty } of goods) {
    const at = left.findIndex((line) => line.skuId === skuId && line.qty === qty);
    if (at < 0) return false;
    left.splice(at, 1);
  }
  return left.length === 0;
}

const SAYS_NOTHING = /^(?:(?:thanks?|thank you|thx|ty|cheers|regards|best(?: regards)?|fyi|see below|gracias|sent from my [a-z ]+)[ ,.!]*)+$/;

/** isIdle: they wrote something, and it is neither an answer nor a question. */
type Found = QuoteAnswer & { isIdle?: boolean };

/** The numbers an answer has to be about. Without a quote it is whatever they name. */
const numbersOf = ({ title, text }: Pick<SourceDoc, "title" | "text">, quote: Quote | null): Set<string> =>
  new Set((quote ? [quote.id, ...(quote.formerIds ?? [])] : numbersIn(`${title}\n${text}`)).map((id) => id.replace(/\D/g, "")));

/** What some rows of theirs say, or null when they say nothing about it. */
function answerFrom({ doc, result }: Pick<OpenOrder, "doc" | "result">, text: string, rows: TextRow[], quote: Quote | null): Found | null {
  if (rows.length === 0) return null;
  const [from, to] = [rows[0].start, rows.at(-1)!.end];
  const isTheirs = ({ start }: Span) => start >= from && start < to;
  // Without a count it may be any word: a "green light" is a lamp to whoever looks for goods.
  const named = result.lines.filter(({ source, written }) => isTheirs(source) && written.qty !== null);
  const isChanged = quote !== null && named.length > 0 && !sameGoods(named.map(({ match, qty }) => ({ skuId: match?.skuId, qty })), quote);
  // "Need 8 belts, not 6": the line stands in our quote below, and what they want of it up here.
  const recounted =
    quote === null
      ? []
      : result.lines.flatMap(({ said = [], source, leftOff, match, qty }) =>
          leftOff || isTheirs(source) || quote.lines.some((one) => one.skuId === match?.skuId && one.qty === qty) ? [] : said.filter(isTheirs),
        );
  const goods = [...(isChanged ? named.map(({ source }) => source) : []), ...recounted];
  const off = result.lines.flatMap(({ leftOff }) => (leftOff && isTheirs(leftOff) ? [leftOff] : []));
  return weigh(doc.text, saidIn(doc.text, text, rows), numbersOf(doc, quote), goods, off);
}

const PREFIXES = /^(?:(?:re|fwd?|aw|wg|sv)\s*:\s*)+/i;
/** "Quote Q-10432", "need a price (quote Q-10432)": the subject of our own mail, back again. And a file goes by its name. */
const NOT_THEIRS = /\(quote q-?\d+\)$|^quote q-?\d+(?:, revision \d+)?(?: from .+)?$|\.(?:pdf|eml|txt|csv|tsv|xlsx?|docx?|html?|png|jpe?g)$/i;

/** What the subject says where the message under it says nothing. No place in the text belongs to it. */
function answerInSubject({ doc }: Pick<OpenOrder, "doc">, quote: Quote | null): Found | null {
  const title = doc.title.replace(PREFIXES, "").trim();
  if (!title || NOT_THEIRS.test(title) || (quote?.job && title.endsWith(quote.job))) return null;
  const found = weigh(title, [{ start: 0, end: title.length, text: spaced(plain(title)) }], numbersOf(doc, quote), [], []);
  return found && found.kind !== "asks" ? { ...found, start: 0, end: 0 } : null;
}

/** "Also need", "please add": the goods on the rows below go with it, unless the sentence is over. */
const leadsOn = (text: string): boolean => /\b(?:need|want|add|also|plus|another)\b/.test(text) && !/[.?!]$/.test(text);

/** Puts what they said together. goods are what they name besides the quote, off the words that take something off it. */
function weigh(raw: string, said: Said[], mine: Set<string>, goods: Span[], off: Span[]): Found | null {
  if (said.length === 0) return null;
  const parts = saidOf(said, mine).map((one) => ({ ...one, ...readOne(one, mine) }));
  const last = <T>(list: T[], test: (one: T) => boolean) => list.findLastIndex(test);
  const lastNo = last(parts, ({ no }) => no !== "none");
  const lastYes = last(parts, ({ yes }) => yes !== "none");
  const isNo = lastNo >= 0 && (lastNo > lastYes || (lastNo === lastYes && parts[lastNo].noAt > parts[lastNo].yesAt));
  const touches = (one: Span, spans: Span[]) => spans.some((span) => span.start < one.end && one.start < span.end);
  // "5 of those. And is Q-10428 still good?" asks about one thing and orders another. Under our own mail it is all about the quote.
  const namesIt = ({ text }: Said) => numbersIn(text).some((id) => mine.has(id.slice(2)));
  const isApart = lastYes < 0 && parts.some(namesIt);
  /** The words over each row of goods that lead to it. */
  const leads = new Map<Said, Said | null>();
  parts.forEach((one, i) => {
    if (!touches(one, goods)) return;
    const above = parts[i - 1];
    leads.set(one, above && (leads.has(above) ? leads.get(above)! : leadsOn(above.text) ? above : null));
  });
  const isAddedTo = (one: (typeof parts)[number]) =>
    leads.has(one) && (one.wishes || !one.asks) && (!isApart || [one, leads.get(one)].some((said) => said && namesIt(said)));
  const says = (one: (typeof parts)[number]) => one.changes || touches(one, off);
  const changing = parts.filter((one) => says(one) || (!isNo && isAddedTo(one)));
  if (changing.length > 0) {
    const [start, end] = [changing[0].start, changing.at(-1)!.end];
    // Goods alone do not say what about them. The yes they come with does, or the words that lead to them.
    const lead = changing.some(says) ? start : (leads.get(changing[0])?.start ?? start);
    const yes = changing.some(says) || lastYes < 0 ? changing[0] : parts[lastYes];
    const [from, to] = [Math.min(lead, yes.start), Math.max(end, yes.end)];
    return { kind: "changes", ...(to - from > LONGEST ? spoken(raw, lead, end) : spoken(raw, from, to)) };
  }

  const asking = parts.find(({ asks }) => asks);
  const waiting = parts.find(({ later }) => later);
  const by = (one: Span) => spoken(raw, one.start, one.end);
  if (isNo) {
    // "Too high, can you do better?" is no goodbye.
    const isHaggling = parts.every(({ no }) => no !== "no") && (asking ?? waiting);
    return isHaggling ? { kind: "asks", ...by(isHaggling) } : { kind: "no", ...by(parts.find(({ no }) => no === "no") ?? parts[lastNo]) };
  }
  if (lastYes >= 0) {
    const takes = parts.find(({ yes }) => yes === "takes");
    const open = waiting ?? (takes ? undefined : asking);
    return open ? { kind: "asks", ...by(open) } : { kind: "yes", ...by(takes ?? parts[lastYes]) };
  }
  const tells = parts.filter(({ text: one }) => !SAYS_NOTHING.test(one));
  const best = asking ?? waiting ?? tells.find(({ text: one }) => numbersIn(one).length > 0) ?? tells[0];
  return best ? { kind: "asks", ...by(best), isIdle: !asking && !waiting } : null;
}

/** Where a message speaks of several quotes, whatever follows a number is about that one. The words about another are left out. */
function saidOf(said: Said[], mine: Set<string>): Said[] {
  const isMine = (id: string) => mine.has(id.slice(2));
  if (said.every(({ text }) => numbersIn(text).every(isMine))) return said;
  let isOurs = true;
  return said.flatMap((one) => {
    if (/\b(?:both|each|all (?:of them|two|three|four))\b/.test(one.text)) return [one];
    const clauses = numbersIn(one.text).length > 1 ? one.text.split(/,\s*|;\s*|\s(?:and|but)\s/) : [one.text];
    const about = clauses.filter((clause) => {
      const named = numbersIn(clause);
      if (named.length > 0) isOurs = named.some(isMine);
      return isOurs;
    });
    return about.map((text) => ({ ...one, text }));
  });
}

/** "Q-10432", "quote #10432", "your quotation no. 10432". */
const NUMBER = /\b(?:q[- ]?|quot(?:e|ation)\s{1,2}(?:(?:#|no\.?|number)\s?)?(?:q[- ]?)?)(\d{4,9})(?![\w-])/gi;

/** The numbers of quotes a text names, the way ours are written. */
export const numbersIn = (text: string): string[] => Array.from(text.matchAll(NUMBER), ([, digits]) => `Q-${digits}`);

/**
 * What a message says about a quote. Without a quote it goes by whatever number
 * they name. Only the newest message counts, and of it only what they wrote
 * themselves: under it stands our own "To order, reply with a go-ahead".
 */
export function answerIn(open: Pick<OpenOrder, "doc" | "result">, quote: Quote | null = null): QuoteAnswer {
  const last = read.get(open.result);
  if (last && last.text === open.doc.text && last.id === quote?.id && last.lines === quote?.lines) return last.answer;
  const answer = readAnswer(open, quote);
  read.set(open.result, { text: open.doc.text, id: quote?.id, lines: quote?.lines, answer });
  return answer;
}

/** The last answer read from each message. A page asks for it every time it is drawn. */
const read = new WeakMap<object, { text: string; id?: string; lines?: Quote["lines"]; answer: QuoteAnswer }>();

function readAnswer(open: Pick<OpenOrder, "doc" | "result">, quote: Quote | null): QuoteAnswer {
  const text = plain(open.doc.text);
  const [newest, below] = splitMessages(open.doc.text, textRows(text, atomize(text)));
  const said = (rows: TextRow[]) => answerFrom(open, text, ownRows(rows), quote);
  const { message, files } = withFiles(newest?.body ?? []);
  const top = said(message);
  if (top && !top.isIdle) return plainly(top);
  // "FYI" above a message somebody handed on: what they handed on is the answer.
  const handedOn = below?.kind === "forwarded" ? said(withFiles(below.body).message) : null;
  // An order form that came along says yes as well as they do. What it threatens in small type is no goodbye.
  const enclosed = said(files);
  const isOrder = enclosed?.kind === "yes" || enclosed?.kind === "changes";
  return plainly(handedOn ?? (isOrder ? enclosed : null) ?? answerInSubject(open, quote) ?? top ?? NOTHING);
}

const A_VERSION =
  /(?<!\b(?:drawings?|dwg|prints?|plans?|specs?|sheets?|schedules?|submittals?)\b[^.\n]{0,20})\b(?:revision|rev\.?|version) ?(?:no\.? ?|# ?)?(\d{1,2})\b/;
const THE_FIRST = /\b(?:first|original|initial) (?:quote|quotation|version|offer|pric(?:es?|ing))\b/;
const AN_EARLIER = /\b(?:older|old|earlier|previous|prior) (?:quote|quotation|version|revision|offer|pric(?:es?|ing))\b/;

/** "Rev 1", "your original quote", "at the old price": which version they speak of, where their own words or their subject say so. */
export function versionNamed({ title, text: raw }: Pick<SourceDoc, "title" | "text">): number | "earlier" | null {
  const text = plain(raw);
  const [newest] = splitMessages(raw, textRows(text, atomize(text)));
  const own = ownRows(withFiles(newest?.body ?? []).message).map((row) => row.text);
  const said = [...own, plain(title)].join("\n");
  const digits = A_VERSION.exec(said)?.[1];
  if (digits) return Number(digits);
  return THE_FIRST.test(said) ? 1 : AN_EARLIER.test(said) ? "earlier" : null;
}

const plainly = ({ kind, start, end, words }: Found): QuoteAnswer => ({ kind, start, end, words });

const NOTHING: QuoteAnswer = { kind: "asks", start: 0, end: 0, words: "" };

/** The reason a lost quote is filed under that comes closest to their words. They did answer, so it is never that they did not. */
export function reasonFor(said: string): string {
  const { reason } = lostBecause(said);
  return reason === "No answer" ? OTHER_REASON : reason;
}
