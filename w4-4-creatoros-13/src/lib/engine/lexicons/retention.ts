/**
 * What people say while they're warming up, and while they're leaving. Patterns
 * match a whole clause in lower case with the punctuation taken out, so
 * "hey everyone" is a greeting and "hey, that's my coat" is not.
 */

const words = (text: string): ReadonlySet<string> => new Set(text.split(/\s+/).filter(Boolean));

const THEM = "(?: (?:there|everyone|everybody|guys|all|you guys|y'all|friends|folks|people|team|gang|besties|babes|fam|world|lovely people|you lovely people|my loves|again))*";

export const GREETINGS: readonly RegExp[] = [
  new RegExp(`^(?:good morning|good afternoon|good evening|morning|evening|happy (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))${THEM}$`),
  /^(?:hey|hi|hello|hiya|heya|yo|howdy)(?: (?!i\b|you'|if\b|do\b|did\b|have\b|can\b|that's\b|what\b|why\b|how\b)\S+){0,3}$/,
  new RegExp(`^(?:what's up|what is up|how's it going|how are we doing|how are you(?: doing)?(?: today)?)${THEM}$`),
  /^(?:and )?welcome(?: back)?(?: to (?:my|the|another|today's|this)(?: \S+){1,5})?$/,
  /^(?:i |i'm )?(?:hope|hoping) (?:you're|you are|everyone's|everyone is|you've|you have|you|everyone)(?: all)?(?: (?:doing|having|had|have|keeping|been|well|okay|good|great|a|an|the|lovely|nice|amazing|week|weekend|day|so far))+$/,
  /^(?:it's|its) been (?:a while|a minute|ages|so long)(?: since .+)?$/,
  /^(?:sorry|apologies)(?: about| for| if)? (?:the|my|it's|its|i've|i)(?: \S+){1,8}$/,
  /^(?:i know )?i (?:haven't|have not) (?:posted|been on here|been here|made a video|filmed)(?: .+)?$/,
  /^thanks for (?:stopping by|being here|joining me|clicking|watching this)$/,
];

/** "I'm Priya", "my name is Sam", "it's Bex here", as typed. Their name is above the video already. "I'm a dentist" stays. */
export const NAME_INTRO = /^(?:and |so |it's me,? )*(?:my name(?:'s| is) \S+(?: \S+)?|(?:i'm|i am|it's|this is) (?:(?:Dr|Prof|Mr|Mrs|Ms|Miss|Coach|Chef)\.? )?\p{Lu}[\p{L}'-]+(?: \p{Lu}[\p{L}'-]+)?(?: here| again)?|(?:it's|this is) \S+ (?:here|again))$/iu;
export const NAME_IS_CAPITAL = /(?:'m|am|'s|is) (?:(?:Dr|Prof|Mr|Mrs|Ms|Miss|Coach|Chef)\.? )?\p{Lu}/u;

const WANT = "(?:just )?(?:want|wanted|would like|'d like|am going|'m going|gonna|'m gonna|thought|figured|need|have|'ve got|'ll|will|'m here|wanna)";
const TELL = "(?:talk|chat|speak|tell you|talk to you|speak to you|chat to you|share|share with you|show you|go over|go through|walk you through|take you through|discuss|cover|do a (?:quick |little |short )?(?:video|reel|post)|make a (?:quick |little |short )?(?:video|reel|post)|jump on here|come on here|hop on here)(?: (?:and|to) (?:chat|talk|share|show you|tell you|say|speak)(?: (?:with|to) you)?)?";
const TODAY = "(?:(?:in )?(?:today|today's (?:video|reel|post)|this (?:video|reel|post|one)|tonight|this week|this morning|for today)(?:'s (?:video|reel))? )?";

/** "Today I want to talk about X", with X in the last group. */
export const ANNOUNCEMENTS: readonly RegExp[] = [
  new RegExp(`^${TODAY}(?:i|we)(?: ?${WANT})(?: (?:i'd|to|i would|be|going to))*(?: (?:quickly|just|quick))* ${TELL}(?: (?:to|with) you)?(?: (?:guys|all|today|quickly))*(?: (?:about|on|through|over|with you))* (.+)$`),
  new RegExp(`^${TODAY}(?:we're|i'm) (?:talking|chatting|looking|going through|covering)(?: (?:about|at|on|over))* (.+)$`),
  /^(?:let's|let us)(?: (?:quickly|just))? (?:talk|chat)(?: (?:quickly|today))?(?: about) (.+)$/,
  /^(?:today's|this|tonight's) (?:video|reel|post|one|topic|episode)(?: is|'s)(?: (?:all|just|gonna be|going to be))*(?: about| on) (.+)$/,
  /^(?:the (?:topic|subject|question) (?:today|for today|of the day) is) (.+)$/,
  // "A lot of people have been asking me about progressive overload."
  /^(?:(?:(?:a lot|lots|loads|so many|a few|some|many|most) of )?(?:my )?(?:people|you|you guys|folks|everyone|everybody|followers|clients|patients)(?: all)?|someone|somebody)(?: (?:have|has|had|keep|keeps|kept|are|is|were|always|been|just|recently|constantly))* (?:asking|asked|ask|messaging|messaged|wondering)(?: me)? about (.+)$/,
  /^i(?:'ve| have)? (?:get|got|been getting|been|always get)(?: (?:asked|a lot of questions|lots of questions|loads of questions|so many questions))(?: (?:a lot|all the time|quite a lot|constantly|every week))? about (.+)$/,
];

/** Said about the subject before getting to it: "something I've been thinking about a lot lately, which is X". */
export const ROUNDABOUT = /^(?:something|a thing|a topic|a subject|one thing|a question)(?:,? (?:that|which))? .*?(?:,? (?:which is|and that is|and that's|and it's|that is|and this is|called))(?: (?:about|basically|actually))? (.+)$/i;

/** Clauses that only explain why the video exists. */
export const THROAT_CLEARING: readonly RegExp[] = [
  /^(?:there's|there is|there are|we've got|you've got) (?:just )?(?:a lot|a ton|a load|loads|tons|lots|so many|a million|hundreds|thousands|plenty|all kinds|all sorts)(?: of)?(?: \S+){1,6} (?:out there|right now|these days|nowadays|at the moment|about|around|online|on here)(?: (?:right now|these days|at the moment|nowadays|now|today))?$/,
  /^(?:(?:a lot|lots|loads|so many|a few|some|many|most|all) of )?(?:people|you|you guys|folks|everyone|my followers|clients|so many people|loads of people)(?: all)?(?: have| has|'ve| keep| kept| are always| always| were)?(?: been)? (?:asking|asked|ask|messaging|messaged|dming|dmed|commenting|commented|requesting|requested|wanting|wondering)(?: me)?(?: (?:about|for|to do|to make|to talk about))(?: (?:this|it|that|them|these|those|one|a video on this|this one))?$/,
  /^i(?:'ve| have)? (?:get|got|been getting|had|been having)(?: asked)? (?:a lot|a lot of|loads of|so many|tons of|lots of)(?: (?:questions|messages|dms|comments|requests))?(?: (?:about|on|for))?(?: (?:this|it|that|them|these))?$/,
  /^(?:so )?i(?:'ve| have)? (?:just |really |also )?(?:want|wanted|decided|thought i'd|thought i would|figured i'd|figured i would|been meaning|been wanting|needed)(?: to)? (?:try|test|give|see|check|find out|look|have a look|look into)(?: (?:it|one|them|this|that|some|a few|one of them|for myself|out|a go|a try|a shot|and|see|what|if|it's|happens|happened|the fuss|was|is|all|about|worth|hype|how|well|works|worked|into))*$/,
  /^i(?:'ve| have) been (?:thinking|wondering|talking|going on|obsessing)(?: about| over)?(?: (?:this|it|that|them|these))?(?: (?:a lot|lately|recently|for (?:a while|ages|weeks|months)|all week))*$/,
  /^(?:let's|let us|we'll|i'll)(?: (?:just|quickly))?(?: (?:get|jump|dive|go))(?: (?:right|straight|on|stuck))*(?: (?:into|in|to|started|going|it|this|with|the|video))*$/,
  /^(?:so )?without (?:further ado|wasting any (?:more )?time)$/,
  /^(?:before (?:we|i) (?:start|begin|get started|get into (?:it|this|the video)|jump in|dive in))$/,
  /^(?:just )?(?:bear|stick|stay) with me(?: (?:here|on this|for a (?:second|sec|minute)))?$/,
  /^if you(?:'re| are) new here$/,
  /^if you don't (?:already )?(?:know|follow) me$/,
  /^(?:as|like) (?:i|you|we)(?: (?:guys|all|probably|already|might|may|just|always))* (?:said|say|know|mentioned|can see|saw)(?: (?:before|earlier|already))?$/,
  /^this (?:is|might be|will be)(?: (?:going to|gonna) be)? (?:a )?(?:quick|short|long|bit long|different)(?: (?:one|video|reel))?$/,
  /^(?:i )?(?:just )?(?:want|wanted) to (?:start|begin|kick (?:this )?off) by (?:saying|telling you)(?: that)?$/,
  /^you(?:'re| are)? (?:probably|might be|may be) (?:wondering|thinking|asking)(?: (?:what|why|how|who)(?: \S+){0,6})?$/,
  /^i(?:'ve| have)? (?:just |also )?(?:want|wanted|thought i'd|thought i would|figured i'd|been wanting)(?: to)?(?: quickly| just)? (?:share|give you|offer|talk through)(?: (?:a few|some|my|a couple of|a bit of|you))*(?: (?:quick|honest|little|short|own))* (?:thoughts|tips|things|advice|words|wisdom|insight|insights)$/,
  /^i(?:'ve| have) been (?:hearing|seeing|reading)(?: (?:so much|a lot|loads|so many people|everyone|everybody))+(?: (?:about|talk about|talking about|using|on))?(?: \S+){0,4}$/,
  /^i(?:'ve| have)?(?: (?:just|literally|really))* (?:had|have|need|needed|got) to (?:try|test|see|check)(?: (?:it|one|them|this|that|out|for myself))*$/,
  // Only there to soften the ask that follows.
  /^if (?:you|this|that|it|any of this)(?: \S+){0,2} (?:enjoyed|enjoy|liked|like|loved|found|find|helped|helps|was|is|got|want|made)(?: (?:this|it|that|helpful|useful|you|video|reel|value|out of|something|more|any|at all|interesting|to see|content|the|sense|laugh|smile))*$/,
];

/** Comments on what was just said, with nothing new in them: "which honestly is really fast". */
export const REACTIONS: readonly RegExp[] = [
  /^(?:which|and that|and it|that|it)(?: (?:honestly|actually|to be fair|if i'm honest|i think|for me))? (?:is|was|'s|felt|seemed|feels|seems)(?: (?:actually|honestly|really|pretty|quite|so|very|just|super|kind of|kinda|a bit|genuinely|insanely))* (?:fast|quick|crazy|mad|insane|wild|amazing|impressive|good|great|cool|nice|interesting|weird|funny|a lot|shocking|surprising|ridiculous|unreal|incredible|nuts|big|huge|scary)$/,
  /^(?:and )?(?:i was|i'm|i am)(?: (?:just|honestly|literally|genuinely|really|actually))* (?:like|so)? ?(?:shocked|surprised|amazed|impressed|blown away|wow|what|oh wow|speechless)$/,
  /^(?:it|this|that) (?:blew my mind|was a game-changer|was so good|was unreal)$/,
  /^(?:pretty|really|so|very|kind of) (?:crazy|cool|wild|mad|insane|interesting|impressive|amazing)(?: right)?$/,
  /^(?:i know right|right|crazy right|wow|mad right|how crazy is that|isn't that crazy|isn't that mad|if that makes sense|you know what i mean|do you know what i mean)$/,
];

/** Announcing the end instead of ending. */
export const GOODBYES: readonly RegExp[] = [
  /^(?:(?:so|and|yeah|anyway|okay|but)? ?)*(?:those are|that's|that is|these are|here are)(?: (?:basically|just|all|pretty much|really))* (?:my|all my|the|all the)(?: (?:honest|main|quick|top|best|favourite|favorite|biggest))? (?:thoughts|two cents|take|opinion|opinions|review|experience|advice|tips)(?: (?:on|about)(?: \S+){1,4})?$/,
  /^(?:(?:so|and|yeah|anyway|okay|but)? ?)*(?:that's|that is)(?: (?:basically|pretty much|kind of|all|just))* (?:it|all|everything|me done|a wrap)(?: (?:from me|for today|for now|for this one|for this video|i've got|i have|really|guys|today))+$/,
  /^(?:so |and )?(?:i )?(?:really )?(?:hope|hopefully)(?: (?:that|this|it|some of that|you))*(?: (?:was|is|has been|been|helps|helped|makes sense|made sense|gave|found|enjoyed|liked|learned|got|useful|helpful|useful for you|a bit|something|this|video|out of|some|value|inspiring|interesting|to you|for you|ideas))+$/,
  /^(?:so |and )?(?:thanks|thank you|cheers)(?: so much| very much| a lot| guys| everyone)*(?: (?:for|to)(?: \S+){1,5})?$/,
  /^(?:and )?(?:(?:i'll|i will|we'll) )?(?:see|catch|speak to|talk to)(?: you| ya)?(?: (?:guys|all|soon|later|next time|again|tomorrow|there|around|then|in the next one|in the next video|in the next reel|on the next one|next week|for the next one|very))+$/,
  /^(?:okay |ok )?(?:bye|goodbye|bye bye|bye guys|bye everyone|take care|until next time|ciao|laters|peace|lots of love|much love|love you|love you guys|over and out)$/,
  /^have (?:a|an) (?:good|great|lovely|nice|amazing|wonderful) (?:day|one|week|weekend|evening|rest of your day|night)$/,
  /^(?:so |and |but )?(?:yeah|anyway|anyways|so|okay|right|cool|um|all right|alright)(?: (?:yeah|anyway|so|okay|guys))*$/,
];

export type AskKind = "like" | "follow" | "comment" | "share" | "save" | "link" | "message";

const POLITELY = "(?:(?:so|and|also|please|please do|do|as always|remember to|be sure to|make sure to|make sure you|don't forget to|do not forget to|if you (?:liked|enjoyed|found|want|like)(?: \\S+){1,6}|go ahead and|just|you can|feel free to|you know what to do|hit that|come) )*";

/** What the end of a video asks for. The first match wins, so "like and follow" is a like. */
export const ASKS: readonly (readonly [AskKind, RegExp])[] = [
  ["like", new RegExp(`^${POLITELY}(?:like|give (?:this|it|me)(?: \\S+){0,3} (?:like|thumbs up|heart)|hit (?:the |that )?like|smash|double tap|drop a like|leave a like|thumbs up)\\b.*$`)],
  ["follow", new RegExp(`^${POLITELY}(?:follow|subscribe|hit (?:the |that )?(?:follow|subscribe|bell)|turn on notifications)\\b.*$`)],
  ["comment", new RegExp(`^${POLITELY}(?:let me know|let us know|tell me|comment|drop (?:me )?(?:a|your)|leave (?:me )?(?:a|your)|ask me|any questions)\\b.*$`)],
  ["share", new RegExp(`^${POLITELY}(?:share|send (?:this|it)|tag)\\b.*$`)],
  ["save", new RegExp(`^${POLITELY}(?:save (?:this|it)|bookmark)\\b.*$`)],
  ["link", new RegExp(`^(?:.* )?(?:the |my )?link(?:'s| is)? (?:in|below|down)\\b.*$|^${POLITELY}(?:check out|sign up|download|grab|click|tap|head to|visit|get (?:my|the|your|yours))\\b.*$`)],
  ["message", new RegExp(`^${POLITELY}(?:dm|message|email|text|call|ring) (?:me|us)\\b.*$`)],
];

/** Words an ask is made of. An ask with nothing else in it could end any video. */
export const ASK_WORDS = words(`
  let know tell me us what you think thoughts guys below comments comment in the like follow subscribe share save this it
  video reel post for later more content tips don't forget to make sure please and or a an if enjoyed liked found useful
  helpful your friend friends someone who needs might need drop leave question questions any have got so also link bio
  check out hit that button bell notifications on tag with my page account up see next one i'll go ahead just of these
  things stuff like-minded people everyone everybody them there here is are be can want great new give thumbs
`);

/** Openings a sentence can lose without losing anything. Tried again until none of them fit. */
export const LEAD_FILLERS: readonly RegExp[] = [
  /^(?:(?:and|but|so) )?(?:that's|that is|here's) the thing(?:,| is,?) (?=\S)/i,
  /^(?:(?:and|but|so) )?it(?:'s| is) (?:really |also |just )?(?:important|worth) (?:to (?:note|remember|say|mention|point out)|noting|remembering|saying|mentioning|pointing out) (?:that |here that )?/i,
  /^(?:so|and|but|okay|ok|right|now|well|yeah|yes|oh|um|uh|er|alright|all right|like),? (?=(?:so|yeah|basically|anyway|anyways|okay|ok|right|um|uh|er|honestly|obviously|like|you know|what i (?:did|would say|mean)|what happened|i mean|the thing is|to be honest|at the end of the day)\b)/i,
  /^(?:so )?(?:yeah|basically|anyway|anyways|um|uh|er|obviously|literally|honestly|essentially|like i said|as i said|as you know|you know|i mean|to be honest|to be fair|if i'm honest|if i'm being honest|not gonna lie|i'm not gonna lie|i'll be honest|at the end of the day|in my opinion|if you ask me|for me personally|long story short|needless to say|believe it or not),? /i,
  /^(?:so )?what (?:i|we) (?:did|ended up doing|decided to do)(?: next| then| instead)? (?:was|is),? (?=(?:i|we)\b)/i,
  /^(?:so )?what (?:basically |actually )?(?:happened|happens) (?:was|is|next was|then was),? (?:that |is )?/i,
  /^(?:so )?(?:(?:all|what) )?(?:i'm|i am) (?:trying to say|saying|getting at) (?:is|here is),? (?:that )?/i,
  /^(?:so )?(?:what i (?:would|'d) say|what i mean|all i mean|my point|the point|i guess what i mean|i guess my point|the main thing|the thing) is,? (?:that )?/i,
  /^what i'd say is,? (?:that )?/i,
  /^(?:i (?:just )?(?:want|wanted|have|need|'ve got|have got|gotta|got) to (?:say|admit|tell you)|i must say|let me (?:just )?(?:tell you|say)|i(?:'d| would) (?:just )?(?:say|like to say)),? (?:that |is )?/i,
];

/** Little words in the middle of a sentence, and what's left when they go. */
export const INNER_FILLERS: readonly (readonly [RegExp, string])[] = [
  [/,? (?:um|uh|er|erm|uhm),?(?= )/gi, ""],
  [/, (?:you know|i mean|like|i guess|right|honestly|basically|obviously|to be honest|if that makes sense),(?= )/gi, ""],
  [/ (?:basically|literally|essentially)(?= \p{L})/giu, ""],
  [/\b(I|we|you|they|he|she) (?:actually|honestly|genuinely|just basically|kind of just|sort of just) (?=\p{L})/gu, "$1 "],
  [/\b(really|very|so|super|much|way)(?:,? \1\b)+/gi, "$1"],
  [/\b(is|was|it|just|had|felt|got|were|are|i|we|you) (?:kind of|sort of|kinda|sorta) (?=\p{L})/giu, "$1 "],
  [/,? (?:or|and) (?:something|whatever|anything|stuff|all that|things)(?: like (?:that|this))?(?=[,.!?]|$)/gi, ""],
  [/\bin order to\b/gi, "to"],
  [/\bgo ahead and (?=\p{L})/giu, ""],
  [/\bat this (?:moment|point) in time\b/gi, "now"],
  [/\b(?:the reason why|the reason that)\b/gi, "the reason"],
];

/** Verbs that say something came of it. */
export const RESULT_VERBS = words(`
  gave give got made saved lost gained won sold earned paid cost took went came turned ended dropped grew doubled tripled
  halved booked hit reached finished passed found wrote generated charged returned sent built beat ran slept weighed
  lasted worked invented were was had cleared fixed cut brought spent raised landed signed fed served baked
`);

export const RESULT_PHRASES =
  /\b(?:turned out|ended up|the result|the results|it worked|it didn't work|did not work|by the end|for the first time|and nothing happened|(?:haven't|have not|hasn't|has not|not had|never had)\b.* since)\b/;

/** A new number, a turn or a question gives people a reason to stay for the next line. */
export const TURN_WORDS =
  /^(?:(?:so|and|okay|ok|right|well|now),? )?(?:but|then|except|until|instead|turns out|plot twist|here's|the catch|the problem|the trick|the difference|not|only|suddenly|and then|so then|guess what|wait|nope|no)\b/;

/** Ideas you can't film. */
export const ABSTRACT_WORDS = words(`
  consistency patience discipline mindset journey process value growth authenticity motivation inspiration balance success
  quality passion purpose energy focus potential confidence commitment dedication intention intentions alignment
  transformation wellness habits habit goals goal outcome outcomes strategy engagement connection connections awareness
  progress resilience clarity creativity freedom happiness impact improvement mentality perspective vibe vibes effort
  attitude approach principles values mission vision community trust respect gratitude abundance productivity
  efficiency effectiveness excellence innovation leadership responsibility accountability opportunity opportunities
  challenge challenges experience experiences solution solutions results things destination comfort zone
`);

/** Everyday words that don't make an abstract line any easier to picture. */
export const PLAIN_GLUE = words(`
  key everything important matters matter truly lot building build comes down yourself always never right important
  essential real really good better best long term daily small big little keep keeping staying stay having showing up
  finding creating create about journey end day life self love time way matter align aligned change changes happen
  happens start today fast-paced world today's outside inside
`);
