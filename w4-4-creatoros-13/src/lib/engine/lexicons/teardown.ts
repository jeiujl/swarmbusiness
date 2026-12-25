/** Moves other accounts make, as patterns over one line at a time. Every one has to be something you could point at. */

/** Things people post about without saying which one: "this new tool", "these 7 apps". */
export const NAMELESS_THING =
  /\b(?:this|these|the|one|my|a|an|new|best|\d+)(?: (?:new|free|secret|simple|viral|one|\d+|ai|best|cheap|tiny|little|single|weird|only))* (tool|app|website|software|ai|product|serum|cream|ingredient|supplement|exercise|move|recipe|trick|hack|method|plugin|template|stock|fund|course|gadget|blush|foundation|shampoo|oil|planner|platform|bot|camera|stretch|habit|drink|snack|book|question|phrase|setting|feature)s?\b/i;

/** Capitals in the middle of a line that aren't the name of the thing. */
export const NOT_A_NAME =
  /^(?:I|I'm|I'll|I've|I'd|AI|UK|US|USA|EU|DM|DMs|CEO|PDF|DIY|FAQ|OK|TV|PM|AM|HR|PR|SEO|Instagram|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Christmas|Easter|English|Spanish|French|German|Italian|British|American|God|Mum|Mom|Dad)$/;

export const BIG_PROMISE =
  /\b(?:entire|completely|forever|overnight|instantly|guaranteed?|never (?:again|sleeps?|going back|have to|need)|10x|100x|replaces? (?:your|my|the|every)|chang(?:e|es|ed) (?:your|my) life|changes everything|in (?:just |under |less than )?\d+ (?:seconds?|minutes?|mins|hours?|days?|weeks?)|in one (?:weekend|day|week|hour|click|night)|the only \S+ (?:\S+ )?you(?:'ll| will)? (?:ever )?need|without (?:any )?(?:effort|dieting|trying|exercise)|(?:better|faster|smarter|cheaper|stronger), \S+ (?:better|faster|smarter|cheaper|stronger)|(?:better|faster|smarter|cheaper)\b.*\band never|melts? (?:off|away)|\d+k (?:a|per) (?:month|week|day)|[$\u00A3\u20AC]\d[\d,.]*k? (?:a|per|in a|every) (?:month|week|day))\b/i;

/** Somebody did it and says how it went. */
export const TESTED =
  /\b(?:(?:i|we)(?:'ve| have)? (?:tested|tried|compared|timed|measured|counted|checked|weighed|ran|did it|used it) (?!everything)|for (?:a|one|two|three|four|six|\d+) (?:days?|weeks?|months?|years?) and\b|before and after|side by side|here's what happened|the results?:|turned out|ended up)\b/i;

export const GATED =
  /\bcomment (?:the word )?["'\u201C]?[\p{L}\d]+["'\u201D]? (?:and|for|below|to)\b.*\b(?:send|dm|get|link|guide|list)\b|\b(?:i'll|we'll|i will) (?:send|dm) (?:you|it|over)\b|\bdm me (?:the word )?["'\u201C]?[\p{L}\d]+["'\u201D]? (?:and|for|to)\b|\blink in (?:my |the )?bio (?:for|to get|has|to see) (?:the |my )?(?:full|free|rest|whole|complete|guide|list|recipe|plan|answer)\b|\b(?:full|rest of the|whole) (?:list|guide|recipe|routine|plan|breakdown) (?:is )?(?:in|at|on) (?:my |the )?(?:bio|link|profile)\b/iu;

/** Making people feel late, small or stupid. */
export const FEAR =
  /\b(?:(?:already|left|falling|fall|being left) behind|you're (?:losing|missing|wasting|failing|doing it wrong)|before it's too late|too late|you'll regret|or you'll|wake up|they(?:'re| are) (?:lying|laughing)|you(?:'re| are) (?:broke|lazy|poor)|ruining your|killing your|destroying your|toxic)\b/i;

/** Running out, whether or not it is. */
export const SCARCITY =
  /\b(?:before (?:they|it|this|everyone|the price)\b(?! (?:does|dries|cools|rises))[^.!?]{3,40}|last chance|only \d+ (?:spots?|places?|left|seats?)|(?:spots?|places?|time) (?:are |is )?(?:running out|limited|filling)|ends? (?:tonight|today|soon|at midnight)|limited (?:time|spots|edition)|while (?:it|stocks?) lasts?|get(?:s|ting)? (?:deleted|taken down))\b/i;

export const SECRET =
  /\b(?:nobody (?:is |'s )?(?:talking|tells?|told|talks)|no one (?:is |'s )?(?:talking|tells?|told|talks)|secrets?|illegal|(?:they|doctors|banks|dentists|experts) (?:don't|won't) (?:want you|tell you)|top (?:1|one)%?|hidden|gatekeep(?:ing)?|not supposed to)\b/i;

export const FOR_SOMEBODY =
  /\b(?:for (?:anyone|people|those|everyone) (?:who|with|over|under)|for (?:busy |new |tired |first-time |small )*(?:beginners|parents|mums|moms|dads|runners|founders|nurses|teachers|students|freelancers|owners|businesses|renters|buyers|women|men) (?!everywhere)|if you(?:'re| are) (?!not\b|still\b|reading\b|using\b)(?:a |an |over |under |new |\p{L}+ing )|if you (?:run|own|work|teach|sell|rent|cook for|struggle|suffer|have (?:a|an|kids|curly|dry|oily|back|adhd)))\b/iu;

export const NOT_FOR_SOMEBODY =
  /\b(?:skip (?:it|this|that one) if|not for (?:you|everyone|beginners|everybody)|don't (?:buy|bother|use|do|try) (?:it|this|that)(?: yet)?(?:,)? if|avoid (?:it|this) if|unless you|if you(?:'re| are| have)[^.!?]{3,50}, (?:skip|don't|leave|avoid))\b/i;

export const WENT_WRONG =
  /\b(?:didn't work|doesn't work|did not work|not work(?:ing)?|went wrong|broke|failed|flopped|the (?:catch|problem|downside|bad news)|my mistake|i (?:messed|got it wrong|was wrong|burnt|ruined|regret|hated)|isn't great|wasn't great|not great|worse than|crashed|disappoint(?:ed|ing)|took (?:me )?(?:longer|\S+ (?:more|tries|attempts|goes))|nothing happened|gave up|sent it back|made (?:it )?worse|wouldn't (?:buy|do|use) (?:it|this) again)\b/i;

export const PRICE = /[$\u00A3\u20AC]\s?\d|\b\d+ (?:dollars|pounds|euros|quid|bucks|p|pence|cents)\b|\b(?:it's|it is|totally|completely|100%) free\b|\bcosts?\b(?! you)|\b(?:a|per) month\b/i;

export const STEP = /^(?:step \S+|first|second|third|next|then|after that|finally|now)\b[:,]?/i;

/** Things you'd buy, use or cook, where "which one" and "how much" are fair questions. */
export const HAS_A_PRICE = /\b(?:tool|app|software|product|serum|cream|supplement|gadget|blush|foundation|shampoo|course|camera|planner|platform|ai|book|recipe|dinner|house|flat|plan|kit|machine)s?\b/i;
