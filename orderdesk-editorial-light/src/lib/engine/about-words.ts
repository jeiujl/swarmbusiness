import { NO_GOODS } from "@/lib/engine/taking-back";

/**
 * The words customers use for lines that stand on the list already: what they
 * call a line, and what they want done with it. Each pattern is tried exactly
 * where the last one ended, on a sentence in lower case with single spaces.
 */

/** One of several, each on a row of its own. */
const words = (list: string) => list.trim().split(/\s*\n\s*/).join("|");
const here = (pattern: string) => new RegExp(pattern, "y");
/** No word and no part number goes on. */
const ENDS = String.raw`(?![a-z\d'-])`;

/* ------------------------------------------------------------------ */
/* What they call a line                                               */
/* ------------------------------------------------------------------ */

const LINE = String.raw`(?:line ?items?|lines?|items?|rows?|positions?|lineas?|partidas?)`;
/** "Number 8" and "#2" may be a wire as well. */
const LABEL = String.raw`(?:${LINE}|numbers?|nos?\.)`;
export const SEVERAL = /^(?:line ?items|lines|items|rows|positions|numbers|nos\.|lineas|partidas)$/;
/** A place, and no size: not the 2 of "2-pole", "2.5" or `2"`. */
const PLACE = String.raw`#? ?(\d{1,3})(?![a-z\d"'%])(?!-[a-z])(?![./]\d)`;
const EACH_OF = String.raw`(?! (?:ea|each|pcs?|pieces|total|more|extra)\b)`;
export const FIRST_PLACE = here(String.raw`(?:(?:the|that|your|our|my|those|these|la|el|las|los) )?(?:(${LABEL})(?: (?:items?|numbers?|nos?\.))? ?(?=#? ?\d)|(?=# ?\d))${PLACE}`);
export const NEXT_PLACE = here(String.raw`(?: ?, ?(?:and |& |or |also )| ?[&+] ?| (?:and|or|plus|as well as|y|o) )(?:also )?(?:(?:the )?${LABEL} ?)?${PLACE}| ?, ?(?:(?:the )?${LABEL} ?)?${PLACE}${EACH_OF}`);
/** In front of the next one with a "line" of its own, which may as well open something new. Behind a comma it does so sooner. */
export const SEAM = new RegExp(String.raw`(?:( ?, ?(?:and |& |or |also |but )?)| (?:and|or|plus|but) | ?[&+] ?)(?=(?:the )?${LABEL} ?#? ?\d)`, "g");
/** "Line 3 are not needed" speaks of more lines than that one. */
export const LACKS_ONE = here(String.raw`(?:the )?${LABEL} ?#? ?\d{1,3} (?:are|aren'?t|were|weren'?t)\b`);
export const UP_TO = here(String.raw`(?:[-–]| (?:thru|through) )${PLACE}`);
/** "Line 2 - 10" is a count behind a dash. */
export const UP_TO_APART = here(String.raw` ?[-–] ?${PLACE}`);
/** "Lines 2 to 4" are three of them. "Drop line 2 to 4" and "lines 2 and 3 to 4" are about a count. */
export const UP_TO_ALSO = here(String.raw` to ${PLACE}`);

const NTH: Record<string, number> = {
  first: 1, top: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4, fifth: 5, "5th": 5, sixth: 6, "6th": 6,
  seventh: 7, "7th": 7, eighth: 8, "8th": 8, ninth: 9, "9th": 9, tenth: 10, "10th": 10,
};
const MANY: Record<string, number> = { one: 1, two: 2, couple: 2, three: 3, few: 3, four: 4, five: 5, six: 6 };
export const nthOf = (word: string): number => NTH[word];
export const manyIn = (word: string | undefined): number => (word === undefined ? 1 : (MANY[word] ?? Number(word)));
const ONE_OF_THEM = "(?:ones?|lines?|items?|rows?|entry|entries|things?|parts?)";
/** "The second one", "the last two", "the first three lines". */
export const BY_ORDER = here(
  String.raw`(?:the |that |my |those |these )(?:very )?(?:(last|bottom)|(first|top)(?= (?:two|couple|three|few|four|five|six|\d) )|(${Object.keys(NTH).join("|")}))(?: (two|couple|three|few|four|five|six|\d)(?: of)?)?(?: ${ONE_OF_THEM})?${ENDS}`,
);

