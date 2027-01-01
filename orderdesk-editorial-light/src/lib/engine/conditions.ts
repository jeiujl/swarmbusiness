import type { Span } from "@/lib/types";

/**
 * What some of an order hangs on: "10 QO120, only if you have them in stock",
 * "if the thermostat is over $200 leave it off", "don't pull the belts until I
 * call". The goods are read like any others, and a person has to know of it
 * before they are quoted.
 */

export interface Condition extends Span {
  /** The sentence it stands in. */
  around: Span;
  /** They want it if we have it, and the stock can answer that. */
  onStock: boolean;
  /** It speaks of goods as "them" or "it", and names none. */
  points: boolean;
}

const oneOf = (list: string) => list.trim().split(/\s*\n\s*/).join("|");

const YOU = String.raw`(?:you|u|ya|y'?all|you guys|yous)`;
const IF = String.raw`(?:only )?(?:if|unless|provided(?: that)?|providing|as long as|so long as|assuming|on (?:the )?condition(?: that)?|contingent (?:on|upon)|depending on|pending|subject to(?! change))`;
/** "Let me know if", "not sure if", "sorry if": they ask, or are polite. */
const ASKS_IF =
  /\b(?:(?:let|tell|call|text|e-?mail|ask|show) (?:me|us|him|her|them|[a-z]{3,12})(?: (?:back|at|on))?(?: [\d.() -]{7,16})?|see|check|sure|wonder(?:ing|ed)?|asked?|asking|find out|figure out|confirm|verify|sorry|apologies|worries|problem|know|remember|advise|help|appreciate(?: it)?|great|nice|good|fine|ok|okay|cool|awesome|wonderful|perfect|matched?|same|even|as|what|call|shout|holler|reply) $/;
