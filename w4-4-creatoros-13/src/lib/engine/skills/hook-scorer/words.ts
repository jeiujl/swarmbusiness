/** What the hook checks listen for. Lower case, straight apostrophes. */

function list(text: string): ReadonlySet<string> {
  return new Set(text.split(/\s+/).filter(Boolean));
}

/** Words nobody can picture. Each one costs points. */
export const VAGUE = list(`
  content change changes changed changing completely totally absolutely literally entire entirely truly amazing
  incredible insane insanely powerful ultimate epic awesome success successful growth potential journey strategy
  strategies value values results result level secret secrets hack hacks tips tricks trick things thing stuff something
  everything anything way ways life lifestyle mindset goals dreams dream opportunity opportunities solution solutions
  experience experiences quality important importance consistency consistent motivation motivated inspired inspiration
  productivity productive efficient efficiency effective effectively innovative innovation better best world digital
  unique overwhelming overwhelmed fast-paced engagement presence creativity authentic authenticity impact transform
  seamless seamlessly effortless effortlessly cutting-edge game-changing next-level life-changing world-class smarter
  transformation future lessons learned key passion purpose vibe vibes energy space game hustle grind filler
`);

/** Names a kind of thing, but any one of a thousand. */
export const GENERIC = list(`
  ai app apps tool tools software platform website site page channel account feed video videos reel reels post posts
  product products program programme system method habit habits mistake mistakes tip reason reasons sign signs step steps
    list business businesses brand brands company team project idea ideas person media social instagram tiktok youtube online
  email emails question questions story stories morning night weekend
`);

/** Said to a crowd, so the right people know it is for them. */
export const GROUPS =
  /\b(?:your (?:clients?|customers?|followers|kids|children|parents|patients|students|team|guests|boss|landlord|audience|dog|cat|skin|hair|back|knees)|(?:[\p{L}-]+ )?(?:beginners|owners|buyers|sellers|renters|parents|mums|moms|dads|runners|freelancers|founders|coaches|teachers|nurses|students|creators|designers|developers|landlords|tenants|homeowners|gardeners|writers|therapists|patients|carers|travellers|travelers|vegetarians|vegans|teenagers|toddlers|retirees|introverts|brides|couples|managers|employees|drivers|cyclists|swimmers|climbers|musicians|photographers)|people who|anyone who|everyone who)\b/iu;