/** Words no goods are called by. With one of them among the goods, it is another kind of sentence. */
export const NO_NAME = new RegExp(
  `^(?:${words(String.raw`
    i|we|you|u|he|she|they|it|its|it's|that|this|those|these|them|us|me|my|our|your|his|her|their|there
    is|are|was|were|am|be|been|being|isn't|isnt|aren't|arent|ain't|aint|not|no|nor|never|none
    do|does|did|don't|dont|doesn't|didn't|have|has|had|having|haven't|hasn't|can|can't|cant|cannot|could|would|will|won't|wont|shall|should|may|might|must
    need|needs|needed|needing|want|wants|wanted|send|sends|sent|get|gets|got|getting|make|makes|made|let|let's|lets|give|gives|take|takes|took|leave|left|put|puts|go|goes|going|come|comes|came|keep|keeps|says?|said|cancel|skip|remove|scratch|drop|delete|hold|add|change|switch|swap|replace|use|used
    delivered|shipped|dropped|installed|assembled|wired|boxed|wrapped|overnighted|expedited|rushed|certified|labell?ed|stamped|quoted|priced|cut|approved
    please|pls|plz|thanks|thank|thx|ok|okay|yes|yeah|hey|hi|sorry
    if|when|then|so|but|and|or|than|as|because|cause|since|until|till|while|though|unless|except|instead
    which|who|whom|whose|what|how|why|where
    from|at|by|to|with|without|into|on|off|out|up|down|about|after|before|again|still|just|only|also|too|for|of|in|per
    more|less|fewer|another|other|others|rest|remaining|extra|spare|half|some|every|each|both|all|any|few|many|much|most|same
    last|first|second|third|fourth|fifth|next|previous|old|new|wrong|right
    today|tomorrow|yesterday|now|later|week|month|day|order|orders|quote|list|lists|job|request|total|item|items|line|lines|row|rows
  `)})$`,
);
export const isNoName = (word: string): boolean => NO_NAME.test(word);
export const isNoGoods = (word: string): boolean => NO_GOODS.test(word) && !/^\d/.test(word);
export const WORD = here(String.raw` ?([a-z\d#.](?:[a-z\d#./"'x-]*[a-z\d#"'])?)`);
export const ARTICLE = here(String.raw`(?:the|that|those|these|my|our|all the|all of the|both|both the|el|la|los|las) `);
/** "Cancel line 2 (QO230)", "item 2, the 30 amp": the line again, by name. */
export const ALSO_CALLED = here(String.raw` ?(?:\(|, |- ?|: ?)?(?:the )?(?=[a-z\d])(?!x\b)`);
/** Behind "#2" or "no. 8": a word that goes on with goods, or the length of a screw. "#2 x 10" counts. */
export const WIRE_BEHIND = here(String.raw` (?!(?:an?|qty|quantity)\b|x ?\d+(?: ?(?:ea|each|pcs?))?(?:$|[.,;!?]))[a-z]`);
export const CLOSES = here(String.raw` ?[),]`);
export const NEXT_GOODS = here(String.raw` ?, ?(?:and |& |or |nor |also )?| ?[&+] ?| (?:and|or|nor|plus|as well as|y|o) (?:also )?`);
/** "Two of the 230s", "half of line 3". */
export const SOME_OF = here(String.raw`(\d{1,4}|one|two|three|four|five|six|half|some|a few|a couple) (?:more )?of (?=(?:the|those|these|that|my|our) |${LABEL} ?#? ?\d|# ?\d)`);
/** All the lines nobody named. */
export const THE_REST = here(String.raw`(?:all )?(?:of )?(?:the )?(?:rest(?: of (?:it|them|the (?:list|lines|items|order|quote|stuff)))?|others|other (?:ones?|lines?|items?|two|three|four|five)|remaining(?: (?:ones?|lines?|items?|two|three|four|five))?|remainder|balance)${ENDS}`);

/* ------------------------------------------------------------------ */
/* How they lead up to it                                              */
/* ------------------------------------------------------------------ */