/** "If you can", "if possible", "if you have any questions". */
const POLITE = new RegExp(
  String.raw`^if (?:${YOU} (?:(?:can(?!'?t|not)|could(?!n'?t)|would(?!n'?t)|will|don'?t mind|need|want|like|do that|(?:have|need|want) to|must|get (?:a|the|this) (?:chance|minute|sec(?:ond)?|message|e-?mail|time)|have (?:any |a |more |other |some )?(?:questions?|problems?|issues?|trouble|time|minute|sec(?:ond)?)|got (?:any )?questions?|are not the)\b(?! (?:please )?(?:get|have|ship|deliver|do|make|beat|match|bring|find|send|sell|give (?:me|us)) (?:it|them|those|these|that|this|me|us)\b))|(?:at all )?possible|(?:it'?s |it is |that'?s |its |this is )?(?:not )?(?:too late|too much trouble|a problem|ok|okay|alright|all right|possible|needed|necessary|applicable)\b|(?:any|anything|something|there(?:'s| is| are)|so\b|not\b(?! (?:in stock|available|there|on hand|on the shelf|under|below))|i (?:missed|forgot|am not|got|left)|we (?:missed|forgot)|memory serves|(?:i'?m|i am|we'?re|we are|he'?s|she'?s|nobody'?s?|no ?one'?s?|someone'?s?|somebody'?s?|the gate)(?: is| isn'?t| aren'?t)?(?: not)? (?:there|here|home|around|(?:in|out)(?! (?:of )?stock)|on ?site|on the job|locked|closed|available)\b))`,
);
/** Behind it the main thing goes on: "if you have the cover plates I'll take 1". */
const MAIN = String.raw`,| (?=(?:i|we|he|she)(?:'ll|'d|'m| will| would| want| need| am|'re| are)\b|(?:please|pls|then|just|send|give|get me|ship|quote|add|throw|put|otherwise|if not|or)\b)`;
const HAVE_IT = String.raw`(?:'?ve(?: got)?| have(?: got)?| got| do have| still have| still got| stock| carry| do(?:n'?t)? (?:have|stock|carry))`;
const HERE = String.raw`(?:left|handy|there|here|today|now|right now|in stock|on (?:the |your )?(?:shelf|hand|floor|truck)|available|in (?:the )?(?:back|warehouse|house|store)|ready|already)`;
/** "If you have them on the shelf", "only if in stock", "unless you're out". */
const ON_STOCK = new RegExp(
  String.raw`^(?:only )?(?:(?:if|as long as|so long as|provided(?: that)?|assuming) (?:${YOU}${HAVE_IT}(?: (?:it|them|those|these|that|this|any|some|enough|one|all|(?:the|an?|any|some) [a-z\d./-]{2,16}(?: [a-z\d./-]{2,16}){0,4}?))?(?: ${HERE})*|(?:(?:it|they|those|these|that|this|all)(?:'?s|'?re| is| are)? )?(?:all )?(?:still )?${HERE}(?: ${HERE})*)|unless (?:${YOU}(?:'?re| are)|they'?re|they are|it'?s|it is) (?:all )?(?:out|out of (?:stock|them|it|those)|back ?ordered))$`,
);
/** "Otherwise skip it", "if not don't bother": no more than what the stock decides. */
const OR_NOT = /^ ?(?:[,;.-]{1,2} ?)?(?:(?:otherwise|if not|or(?: else)?),? (?:(?:please|just|then|you can|we'll|i'll|we can) )*(?:cancel|skip|forget|scratch|drop|leave|don'?t|do not|never ?mind|no)\b[^,;]*)?[ .!]*$/;

/** Without an "if": "don't ship until I call", "need a price before you pull them". */
const WAITS = new RegExp(
  String.raw`(?:^|(?<=[ ,;:(-]))(?:but |and |please |pls )?(?:${oneOf(String.raw`
    (?:don'?t|do not|dont) (?:pull|ship|send|cut|order|process|release|deliver|enter|start|run|invoice|make|charge|bill|book|place)\b[^;!?]{0,60}?(?:\b(?:until|till?|before|unless|without)\b|'til\b)
    hold (?:off )?(?:on )?(?:it|them|those|these|that|this|the|my|our|all|off)\b[^;!?]{0,60}?(?:\b(?:until|till?|pending|for (?:now|my|a))\b|'til\b)
    (?:call|text|phone|ring|check with|ask|see|e-?mail|get with) (?:me|us|him|her) (?:first\b|before (?:you|u|they|pulling|shipping|cutting|ordering|sending)\b)
    (?:let (?:me|us) know|tell (?:me|us)|need|want|give (?:me|us)|get (?:me|us)|send (?:me|us)) [^,;!?]{0,30}\b(?:price|cost|quote|number|total|pricing|lead ?time)s?\b[^,;!?]{0,30}?\b(?:first|before (?:you|u|i|we|they|pulling|shipping|cutting|ordering))\b
    not (?:before|until|till?) (?=[a-z\d])
    (?:can|could|will|should) wait (?:until|till?|for) 
    (?:wait|waiting) (?:for|on) (?:my|our|the|an?) (?:ok|okay|go|go ahead|approval|signature)\b
    (?:on|after|with) (?:my|our) (?:ok|okay|go|say so|approval)\b
  `)})`,
  "g",
);
const IFS = new RegExp(String.raw`(?:^|(?<=[ ,;:(-]))(?:but |and )?${IF}\b(?=[ :])`, "g");
/** "Need it by Friday or cancel": what they do without it is the condition. */
const OR_ELSE = /(?<=[ ,;-])(?:or|otherwise|or else),? (?:(?:please|just|then|you can|we'll|i'll|we can) )*(?:cancel|skip|forget|scratch|drop|leave (?:it|them|that|those) (?:off|out)|don'?t (?:bother|send|ship)|never ?mind)\b/g;
/** "NO CHANGE  1 ea QO 200A main panel", "existing 6 QO260", "6 QO260 - unchanged": it is there, or it was ordered before. */
const STAYS = /(?:^|(?<=[-:(|] ?)|(?<= {2}))(?:no changes?|unchanged|existing(?: to remain)?|to remain|stays?(?: as is)?|as is|same as (?:before|quoted)|as quoted|already quoted)(?=[ .!)]*$|[ ]?[-:|]| +\d| {2})/g;
/** "The QO230 is a no charge replacement for the bad one", "4 HOM120 under warranty": they do not expect to pay for it. */
const FOR_NOTHING =
  /(?:^|(?<=[ ,;:(-]))(?:(?:as |at |is |are )?(?:an? )?)?(?:no[- ]charge(?! (?:for|on) (?:the )?(?:delivery|freight|shipping))|free of charge|no cost|free (?=replacements?\b)|(?:under|on|for|as) (?:the |a )?warranty\b(?! (?:info|card|period|terms|work))|warranty (?:replacements?|claims?|swaps?|exchanges?)\b)/g;
const POINTS = /\b(?:it|them|they|those|these|that one|they'?re)\b/;

/** Longer than this nobody reads it beside a line. */
const LONGEST = 200;

/** The conditions that some sentences set, one for each sentence at most. */
export function conditionsIn(text: string, sentences: Span[]): Condition[] {
  return sentences.flatMap((around): Condition[] => {
    if (around.end - around.start > 600) return [];
    // Position by position the same, whatever space stands between the words.
    const said = text.slice(around.start, around.end).replace(/\s/g, " ");
    const found: { at: number; isIf: boolean; to?: number }[] = [];
    for (const { index, 0: words } of said.matchAll(IFS)) {
      const at = index + (words.startsWith("but ") || words.startsWith("and ") ? 4 : 0);
      const before = said.slice(0, at);
      const own = said.slice(at);
      if (!own.startsWith("only ") && (ASKS_IF.test(before) || POLITE.test(own))) continue;
      found.push({ at, isIf: true });
    }
    for (const { index, 0: words } of said.matchAll(WAITS)) found.push({ at: index + /^(?:but |and )?/.exec(words)![0].length, isIf: false });
    for (const { index } of said.matchAll(OR_ELSE)) found.push({ at: index, isIf: false });
    for (const { index, 0: words } of said.matchAll(STAYS)) found.push({ at: index, isIf: false, to: index + words.length });
    if (!said.trimEnd().endsWith("?")) for (const { index } of said.matchAll(FOR_NOTHING)) found.push({ at: index, isIf: false });
    if (found.length === 0) return [];
    const first = found.reduce((a, b) => (b.at < a.at ? b : a));
    // A cell of a table ends where the next one starts.
    const cell = /\||\t| {3,}/.exec(text.slice(around.start + first.at, around.end))?.index;
    const own = said.slice(first.at, cell === undefined ? undefined : first.at + cell);
    const clause = own.split(new RegExp(MAIN))[0].replace(/[ .!)]+$/, "");
    const rest = own.slice(clause.length);
    // "If you have them", and what they want when we do. "Otherwise send the HOM120" is for a person.
    const isAhead = said.slice(0, first.at).trim() === "";
    const onStock = first.isIf && ON_STOCK.test(clause) && (isAhead ? !/\b(?:otherwise|if not|else)\b/.test(rest) : OR_NOT.test(rest.replace(/^[ .!)]+/, "")));
    const end = first.to ?? first.at + Math.min(LONGEST, own.trimEnd().length);
    return [{ start: around.start + first.at, end: around.start + end, around: { start: around.start, end: around.end }, onStock, points: POINTS.test(own) }];
  });
}