export const CONDITION = /\b(?:if|when|before|every time) (?:you|your)\b(?:'re|'ve)?(?: [\p{L}\p{N}'-]+){1,4}/iu;

/** Something they would hate to lose, pay or go through. */
export const COST =
  /(?:\b(?:lose|loses|losing|lost|cost|costs|costing|waste|wastes|wasted|wasting|broke|broken|ruins?|ruined|ruining|kills?|killed|killing|dying|dies|burnt|burned|fails?|failed|failing|fired|sued|fined|refunds?|scams?|scammed|hacked|banned|groggy|sick|pain|hurts?|hurting|injury|split|splits|splitting|rots?|rotting|rotten|mould|mouldy|mold|moldy|leaks?|leaking|flood|flooded|unfollow|ghosted|too late|wrong|deadline|regret|embarrassing|embarrassed|overpaying|overpaid|overcharged|debt|refused|rejected|ignored|empty|invented|toast for dinner|melts? down|goes? quiet|can tell|never read|nobody agreed|don't agree)\b|[£$€] ?\d|\b[\d,.]+ (?:pounds|dollars|euros|quid)\b)/iu;

/** Something they would like to have. */
export const GAIN =
  /\b(?:free|saves? (?:you|me|us)|saved (?:you|me|us)|feeds \w+|in (?:under |about )?[\w-]+ (?:minutes|seconds|hours|days)|without (?:a|an|the|any)|no more|half the|under (?:[£$€] ?\d+|\w+ (?:pounds|dollars|euros|minutes)))\b/iu;

/** A cost or a gain is in the air, but the viewer has to work it out. */
export const HINT =
  /\b(?:changes?|changed|better|faster|easier|cheaper|improves?|helps?|need|needs|worth|bad for|good for|replaces?|(?:fills?|runs?|writes?|plans?|builds?|does|do|gives?|makes?|reads?|saves?|splits?) (?:you|your|it|them)|every time|for you|months?|hours?|minutes?|time|money|sleep|stop|never|mistakes?|again|start|the same|(?:with|in|from) (?:just |only )?one \p{L}+)\b/iu;

export const DOUBT = /\b(?:really|actually|still|even|only|just one|supposedly|allegedly|apparently|without|too good)\b/i;

export const CONTRAST =
  /\b(?:but|yet|until|instead|except|although|though|so why|and nothing|nobody|used to|turns out|better than|worse than|more than|less than|than you|not the|no matter|on purpose|upside down|backwards)\b/i;

/** Somebody else is doing the promising. */
export const ATTRIBUTION =
  /\b(?:says?|said|claims?|claimed|promises?|promised|swears?|reckons?|told me|tells you|supposed to|allegedly|apparently|believe|believes|assume|assumes|think|thinks)\b/i;

/** The creator had a go. */
export const TESTED =
  /\b(?:i|we)(?:'ve| have)? (?:just |also |only |then |even )?(?:tried|tested|checked|ran|gave|asked|let|put|used|timed|counted|weighed|read|compared|bought|clicked|made|cooked|baked|planted|wore|spent|sent|signed up|took|went|did|started|stopped|quit|set|built|wrote|posted)\b/i;

/** Dismisses a thing, not the viewer: "chatbots are dead". */
export const WRITTEN_OFF =
  /\b(?:is|are|isn't|aren't) (?:dead|over|overrated|a lie|lying|a myth|wrong|pointless|not what you think|not worth it|the problem)\b/i;

/** The verdict, said out loud. */
export const VERDICT =
  /\b(?:(?:is|are|was|were|it's|total|pure|just|all) (?:hype|a scam|a waste|a lie|rubbish|garbage|amazing|incredible|insane|brilliant|perfect|the best|the worst|worth it|not worth it|overrated|underrated|useless)|(?:it|that|this) (?:works|worked|didn't work|doesn't work)|never going back|changed (?:my|your) (?:life|business)|will (?:completely |totally |forever )?(?:change|replace|transform|save|make|help|get|double)|(?:is|are) key|best (?:thing|tool|app) (?:ever|i)|here's why|because)\b/i;

export const GREETING =
  /^(?:(?:hey|hi|hello|hiya|yo)\b(?!,? (?:chatgpt|siri|google))|what's up|good (?:morning|evening|afternoon)|welcome back|welcome to|happy \w+day|my name is|i'm so (?:excited|happy)|so excited|thanks? (?:you )?for)/i;

/** Says what the video will be about instead of starting it. */
export const ANNOUNCING =
  /\b(?:(?:today|in this (?:video|reel|post)),? (?:i|we)|i (?:want|wanted) to (?:talk|chat|share)|let's (?:talk|chat|dive|get into)|i'm going to (?:talk|show|share|tell)|this (?:video|reel) is about|here are (?:some|a few|my)|in today's)\b/i;

/** Questions that aren't really asking. */
export const HOLLOW_QUESTION =
  /^(?:did you know|do you know|do you want|want to|want a|ready to|are you (?:tired|sick|struggling|ready|looking|still struggling)|have you ever (?:wondered|thought)|what if i told|guess what|you know what|how are you|struggling|tired of|looking for|who else|sound familiar)\b/i;

/** Orders that are really adverts: "Unlock your potential". */
export const SLOGAN = /^(?:unlock|unleash|transform|elevate|supercharge|skyrocket|maximi[sz]e|revolutioni[sz]e|level up|discover|master|boost|achieve|reimagine)\b/i;

/** Teases that could sit in front of any video. */
export const TEASE =
  /\b(?:won't believe|feels illegal|top \d+%|here's what (?:the )?(?:top|smart|rich|successful|best)|blow your mind|need to (?:see|hear|know) this|wait (?:for it|until the end|till the end)|nobody (?:is )?(?:talking|tells|told|talks)|no one (?:is )?(?:talking|tells|told|talks)|they don't want you|what happened next|stop scrolling|must see|this changed)\b/i;