const WHO = "(?:(?:the |my |our )?(?:customer|client|owner|boss|gc|office|shop|foreman|super|pm|engineer|electrician|inspector|crew|guys?|homeowner)|i|we|he|she|they|you|u)";
export const LEADS_IN = here(
  String.raw`(?:hey|hi|hello|ok|okay|oh|so|and|also|but|then|well|wait|actually|sorry|nah|hmm+|uh|um|btw|by the way|fyi|p\.?s\.?|one more thing|one (?:other )?thing|quick (?:change|note|one)|change of plans?|correction|note|yes|yeah|yep|perfect|great|looks good|on second thought|for now|as for|again|now|good (?:morning|afternoon|evening)|morning|(?:guys|all|team)(?=[ ,]{0,1}[,:])|thanks|thank you|thx|unfortunately|apparently|edit|in addition|additionally|lastly|finally|no(?=[,.;!]))(?:[ ,.:;!)-]{1,3})`,
);
/** "Also line 3" wants one more, and gives nothing up. */
export const IN_ADDITION = /\b(?:also|too|as well|in addition|additionally)\b/;
/** "Dave says", "turns out", "looks like". */
export const HEARD = here(
  String.raw`(?:(?:${WHO}|[a-z]{3,12}) (?:just |already |now |also )?(?:thinks?|guess|says?|said|tells? (?:me|us)|told (?:me|us)|found out|figured?|decided|reali[sz]ed|noticed|believes?|mentioned|confirmed)|turns out|(?:it )?(?:looks|seems) like|heads up|(?:per|according to) [a-z]{2,12}|[a-z]{2,12} (?:changed (?:his|her|their|my|our) mind|called|came back))(?: (?:that|now))?[ ,:-]{1,3}`,
);
/** "Renee, line 3 …" */
export const CALLED = here(String.raw`[a-z]{2,14}[,:] `);
/** "Can you please", "go ahead and", "we'd like to". */
export const POLITELY = here(
  String.raw`(?:please|pls|plz|kindly|just(?= (?:take|leave|cancel|skip|drop|scratch|remove|delete|make|change|add|bump|cut|double|switch|swap|omit|forget|cross|strike|pull|kill|lose|nix)\b)|also|now|go ahead and|feel free to|let'?s|let us|(?:don'?t|do not) forget to|make sure (?:to|you)|be sure to|(?:can|could|would|will) (?:you|u|we|i|ya)(?: guys)?|(?:i|we|you|u)(?:'d| would|'ll| will)?(?: just)? (?:like|want|need|have|had)(?: you)?(?: guys)? to|(?:i|we|you|u)(?:'d| had) better|(?:i|we|you|u) (?:can|will|should|might as well|may as well)|(?:i|we|you)'ll|(?:need|want|like|have|got) to|gotta|(?:i'?m |we'?re )?(?:gonna|going to|gunna)|if you (?:can|could|would)|when you (?:can|get a chance|get a minute)|do me a favor and)[ ,]{1,2}`,
);
/** "Might skip line 3": nobody can tell yet. */
export const PERHAPS = here(String.raw`(?:(?:i|we|they|he|she) )?(?:might|may(?! as well)|maybe|perhaps|possibly|probably|thinking (?:of|about)|considering|about to|should (?:we|i)|do (?:we|you)|did (?:we|you|i))(?: (?:have|need|want) to)?[ ,]{1,2}`);

/* ------------------------------------------------------------------ */
/* What they do not want                                               */
/* ------------------------------------------------------------------ */

const WHOLE_LIST = String.raw`(?:attached |above |below |original |last |whole |entire )?(?:list|order|quote|quotation|rfq|one|job|request|po|ticket|sheet|bid|cart)`;
const A_LIST = String.raw`(?:the|this|my|our|that|your) ${WHOLE_LIST}${ENDS}`;
/** Off the list, and not "off the truck". */
const AWAY = String.raw`(?:off|out)(?!(?: of)? the (?!${WHOLE_LIST}${ENDS}))`;
export const TAKE_OFF = here(
  `(?:${words(String.raw`
    scratch|cancel|void|delete|remove|disregard|ignore|omit|forget(?: about)?|never ?mind|nvm|skip|lose|nix|strike(?: (?:out|off))?|kill|ditch|scrap|drop|eliminate|exclude
    (?:take|leave|cross|pull|knock|keep) (?:off|out)|take away|get rid of|hold off on|hold(?= (?:off )?(?:${LABEL} ?#? ?\d|#))|pass on|do without
    no need for|(?:(?:i|we)(?:'re|'m| are| am) )?(?:good|covered|all set) (?:on|with)
    (?:don'?t|do not|dont) (?:send|ship|include|quote|price|order|bring|pack|bother with|worry about|add)
    quit[ae]|elimin[ae]|cancel[ae]|borr[ae]|olvid[ae](?:te)?(?: de)?
  `)}) `,
);
/** "All but line 4", "approved, minus item 2". "We have everything except line 3" says the opposite. */
export const ALL_BUT = here(
  String.raw`(?:(?:all|everything|(?:the |this )?whole (?:thing|list|order|quote)|it all)(?: (?:of (?:it|them|this|that|these|those)|on (?:the|this) (?:list|quote|order)))?,? (?:but|except(?: for)?|other than|besides|minus|less|without|excluding)(?: not)?|minus|excluding|except(?: for)?|without|leaving (?:off|out)|but not|less(?= (?:${LABEL} ?#? ?\d|#))) `,
);
/** Where one of these may stand in the middle of a sentence. */
export const BUT_FOR = /(?<!\b(?:have|had|has|got|received|found|sent|shipped|delivered|brought|need|needs) )\b(?=(?:all|everything|(?:the |this )?whole (?:thing|list|order|quote)|it all)\b[a-z ]{0,24},? (?:but|except|other than|besides|minus|less|without|excluding) |(?:minus|excluding|except(?: for)?|without|leaving (?:off|out)|but not|less) (?:the |[a-z]{1,8}-?\d|# ?\d|(?:line|item|row)s? ))/g;
/** "We have everything except lines 2 and 3", "cancel all but line 2": those are what they still want. */
export const HAVE_THE_REST = /\b(?:have|had|has|got|received|found|sent|shipped|delivered|brought|cancel|skip|drop|scratch|strike|delete|remove|omit|forget|kill|nix|scrap|(?:don'?t|do not|no longer) (?:need|want)|(?:take|leave) (?:off|out))\b[a-z ]{0,30}$/;
/** What stands in front of "except the 230s" when they say yes to the rest. */
export const AGREED = /^(?:(?:ok|okay|yes|yep|sure|please|pls|looks good|great|perfect|thanks)[ ,.!:-]{1,3}){0,3}(?:(?:please |pls |you can |we can )?(?:go ahead|proceed|(?:order|ship|send|enter|book|release|do)(?: it| this| that| them)?)|approved|looks good|sounds good|good to go|all good|(?:it'?s |that'?s )?good|ok|okay|yes)(?: (?:with|on) (?:it|this|that|the (?:order|quote|list|rest)))?[ ,-]*$/;
/** "No line 2 please." */
export const NONE_OF = here(String.raw`no (?=(?:${LINE} ?)#? ?\d|# ?\d)`);
export const DONT_NEED = here(
  String.raw`(?:${WHO}(?:'ll| will| would)? )?(?:(?:actually|really|just|also|probably|definitely) )?(?:don'?t|dont|do not|no longer|won'?t|wont|will not|doesn'?t|does not|didn'?t|did not|never|(?:not|aren'?t|isn'?t) (?:gonna|going to)|ya no) (?:(?:actually|really|even|ever|be) ){0,2}(?:need(?:ing|s|ed)?|want(?:ing|s|ed)?|require|use|ocup\w{1,4}|necesit\w{1,4}|quier\w{1,2}|queremos)(?: to (?:order|buy|get|have))? `,
);
/** "Don't skip", "never said to drop": they want it all the more. */
export const NOT_TO = here(String.raw`(?:(?:(?:i|we) )?(?:didn'?t|did not|never) (?:say|said|ask(?:ed)?|mean|meant|told|tell)(?: you| anybody| anyone)? to|don'?t|do not|dont|never|not to|(?:can|could) you not|make sure not to|be sure not to) (?:(?:ever|go|and) ){0,2}`);
export const AROUND = here(String.raw`(?:take|leave|strike|cross|pull|knock|cut|mark|get|keep|have) `);
export const OFF = here(String.raw` ${AWAY}(?:(?: of)? ${A_LIST})?${ENDS}| from ${A_LIST}`);

/** Behind what they name: "is not needed", "can come off", "we don't need". */
export const GONE = here(
  String.raw`(?:'(?:s|re) (?:not|no longer) (?:needed|required|wanted)|,? (?:${words(String.raw`
     (?:is|are|was|were)(?:n'?t| not| no longer)(?: (?:really|actually|even))?(?: (?:gonna|going to) be)? (?:needed|required|wanted|necessary)
     (?:won'?t|wont|will not|will no longer) be (?:needed|required|wanted|necessary)
     (?:can|could|should|must|may|needs? to|has to|have to|got to|gotta)(?: (?:just|now|also|all|both|please))? (?:come ${AWAY}|be (?:removed|cancell?ed|taken ${AWAY}|left ${AWAY}|dropped(?! (?:off|at|by|in|on|to))|skipped|deleted|struck|scratched|omitted|pulled|scrapped|nixed|voided|crossed ${AWAY}|disregarded|ignored))
     (?:can|could) (?:just )?go(?: away)?(?= ?(?:$|[.,;!?)]| too| also| as well| please))
     (?:is|are|was|were|has been|have been|got|gets?)(?: (?:now|all|both))? (?:cancell?ed|scratched|nixed|scrapped|dropped(?! (?:off|at|by|in|on|to))|void(?:ed)?|deleted|removed|off (?=${A_LIST})|out of (?=${A_LIST}))
     (?:is|are) (?:now )?(?:on hold|a no(?: go|-go)?(?= ?(?:$|[.,;!?)])))
     (?:${WHO}(?:'ll| will| would)? )(?:(?:actually|really|just|also|probably|definitely) )?(?:don'?t|dont|do not|no longer|won'?t|wont|will not|doesn'?t|does not)(?: (?:actually|really|even|be)){0,2} (?:need(?:ing|s)?|want(?:ing|s)?|require)(?: (?:it|them|those|that))?
     (?:${WHO} )?(?:can|could) (?:just )?(?:skip|drop|cancel|scratch|remove|delete|omit|forget(?: about)?|leave ${AWAY}|take ${AWAY}|do without|live without|hold off on|pass on)(?: (?:it|them|those|that))?
     ya no (?:(?:me|lo|la|los|las|se) ){0,2}(?:ocup\w{1,4}|necesit\w{1,4}|quier\w{1,2}|queremos|va|van)
  `)}))${ENDS}`,
);
/** "QO230 - not needed", "line 2: cancel", "line 3 no". */
export const MARKED = here(
  String.raw`(?: ?(?::|-{1,2}|=|–|->|>|,) ?| )(?:please |pls |just )?(?:cancel(?:led|ed)?|skip|remove|delete|scratch|drop|omit|void|strike|nix|nope|pass|none|zero|on hold|hold(?: off)?|(?:not|no longer)(?: (?:needed|required|wanted|necessary))|no(?: thanks| thank you)?(?= ?(?:$|[.,;!)]))|don'?t (?:need|want)(?: (?:it|them|this|that))?|no need|take (?:it |them )?${AWAY}|leave (?:it |them )?${AWAY})${ENDS}`,
);
/** "The QO230 is off", which may mean the list, its count or a breaker that tripped. */
export const IS_OFF = here(String.raw` (?:is|are|was|were)(?: (?:all|both|now))? (?:off|out)${ENDS}`);

/* ------------------------------------------------------------------ */
/* What they want and nothing else                                     */
/* ------------------------------------------------------------------ */

const THEY = "(?:(?:i|we|they|he|she)(?:'ll| will| would|'d)? )?";
const ORDERS = "(?:need|want|take|do|get|order|send|ship|quote|approve|go with|keep)";
/** Sets the others aside in so many words. */
export const ONLY = here(String.raw`(?:${THEY}(?:only|just)(?: (?:really|actually))?(?: ${ORDERS}(?: (?:me|us))?)?|${THEY}${ORDERS}(?: (?:me|us))? (?:only|just)) `);
/** "Go ahead with", "we'll take": what they do not name is not ordered. */
export const GOES_AHEAD = here(
  String.raw`(?:(?:go ahead|proceed|move forward|move ahead|run|good to go|good|ok|okay|yes)(?: and (?:order|ship|send|enter|book|place|release))?(?: (?:with|on|for|to))?|approv(?:e|ed|ing)(?: (?:for|on))?|${THEY}(?:take|do|go with)|(?:order|ship|send|enter|book|release|get)(?: (?:me|us))?|${THEY}(?:need|want)) `,
);
export const KEEP = here(String.raw`(?:keep|leave) `);
/** ", drop the others", "and nothing else". */
export const NO_MORE = here(
  String.raw`(?: ?[,;-]{1,2})?(?: (?:and|but|then))?(?: (?:you can|we can|please|pls|just))? ?(?:(?:cancel|drop|skip|scratch|remove|forget(?: about)?|lose|delete|omit|leave (?:off|out)|take (?:off|out)|don'?t (?:need|want|send|ship)|do not (?:need|want|send|ship)|no need for|not|no) (?:all )?(?:of )?(?:the )?(?:rest|others?|other (?:ones?|lines?|items?|two|three|four|five)|remaining(?: (?:ones|lines|items|two|three|four|five))?|remainder|balance)|nothing else|that'?s (?:it|all)(?: (?:we|i) need)?|(?:is|are) all(?: (?:we|i) need)?|only)${ENDS}`,
);
/** "Line 3 is fine", "lines 1 and 2 yes". */
export const STAYS = here(
  String.raw`(?:(?: ?(?::|-{1,2}|=|–|,) ?| )(?:is |are |looks? |still |all )?(?:yes|yep|yeah|ok|okay|good|fine|correct|right|as is|unchanged|(?:stays?|remains?|the)(?: the)? same|stays?|good to go)|(?: as is| the same| alone| on(?: there)?| in(?: there)?| there))${ENDS}`,
);
/** "Lines 1 and 3 approved." */
export const APPROVED = here(String.raw`(?: ?(?::|-{1,2}|–|,) ?| )(?:is |are )?(?:approved|a go|good to go|only)${ENDS}`);

/* ------------------------------------------------------------------ */
/* Another count                                                       */
/* ------------------------------------------------------------------ */

const FIGURE = String.raw`(?:(?:a|one|two|three|\d{1,3}) dozen|\d{1,3},\d{3}|\d{1,5}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|zero|none|nothing)(?!\d|[./]\d|["'%])`;
const UNIT = String.raw`(?: ?(?:x|ea|each|pcs?|pieces?|apiece|total|box(?:es)?|bx|rolls?|rl|spools?|cases?|cs|cartons?|ctn|bags?|packs?|pk|sticks?|lengths?|feet|foot|ft|cans?|cyl|cylinders?|jugs?|bundles?|sets?|units?))?${ENDS}`;
const EACH = String.raw`(?: (?:each|ea|apiece|total|of (?:each|them|those)))?`;
const NOT_WHAT_IT_SAYS = String.raw`(?:,? (?:not|instead(?: of)?|rather than)(?: (?:the )?\d{1,5}(?: (?:ea|each|pcs?|it says|listed|shown))?| what(?:'s| is| it| i| we| you)(?: [a-z]{2,8}){1,3})?)?`;
export const NOTHING = /^(?:0|zero|none|nothing)\b/;
export const FIGURE_HERE = here(`${FIGURE}${UNIT}${EACH}${NOT_WHAT_IT_SAYS}`);
export const FIGURE_ALONE = here(FIGURE);
/** "Lines 2 and 3 should be 10 and 20": one for each. */
export const NEXT_FIGURE = here(String.raw` ?(?:,|&|\/|and|, and) ?\d{1,5}(?: ?(?:ea|each|pcs?))?(?: respectively)? ?(?:$|[.;!?])`);
const HOW_MANY = "(?:the )?(?:qty|quantity|quantities|count|counts|number|amount)";
const A_LINE = String.raw`(?:the )?(?:${LABEL} ?#? ?\d|# ?\d|(?:first|second|third|fourth|fifth|sixth|seventh|eighth|last|top|bottom) ${ONE_OF_THEM})`;
export const SET = here(String.raw`(?:make|change|switch|bump|raise|lower|cut|drop|reduce|increase|set|up|update|edit|correct|fix|adjust|put|keep|leave) (?:${HOW_MANY} (?:on|of|for|in) )?`);
export const SET_TO = here(String.raw`(?:'s)?(?: ${HOW_MANY})?(?: (?:up|down|back))?(?: from \d{1,5}(?: ?(?:ea|pcs?))?)?(?: ?(?:to|at|=|:|be|into|->) ?| )(?=${FIGURE})`);
export const IS_NOW = here(
  String.raw`(?:'s)?(?: ${HOW_MANY})?(?: ?[:=] ?| ?-> ?| - |, ?| ?x ?|,? (?:should(?: have)?(?: (?:be|say|read|been))?|needs? to (?:be|say)|has to be|have to be|must be|is(?: (?:now|really|actually|supposed to be))?|are(?: now)?|to|qty|quantity|make (?:it|that|them)|change (?:it |that |them )?to|(?:(?:i|we) )?(?:only )?(?:need|want)|give me|send(?: me)?|only|just) | )(?:only |just )?(?=${FIGURE})`,
);
/** "Need 10 of line 2", "only 6 on item 3", "add 3 more to line 2". */
export const SO_MANY = here(
  String.raw`(?:(?:(?:i|we) )?(?:just |only )?(?:add|throw in|tack on|give me|need|want|send|get|ship|order|quote|do|take|make (?:it|that)|change (?:it|that) to)(?: (?:me|us))?(?: (?:just|only))? |only |just )?(?:another |an extra |an additional )?(?=${FIGURE}(?: (?:more|extra|additional))?${UNIT}${EACH}(?: (?:more|extra|additional))? (?:of|on|for|to|onto) ${A_LINE})`,
);
export const OF_LINE = here(String.raw`(?: (?:more|extra|additional))?${UNIT}${EACH}(?: (?:more|extra|additional))? (?:to|onto|of|on|for) `);
export const ON_TOP = /\b(?:more|extra|additional|another|add|throw in|tack on)\b/;
/** "Line 3: add 2", "line 3 needs 2 more". */
export const PLUS = here(String.raw`(?: ?[:,-]{1,2} ?| )(?:(?:i |we )?(?:needs?|want|wants) )?(?:(?:add|plus|\+ ?)(?: (?:another|an extra))? ?(?=${FIGURE})|(?:another )?(?=${FIGURE} (?:more|extra|additional)${ENDS}))`);
export const MORE_BEHIND = here(String.raw`(?: (?:more|extra|additional))?${UNIT}(?: (?:more|extra|additional))?`);
export const DOUBLE = here(String.raw`(?:double|twice)(?: up)?(?: on)? (?:${HOW_MANY} (?:on|of|for) )?`);
export const DOUBLED = here(String.raw`(?: ?[:,-]{1,2} ?| )(?:should be |needs to be |can be |has to be )?(?:doubled?|twice)(?: (?:it|that|them|up|as many))?${ENDS}`);
export const HALVE = here(String.raw`(?:halve|half(?: of| on)?|cut) (?:${HOW_MANY} (?:on|of|for) )?`);
export const IN_HALF = here(String.raw` in half`);

/* ------------------------------------------------------------------ */
/* Another item, a price, nothing in its place                         */
/* ------------------------------------------------------------------ */

export const SWAP = here(String.raw`(?:make|change|switch|swap|replace|turn|substitute|sub|update|correct|fix)(?: out)? `);
export const FROM = here(String.raw` from `);
export const INTO = here(String.raw` (?:(?:over )?to|into|for|with|out for|be) (?:an? )?| an? `);
export const SHOULD_BE = here(
  String.raw`(?:(?: is| was|'s) (?:wrong|not right|incorrect|off|a typo|a mistake|messed up))?(?: ?[,;-]{1,2})?(?: (?:it|that|this))? (?:should(?: have)? (?:be|say|read|been)|needs? to (?:be|say)|has to be|have to be|must be|is (?:supposed|meant) to be|is (?:really|actually|now)|are (?:supposed|meant) to be) (?:an? )?`,
);
export const SPACE = here(" ");
export const NOT_THE = here(String.raw`,? (?:not|instead of|rather than|and not) (?:an? )?`);

const PER = String.raw`(?: ?(?:\/|per|a|an) ?(?:ea(?:ch)?|pieces?|pc|pop|foot|ft|rolls?|box|bx|spool|case|c|m|cft|mft|hundred|thousand|100(?: ?ft)?|1000(?: ?ft)?|stick|length|lb|jug|can|unit)| ?(?:ea|each|apiece))?`;
/** Money by its sign, its cents, or both. */
export const MONEY = here(String.raw`(?:\$ ?\d{1,3}(?:,\d{3})+(?:\.\d{1,4})?|\$ ?\d{1,6}(?:\.\d{1,4})?|\$ ?\.\d{2,4}|\d{1,6}\.\d{2,4}|\.\d{2,3})(?!\d)${PER}${ENDS}`);
export const PRICED = here(String.raw`(?:do|get|hit|meet|match|give (?:me|us)|need|want|offer|sell|be (?:at|around|under|below)) (?=\$|\d|\.\d)`);
export const ON = here(String.raw` (?:on|for) `);
export const SET_PRICE = here(String.raw`(?:make|change|drop|lower|get|bring|put|set|do|sell|quote|price|need|want|take|hold|keep|leave) `);
export const AT_PRICE = here(String.raw`(?:'s)?(?: (?:price|pricing|cost))?(?: ?[@:=] ?| - |,? (?:down )?(?:to|at|for|around|under|below|(?:should|must|needs? to|has to|have to) be|to be|needs?|need it|need them|be)(?: (?:at|around|under|below|like))? )`);

const NO_SUBS = String.raw`(?:no|without) (?:subs?|substitut\w{1,6}|alternat\w{1,5}|equals?|equivalents?)`;
/** "No substitutes on line 3." */
export const NO_SUBS_ON = here(String.raw`(?:${NO_SUBS}(?: (?:please|pls))? (?:on|for) |(?:don'?t|do not|never) sub(?:stitute|stitutions?)?(?: (?:on|for|out))? )`);
export const EXACTLY = here(String.raw`(?: ?(?::|-{1,2}|–|,) ?| )(?:has to be |have to be |must be |needs? to be |is |are )?(?:${NO_SUBS}|(?:the )?exact(?:ly)?(?: (?:match|part|one|ones|item|number|as (?:listed|specified|shown)))?(?: only)?|as specified|(?:can'?t|cannot|don'?t|do not)(?: be)? sub(?:stitut\w{1,5}|bed)?(?: (?:it|them))?)${ENDS}`);

/* ------------------------------------------------------------------ */
/* Where it is over                                                    */
/* ------------------------------------------------------------------ */

/** "And line 4 as well." */
export const AS_WELL = here(String.raw`[ ,]{1,2}(?:too|also|as well)${ENDS}`);
/** Words behind it that change nothing. */
export const TAIL = here(
  String.raw`[ ,]{1,2}(?:please|pls|plz|por favor|thanks|thx|thank you|ty|too|also|as well|now|then|guys|lol|sorry|after all|any ?more|any ?longer|entirely|completely|altogether|for now|this time|at all|either|for (?:this|the) (?:job|order|one|project)|(?:from|off|on|in|of|out)(?: of)? ${A_LIST}|if (?:you (?:can|could|don'?t mind|would)(?: please)?|(?:it'?s |that'?s |its )?(?:not too late|ok|okay|alright|all right|possible)))${ENDS}`,
);
/** Words behind it that leave open whether they mean it, or when. */
export const HANGS = here(String.raw`[ ,]{1,2}(?:until|till?|'til|if|unless|before|by|yet|in case|or|today|tomorrow|this (?:week|month|afternoon|morning)|next (?:week|month)|right (?:away|now)|asap|first|for (?:a|an|another|\d))\b`);
/** The end of the sentence, a comma, or a word that something new starts with. */
export const OVER = here(
  String.raw`(?: ?[.!?]{0,3} ?$| ?[,;:!?()/]| -{1,2} | (?:and|but|so|then|also|plus|because|cause|cuz|since|as|we|i|he|she|they|it|it's|its|we're|we've|i'm|i've|they're|he's|the|customer|found|got|had|have|already|change|need|needs|want|add|just|send|make|keep|everything|rest|all|let|call|no|not|job)\b)`,
);

/**
 * A question of its own behind a clause: "and can you do $14.50 on line 3?". What
 * points back, as "is that right?" and "can you fix it?" do, asks about the clause.
 */
export const ASKS_ANEW = new RegExp(
  String.raw`(?:(?:^|[,;:.!)-]) ?(?:(?:and|but|so|also|then|plus) )?(?:what|when|where|who|which|how|why|any)|(?:^|[,;:.!)-]| ) ?(?:(?:and|but|so|also|then|plus) )?(?:can|could|would|will|do|does|did|is|are|have|has|should|may) (?:you|u|ya|y'?all|we|i|they|he|she|the|there|your|our|my|any|anybody|anyone|somebody|someone|${LINE} ?#? ?\d))(?! (?:think|agree|mean|see|know)\b)(?![^?]*\b(?:it|that|this|them|those|these|right|correct|ok|okay|sure|too late|possible|instead)\b)(?: [^ ?]+){1,40} ?\?\W*$`,
);

/* ------------------------------------------------------------------ */
/* Sentences worth reading                                             */
/* ------------------------------------------------------------------ */

/** A sentence without one of these is about no line that stands somewhere else. */
export const HINT = new RegExp(
  String.raw`(?:\b${LABEL}|#) ?#? ?\d|\b(?:first|second|third|fourth|fifth|sixth|last|top|bottom|\d(?:st|nd|rd|th)) |\b(?:needed|required|wanted|necessary|needs?|want|off|out|cancel\w{0,4}|skip\w{0,4}|removed?|deleted?|scratch\w{0,2}|drop\w{0,4}|omit\w{0,3}|go|void|strike|nix|only|just|keep|rest|others?|ocup\w{1,4}|necesit\w{1,4})\b`,
);
/** Where another clause may start. */
export const CLAUSE = /[,;:(] ?| -{1,2} | (?:and|but|so|then|also|plus) /g;
/** Lines named by their place, wherever they stand in a sentence. A "#2" or "number 8" in front of a word for goods is a gauge. */
export const BY_PLACE = new RegExp(
  String.raw`(?<![a-z\d-])(?:${LINE} ?#? ?\d{1,3}(?![a-z\d"'%])(?!-[a-z])(?![./]\d)|(?:#|numbers? |nos?\. ?)\d{1,2}(?=$|[.,;:!?)]| (?:is|isn't|are|aren't|was|can|could|should|might|may|will|won't|needs?|has|to|for|on|in|and|please)\b))`,
  "g",
);
/** "The second one": which of them, or one they had long ago. Only a word about an order makes it worth reading. */
export const BY_TURN = new RegExp(String.raw`(?<![a-z\d-])(?:the|that) (?:first|second|third|fourth|fifth|sixth|seventh|eighth|last|top|bottom) (?:one|line|item|row|entry)s?${ENDS}(?! (?:(?:you|u|we|i|they|he|she|that|which)(?:'?ve|'?d)? (?:sent|shipped|gave|sold|got|had|have|bought|ordered|received|put|installed)|came|shipped|arrived|showed|failed|broke|died|went|lasted|never|there)\b)`, "g");
export const OF_AN_ORDER = /\b(?:change|make|switch|swap|replace|wrong|should|instead|typo|mistake|cancel\w{0,4}|skip|drop|split|pack|qty|quantity|need(?:s|ed)?|subs?|substitutes?|substitutions?|ship|send|deliver|hold|double|off|out|for the|goes to|price)\b/;
export const OPENS_WITH_PLACE = new RegExp(String.raw`^${LINE} ?#? ?(\d{1,3})(?![a-z\d"'%]) ?[:.)–-]{0,2} ?`);
/** "Line 2 breakers should be 40 amp" is none of the rows of a list. */
export const NO_ROW = /^(?:the|qty|quantity)\b|\b(?:should|wrong|instead|change|switch|swap|replace|make|typo|mistake|meant?|correct(?:ion)?)\b/;
/** They want another count, another item or none at all. "Line 2 is for the shop" and "line 3 I need by Friday" do not. */
const WANTS_CHANGE = new RegExp(
  String.raw`\b(?:change|changed|make|switch|swap|replace|wrong|should|shouldn'?t|instead|typo|mistake|error|correct(?:ion|ed)?|incorrect|meant?|double|triple|half|more|less|fewer|extra|only|qty|quantity|count|cancel\w{0,4}|skip|remove|off|out|not|no|or|delete|drop|hold|split|if|unless|until|to \d{1,5}|\d{1,5} (?:ea|each|pcs?)|need(?:s|ed)?(?! (?:${LINE}[ \d,&#-]*(?:and [ \d#]+)?)?(?:(?:it|them|this|that|these|those|an?|the|to be|with) ){0,2}(?:by|on|for|before|asap|right|today|tomorrow|next|this|no later|shipped|delivered|certs?|certified|certificates?|msds|sds|submittals?|signature|lift ?gate|labell?ed|labels?|tags?|tagged|photos?|pictures?|pics?|cut ?sheets?|spec ?sheets?|delivery|shipping)\b))\b`,
);
/** Whether a sentence that names a line wants something else of it. */
export const wantsChange = (words: string): boolean => WANTS_CHANGE.test(words);
