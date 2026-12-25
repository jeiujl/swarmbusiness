/**
 * Word lists for reading comments and messages.
 *
 * Patterns run on text that `readMessage()` has tidied: lower case, slang
 * spelled out, stretched words squeezed ("sooo" is "so"), quoted lines and
 * handles replaced by dots. Weights: 1 is a hint, 2 is likely, 3 settles it.
 */
export type Cue = readonly [weight: number, pattern: RegExp];

/* ---------------------------- Tidying ---------------------------------- */

export const SLANG: Readonly<Record<string, string>> = {
  u: "you", ur: "your", r: "are", ya: "you", yall: "you all", "y'all": "you all",
  pls: "please", plz: "please", plss: "please", plis: "please",
  wat: "what", wot: "what", wht: "what", whats: "what's", wich: "which", whch: "which", whitch: "which",
  wheres: "where's", whos: "who's", hows: "how's", hw: "how", thats: "that's", theres: "there's", heres: "here's",
  cuz: "because", coz: "because", cos: "because", bc: "because", bcoz: "because", becuase: "because",
  tho: "though", thru: "through", thx: "thank you", tnx: "thank you", thnx: "thank you", thanx: "thank you",
  ty: "thank you", tysm: "thank you so much", tyvm: "thank you so much", thankyou: "thank you", cheers: "thank you",
  luv: "love", lov: "love", gr8: "great", b4: "before", ppl: "people", vid: "video", vids: "videos",
  recs: "recommendations", recipie: "recipe", reciepe: "recipe", recepie: "recipe", receipe: "recipe",
  dont: "don't", dnt: "don't", cant: "can't", wont: "won't", didnt: "didn't", doesnt: "doesn't", isnt: "isn't",
  wasnt: "wasn't", arent: "aren't", couldnt: "couldn't", wouldnt: "wouldn't", shouldnt: "shouldn't",
  havent: "haven't", hasnt: "hasn't", aint: "ain't", im: "i'm", ive: "i've", youre: "you're", theyre: "they're",
  gonna: "going to", wanna: "want to", gotta: "have to", kinda: "kind of", lemme: "let me", gimme: "give me",
  dunno: "don't know", idk: "i don't know", wdym: "what do you mean", hmu: "hit me up", abt: "about",
  tmrw: "tomorrow", tmr: "tomorrow", tomorow: "tomorrow", tommorow: "tomorrow", tonite: "tonight", rn: "right now",
  fav: "favourite", fave: "favourite", favorite: "favourite", esp: "especially", probs: "probably", prob: "probably",
  def: "definitely", defo: "definitely", definately: "definitely", ily: "i love you", fr: "for real", msg: "message",
  alot: "a lot", teh: "the", sry: "sorry", soz: "sorry", mom: "mum", mam: "mum", momma: "mum", imo: "in my opinion",
  imho: "in my opinion", ngl: "not going to lie", tbh: "to be honest", omg: "oh my god", insta: "instagram",
  ig: "instagram", helo: "hello", acc: "account", acct: "account", advert: "ad", adverts: "ads",
};

/** Words that keep a double letter when a stretched word is squeezed: "goooood" is "good". */
export const DOUBLED = new Set(
  "good cool free week need soon too see food keep sleep feel seen been look book cook wood room moon tree green three sweet deep feed speed agree off all well will still tell yell bell kill skill full pull hello yellow funny happy sorry pretty little better butter letter carrot tomorrow address stuff less mess miss kiss pass class boss loss cross gross add odd egg".split(
    " ",
  ),
);

/* ---------------------------- Emoji ------------------------------------ */

export const WARM_EMOJI = /[\u2764\u2665\u{1F525}\u{1F44F}\u{1F60D}\u{1F64C}\u{1F4AF}\u{1F970}\u{1F495}-\u{1F49E}\u{1F90D}\u{1F90E}\u{1F5A4}\u{1F9E1}\u2728\u{1F44C}\u{1F929}\u{1F618}\u2B50\u{1FAF6}\u{1F44D}\u{1F389}\u{1F60A}\u263A\u{1F642}\u{1F63B}]/u;
export const LAUGHING_EMOJI = /[\u{1F602}\u{1F923}\u{1F480}\u2620\u{1F606}\u{1F639}\u{1F605}\u{1F604}]/u;
export const CRYING_EMOJI = /[\u{1F62D}\u{1F622}\u{1F97A}\u{1F494}]/u;

/* ---------------------------- Who people mention ----------------------- */

export const PEOPLE =
  "mum|dad|nan|nana|gran|granny|grandma|grandad|grandpa|grandmother|grandfather|mother|father|parents|husband|wife|partner|boyfriend|girlfriend|fiance|kids|kid|children|child|son|daughter|toddler|baby|twins|brother|sister|cousin|aunt|auntie|uncle|niece|nephew|in-laws|boss|manager|client|clients|customer|customers|colleague|colleagues|team|class|students|teacher|landlord|tenant|tenants|agent|neighbour|neighbor|neighbours|neighbors|flatmate|housemate|roommate|friend|friends|mate|best friend|family";

export const EXPERTS =
  "nurse|doctor|gp|midwife|vet|dentist|pharmacist|physio|therapist|psychologist|lawyer|solicitor|accountant|bookkeeper|plumber|electrician|builder|carpenter|joiner|chef|baker|butcher|teacher|tutor|engineer|developer|designer|photographer|videographer|editor|gardener|farmer|florist|mechanic|estate agent|realtor|landlord|barista|hairdresser|stylist|scientist|nutritionist|dietitian|personal trainer|coach|recruiter|potter|tailor|driver|firefighter|paramedic";

export const NATIONS = "italian|french person|spaniard|mexican|indian|german|greek|scot|scotsman|brit|american|local|parent|mum|dad";

/* ---------------------------- Questions -------------------------------- */

const ASKER = "i|you|we|they|he|she|it|this|that|these|those|the|there|your|my|a|an|anyone|people|mine|half|everyone|all|any";
const STARTS = "(?:^|[.!?,;:\\n)] ?|\\b(?:so|but|and|ok|okay|wait|hi|hey|hello|sorry|also|or|then|question|please|help|though|just|though,|god) )";

export const QUESTION_CUES: readonly Cue[] = [
  [3, new RegExp(`${STARTS}(?:which(?! (?:is|was|means|makes|i|you|we))|what's|what(?! (?:i|we|they|he|she|it|an?|you (?:made|did|do|said|say|are|were))\\b)|what a?n? ?\\w+ (?:do|did|are|is) you|where(?:'s| is| are| do| does| did| can| was| you| from| to|\\b(?=[^a-z]*$))|when(?:'s| is| are| do| does| did| will| can| should| was)|who(?:'s| is| makes| made| do| does| did| would| was)|whose|why|how(?:'s| do| does| did| is| are| can| could| would| should| long| much| many| often| big| small| old| deep| far| thick| hot| to| come| about)|how\\b(?=[^a-z]*$))`)],
  [3, new RegExp(`${STARTS}(?:do|does|is|are|am|was|were|can|could|would|will|should|have|has|may|might|isn't|aren't|don't|doesn't|won't|wouldn't|can't) (?:${ASKER})\\b`)],
  [3, /(?:^|[.!?,;:\n] ?|\b(?:so|but|and|ok|okay|wait|also|or) )did (?:i|you|we|they|he|she|the|your|anyone|people)\b/],
  [3, /\b(?:is|are|was) (?:that|this|it|these|those|mine) (?:bad|good|ok|okay|normal|right|safe|enough|too \w+|worth|real|true|fixable|ruined|meant to|supposed to)\b/],
  [2, /[a-z].*\?/],
  // The verb before its subject is a question with or without the mark: "mine went yellow what did i do wrong".
  [3, /\b(?:what|where|when|why|how|which|who)(?: (?!(?:i|you|it|we|they|he|she|this|that)\b)\w+){0,2} (?:do|does|did|is|are|was|were|can|could|should|would|will) (?:i|you|we|they|he|she|it|this|that|those|these|the|your|my|yours|mine)\b/],
  [3, /^(?:is|are|does|do|can|could|would|will|should|has|have) (?!not\b|you believe\b)[a-z']+ (?:any|better|good|bad|safe|worth|ok|okay|different|the same|too|still|really|actually|always|need|work|works|count|help|helps|mean|have|come|go|last|make|also|as|enough|allowed|supposed|easy|hard|cheaper|easier)\b/],
  [2, /^(?:why|how|what|where|when|who|which)\??$/],
  [3, /\b(?:any (?:idea|ideas|tips|advice|recommendations?|alternatives?|chance|suggestions?|recs|good \w+)|anyone know|does anyone|do you know|wondering|curious|confused|if you don't mind me asking|quick question|random question|dumb question|genuine question|one question|serious question|what do you mean|can (?:you|anyone) tell me|link\?|price\?)/],
  [2, /\b(?:i don't (?:get|understand)|help me understand|not sure (?:how|what|which|where|if|whether) )/],
  [3, /\b(?:need to know|dying to know|want to know|love to know|tell me|asking|help me find|desperate to know|remind me|explain|anyone know) (?:what|where|how|who|which|if|whether|when|why|the name)\b/],
  [3, /(?:^|[^a-z'] ?|\b(?:hiya|hey|hi|ok|so|and|but|wait|babe|mate|girl|hun|gorgeous|lovely|amazing) )(?:what's|where's|who's|how's|when's) (?:the|your|that|this|it|in|on|a)\b/],
  [3, /\b(?:can|may|could) i (?:ask|check|use|do|swap|freeze|make|substitute|leave|skip|get|come|still|just use)\b/],
];

/** Shaped like a question, but nobody wants an answer. */
export const NOT_A_QUESTION =
  /\bjust what (?:the|i|we|you|they|my)\b|\b(?:love|know|see|guess|exactly|that's|like|loving) (?:what's|who's|where's)\b|\b(?:nobody's|no one's|are we (?:not|just|all)) going to\b|\bso (?:is|are|was|were|does|do|did|has|have|can|would) (?:my|mine|his|her|their|our)\b(?!.*\?)|\bwho (?:let|gave|allowed|invited|hurt)\b|\bwho's (?:here|watching|with me|cutting|else)\b|\bis (?:it|that) just me\b|\bcan (?:you|we) (?:not|just appreciate|talk about|all agree)\b/;

export const RHETORICAL_PRAISE =
  /\b(?:how is this (?:free|so|not|real|even)|(?:why|how) (?:are|is|do|does) (?:you|this|she|he|it|your \w+) (?:always |look |make it look |even )?(?:so|this|such) \w+|how do you make (?:it|this) look so|where have you been all my life|who else\b|what is this (?:sorcery|magic|witchcraft)|why am i (?:crying|smiling|laughing|obsessed|hungry|emotional)|why did this (?:make|calm|heal)|how have i (?:never|not|only)|where has this been|can you believe|how dare you|why isn't this (?:viral|everywhere|bigger)|why does this (?:not have|only have)|how (?:are you|is (?:she|he|this|it|your \w+)) not (?:famous|viral|bigger|on tv|everywhere)|can i (?:live|move|come (?:live|over)|marry|have your|be your|stay)\b|will you (?:marry|adopt)|who gave you (?:permission|the right))/;

export const RHETORICAL_COMPLAINT =
  /^(?:oh |ah |well )?(?:great|good|lovely|wonderful|brilliant|fantastic|perfect|yay),? (?:yet )?another\b|\b(?:why (?:do|are|is|does|must) (?:you|she|he|it|the|this|your|every|everyone)(?: \w+){0,3} ?(?:always|keep|constantly|shout\w*|yell\w*|scream\w*|mumbl\w*|zoom\w*|loud|fast|slow|the same)\b|with you people|why (?:do|does|is|are) (?:all (?:of )?|every one of )?your (?:\w+ )?(?:videos|reels|posts|captions)\b|why (?:do|does|is|are) every (?:video|reel|post|caption)|who asked|what(?:'s| is) (?:even )?the point|did you even|are you (?:serious|kidding|even)|is this (?:a joke|serious|satire)|why would (?:anyone|you)\b|are you ever going to|do you ever (?:answer|reply|post|show|stop)|why (?:are|is|do|does) (?:you|your \w+|it|everything|everyone) (?:always |all |so |even )?(?:whisper\w*|shout\w*|mumbl\w*|scream\w*|yell\w*|talk\w*|film\w*|squint\w*|wearing|in the dark|on the floor)|why the (?:\w+ )?(?:music|filter|whisper\w*|face|cuts|voice|zoom\w*|effects?)|where(?:'s| is| are) the (?:actual|real|instructions?|measurements?|amounts?|steps?|ingredients?)\b|(?:is|was) this (?:even )?(?:ai|a\.i|sponsored|gifted|paid|real|staged|scripted)\b|how much (?:did|do|are) they pay\w* you|paid for by|what(?:'s| is| was) the point (?:of|in) (?:this|the|any|making|posting)|who even are you|who are you even|is (?:that|the) (?:filter|music|voice|hat|face) necessary|(?:so (?:this is|is this|another)|is this) (?:just )?(?:an|another) ad\b)/;

/** A question mark with an argument behind it: "since when is that quick?" */
export const RHETORICAL_DISAGREEMENT =
  /\b(?:where's|what's|where is|what is|do you have|have you got|got|any) (?:the |a |any |your |some )?(?:evidence|proof|source|sources|data|research|study|studies)\b|\bwhat about (?:people|those|anyone|families|everyone|the rest|us) (?:who|with|on|of|in|that)\b|\bsince when\b|\bin what world\b|\?+ (?:no chance|more like|not a chance|not here|not in|try|yeah right|as if|good luck|come on|really|i don't think so)\b|\bdefine (?:cheap|easy|quick|healthy|budget|small)\b/;

/* ---------------------------- Requests --------------------------------- */

const MAKE = "do|make|test|try|show|cover|review|share|post|explain|add|put|include|drop|film|record|compare|write|react to|teach|upload|talk about|slow|continue|start|bring back|send|give|link";
const WANTED = "tutorial|video|version|recipe|link|part|guide|template|pattern|list|series|episode|sequel|breakdown|walkthrough|update|prompt|pdf|printable|subtitles|captions|playlist|podcast|sauce|details|reel|post|review";

export const REQUEST_CUES: readonly Cue[] = [
  [5, /^(?:please |ok |now |next )?do (?:the|your|a|an|some|more|one|another) [^?]*$/],
  [3, new RegExp(`\\b(?:can|could|would|will) (?:you|someone) (?:please |maybe |also |possibly |just )*(?:${MAKE})(?: us| me| the| a| an| one| some| more| your| another| part| something| videos?| subtitles| captions| about| on)\\b`)],
  [3, new RegExp(`\\bplease (?:could|can|would) you (?:${MAKE})\\b`)],
  [4, /\b(?:can|could|would) (?:you|someone) (?:please |maybe |also |possibly |just |ever )*(?:upload|cover|test|show|break (?:it |this |that )?down|rank|zoom|film|post|share|explain|review|compare|pin|drop|send|write|teach|talk about|include|turn (?:it|this|these) into|react|redo|remake|name the|update|translate|do (?:a|an|one|more|another|some|the)|make (?:a|an|one|more|another|some|this|it)|put (?:the|a|it|this)|go (?:into|through|over)|tell us (?:more|about))\b/],
  [4, /\bcan (?:i|we) (?:request|suggest|have (?:a|the|more)|get (?:a|the|more)|see (?:it|the|a|more))\b/],
  [3, /\b(?:can|could) we (?:please )?(?:get|have|see)\b/],
  [3, new RegExp(`(?:^|[.!,] )(?:ok |okay |now |oh |and |also |hey |hi )?please (?:can you |could you )?(?:${MAKE}|more|we need|i need)\\b`)],
  [3, new RegExp(`(?:^|[.!,] )(?:now |next |ok |okay |please )?(?:do|make|test|try|review|cover|film|show)\\b(?! (?:you|i|we|they|people|this at home|it|not)\\b)[^.!?]{0,60}\\b(?:next|please|one|version|again|edition|too)\\b`)],
  [3, /^(?:now|next|then) (?:do|make|test|try|cover|review|film|show|one|up|video)\b/],
  [3, /\bpart (?:2|two|ii|3|three)\b(?!.*\?)/],
  [3, new RegExp(`\\b(?:we|i) (?:really )?(?:need|want|demand|require)(?: to see)? (?:a |the |an |your |this |that |more |another |full )*(?:${WANTED}|one)\\b`)],
  [3, /\b(?:need|want) (?:this|one|it) but (?:for|with|in)\b/],
  [3, new RegExp(`\\b(?:${WANTED})s? (?:please|now|asap)\\b`)],
  [3, /^(?:please )?(?:drop|send|share|give|post|link|dm|message)\b(?: me| us)? (?:the|your|that|us)\b/],
  [3, /\bmore (?:of (?:this|these|that)|like this|videos|stuff|\w+ stuff|content like|\w+ content)\b/],
  [3, /\b(?:would|i'd|we'd) (?:really |absolutely )?love (?:to see|a |an |one |more |if you|some )/],
  [3, /\byou should (?:try|test|do|make|cover|review|start|film|write|sell)\b/],
  [3, /\b(?:video|reel|content|post) idea\b|\bsuggestion\b|\b(?:next|another) (?:one|video|reel) (?:on|about|should|for)\b/],
  [2, /\bnext\b\s*(?:please)?[.! ]*\p{Extended_Pictographic}*$/u],
  [2, /\bplease\b/],
  [3, /\b(?:i'd|i would|we'd|would) (?:happily |gladly |definitely |actually |honestly )?(?:pay (?:for|good)|buy|watch|read|sign up for)\b.{0,30}\b(?:class|course|book|version|series|podcast|tour|guide|workshop|video|episode|show|one|hours?|tutorial|app|on this|about this|of this)\b/],
  [2, /\b(?:someone|somebody|you) (?:really |honestly |seriously )?(?:needs? to|should|have to|must|ought to) (?:make|do|try|test|film|cover|write|start|sell|bring|post|show|teach|turn|open|publish|put|get)\b/],
  [3, /^(?:please |now |next |ok |okay |and |then )*(?:do (?:one|a|an|some|more|another|us)|(?:try|make|test|show|film|explain|teach|cover|review|compare|bring back|give us|give me|turn) (?:it|this|us|me|one|a|an|the|some|more|that|these|with|another|your))\b(?! (?:myself|yourself|at home|stop)\b)/],
  [3, /\b(?:video|reel|post|tutorial|tour|series|episode|class|one) (?:on|about|of|for|where|showing) .{2,60}\bplease\b/],
  [3, /\b(?:can|could) (?:you|we|someone) (?:please )?(?:link|tag|list|explain|walk us|talk us|remake|redo|bring back|start) (?:the|your|this|that|these|those|a|step|how|why|what|it|us|through)\b/],
  [3, /\b(?:a |another )?(?:class|course|tour|book|podcast|masterclass|workshop) (?:please|when|on this|for this)\b/],
];

/* ---------------------------- Praise ----------------------------------- */

export const PRAISE_CUES: readonly Cue[] = [
  [4, /\bteach me your ways\b|\bcried laughing\b|\b(?:on repeat|on loop)\b|\b(?:made|makes|making) my mouth water\b|^(?:i )?(?:want|need) (?:one|this|it|that|these|ten|both)(?: now| immediately| so bad(?:ly)?| in my life)?[.!]*$/],
  [2, /\b(?:love|loved|loving|adore|adored|living for|here for) (?:this|it|your|the|these|that|those|how|when|seeing|you|everything|every)\b/],
  [3, /\b(?:thank you|thanks(?! to (?!you\b))|gracias|merci|obrigad[oa]|danke|grazie|bedankt)\b/],
  [3, /\b(?:obsessed|genius|brilliant|amazing|incredible|fantastic|excellent|awesome|gorgeous|stunning|beautiful|beautifully|wonderful|phenomenal|magnificent|impeccable|immaculate|legend|legendary|goat|goated|iconic|icon|bravo|superb|chefs? kiss|chef's kiss|life ?saver|gold ?mine|hidden gem|top tier|elite|masterpiece|banger|queen|king|goosebumps|chills|goals|slay|dreamy)\b/],
  [3, /\b(?:this is|that's|it's|you're|you are|is|pure|absolute) (?:\w+ )?(?:gold|perfect|perfection|fire|magic|everything|the best|a gem|art|therapy|unreal|insane|sick|dope)\b/],
  [2, /\b(?:best|favourite|only) (?:\w+ )?(?:account|page|channel|creator|video|thing|series|content|advice|tip|reel|person|teacher|part|one)\b/],
  [3, /\bso (?:helpful|useful|good|clear|calm|calming|clean|satisfying|cute|talented|well|pretty|lovely|nice|smart|clever|relatable|funny|wholesome|inspiring|soothing|cool|kind|underrated|real|crisp|smooth|pleasing|well made|informative)\b/],
  [3, /\b(?:stupidly|insanely|ridiculously|unreasonably|stupid|insane|scary|crazy|too|damn) good\b|\bhate how (?:good|much)\b/],
  [3, /\b(?:needed this|need this in my life|just what i needed|exactly what i needed|life.?changing|changed (?:my life|how i|the way i)|made my (?:day|week|morning|night|commute|year|monday)|healed (?:something|me|my)|speaks? to (?:me|my soul))\b/],
  [3, /\b(?:underrated|you deserve|deserves? (?:a |way |more |so |all )|no notes|10\/10|100\/10|well done|good job|great job|nice work|good work|great work|beautiful work|nice one|good stuff|great stuff|big fan|huge fan|hats off|props to|ate and left|you ate|no crumbs|take my money|dream (?:kitchen|garden|home|job|life))\b/],
  [3, /\b(?:learn(?:ed|t) (?:so much|a lot|more)|finally (?:someone|somebody|a page|an account|a video|one that)|the only (?:\w+ )?(?:account|page|person|one) (?:i|who|that)|never miss|binge(?:d|ing)?|sharing this|shared this|sent this to|showing this|can't stop (?:watching|looking|thinking about)|could watch (?:this|you)|aspire to|want to be (?:you|like you|this)|when i grow up|can't (?:top|beat|fault) (?:this|it|the)|glad i found|so happy i found|came for the)\b/],
  [3, /\b(?:watched|rewatched|seen|replayed) this (?:\w+ )?(?:times|twice|\d+ times|again)\b|\b(?:watched|seen) this (?:\w+ ){1,2}times\b/],
  [2, /\b(?:great|helpful|useful|nice|lovely|perfect|cute|wow|yes|clever|smart|cool|neat|impressive|wholesome|satisfying|good one|good tip|so true|facts|preach|exactly this|this right here|calming|informative|inspiring|talented|well explained|elegant|tidy|cosy|cozy|soothing|the calm|chef)\b/],
  [3, /^(?:saved|saving this|saved this|followed|subscribed|following|new follower|just followed)\b/],
  [3, /\b(?:just (?:followed|subscribed)|instant follow|earned a follow|(?:hit|clicked|pressed) follow|(?:never )?(?:followed|clicked follow|saved|hit save|hit follow) so fast|fastest follow)\b/],
  [2, /\b(?:you|this|these|it|your \w+)(?:'re| are|'s| is)? .{0,24}\bbetter than (?:my|any|most|the|half|all|every|anything|google|school|uni)\b/],
  [3, /\b(?:is my dream|my dream \w+|of my dreams|dream (?:come true|house|studio|setup|wardrobe|trip)|living the dream)\b/],
  [3, /\b(?:look(?:ing)? forward to|can't wait (?:for|to)|excited (?:for|to)|always (?:watch|enjoy|love|look forward)|watch every|never skip|highlight of my|part of my (?:morning|day|week|routine)|why i (?:follow|love|come)|what i (?:follow|signed up|came) for|content i (?:signed|came|needed|want)|glued to|hooked on|addicted to (?:this|your|these))\b/],
  [2, /\b(?:you did that|nailed (?:it|this)|smashed (?:it|this)|crushed (?:it|this)|killing it|on point|spot on|take a bow|round of applause|(?:a raise|an award|an oscar)|well played|you win|won the internet|bestie|a gem|a treasure|protect (?:her|him|this|them)|we don't deserve|convinced me|inspired me|motivated me|makes (?:so much )?sense now|finally (?:makes sense|understand|get it|clicked)|now i (?:get|understand)|clicked for me|light ?bulb|mind blown|blew my mind|mind.?blowing|speechless|jaw (?:dropped|on the floor)|heart eyes|in love with|crying at how)\b/],
  [3, /^(?:thanks|thank you|cheers|ta)\b/],
  [2, /\b(?:that|this|those) \w+(?: \w+)? though\b/],
  [2, /\bthe way you \w+|\bhow you \w+ (?:it|this|things|everything)\b/],
  [2, /^oh my god,? (?:the|your|this)\b/],
  [2, /^(?:ok |okay |and )?the [a-z]+(?: [a-z]+)?(?: on this(?: one)?)?\s*[!>\u2764\u{1F525}\u{1F44F}\u{1F60D}]+/u],
];

/* ---------------------------- Jokes ------------------------------------ */

export const JOKE_CUES: readonly Cue[] = [
  // "Sleep? Don't know her." "Budget? In this economy?"
  [4, /^(?:\w+ ){0,2}\w+\? (?:never (?:met|heard of) (?:her|him|it|them)|don't know (?:her|him|it|them)|in this (?:economy|weather|house)|i (?:go by|hardly)|couldn't be me|(?:not|no) in this house|what's that)/],
  [4, /\basking for a friend\b|\bdon't want to be right\b|\bi'm in this (?:picture|photo|video) and i don't like it\b|\byou lost me at\b|\btag yourself\b/],
  [4, /^not (?:me|my|the|him|her|us) (?:\w+ )?(?:\w+ing|on|with|when|still|in|at)\b/],
  [3, /\b(?:is|does|can|has|will|did) (?:the|that|your) (?:dog|cat|duck|goat|goose|bird|hamster|seagull|pigeon|horse|donkey|toddler|baby|snail|slug)s? (?:\w+ )?(?:single|have|do|take|offer|charge|need|want|hire|run|own|pay|accept|okay)\b/],
  [3, /\b(?:me|my \w+|him|her): |^(?:me|him|her|my \w+), (?:\w+ing)\b/],
  [2, /\b(?:lol|lool|lmao|lmfao|rofl|ha ?ha\w*|hehe\w*|hah\w*|bahaha\w*)\b(?=.*[a-z]{2}.*)/],
  [2, /\bi'm (?:dead|crying|screaming|wheezing|deceased|howling|weak)\b|\bi can't\b\s*[\p{Extended_Pictographic}\s]*$|\bsent me\b|\bnot the \w+|\bkilled me\b/u],
  [3, /\bnot me \w+ing\b|^pov\b|^me\s?:|\balso me\b|\bnobody\s?:|^no one\s?:/],
  [3, /\b(?:personally attacked|feel attacked|feeling attacked|called out|calling me out|i feel seen)\b/],
  [3, /\b(?:left the chat|entered the chat|instructions unclear|plot twist|asking for a friend|tell that to my|would like a word|could never)\b/],
  [3, /\bmy (?:\w+ ){1,2}(?:disagrees|says no|said no|absolutely not|is (?:begging|judging|laughing|shaking|my \w+)|has left|could have told)\b|\bmy (?:\w+ ?){1,2}: /],
  [3, /\bwho (?:let|gave|allowed|invited) (?:him|her|them|you|me|the)\b/],
  [2, /\b(?:the|my) \w+ (?:\w+ ){0,3}(?:reading|watching|judging) (?:this|everyone|me|us)\b/],
  [3, /\bso (?:is|are|was|does|do) my \w+/],
  [3, /\b(?:ah yes|oh yes|oh sure|sure,?) let me (?:just|casually)\b|\blet me just casually\b/],
  [3, /^(?:me|my \w+|nobody|my brain|also me) (?:\w+ly )?(?:pretending|watching|trying|seeing|acting|sitting|lying|waiting|sprinting|running|scrolling|convincing|googling|hiding|nodding|taking notes)\b/],
  [3, /^(?:brb (?=\w)|alexa\b|hey siri|siri|petition to|justice for|free (?:him|her|them)|rip (?:to |my |his |her )?|in this house|narrator\s?:|breaking news|plot twist|note to self|dear diary|coming soon)\b/],
  [3, /\b(?:pays no rent|and it shows|rent free|main character|call the police|arrest|straight to jail|jail|i'm suing|send help|this is a wendy's|one eye open|unhinged|feral|delulu|manifesting|the audacity|list of enemies|my villain era|in my \w+ era|sold my (?:kidney|soul|children|kids)|selling my (?:kidney|soul|children|kids|car|house)|nobody's going to mention|no one's going to mention|are we not going to talk|just like me|living in my walls|sir,? this is|ma'am,? this is|it's the \w+ for me|tell me why|somebody stop|someone stop|hide (?:this|my wallet|your wallet)|don't let my|if my \w+ asks|my husband can never|for legal reasons|allegedly|to my list of)\b/],
  [3, /\bmy (?:therapist|bank|bank manager|husband|wife|boss|neighbours?|cat|dog|mum|dad|oven|freezer|wallet) (?:is|are) (?:going to|never|not ready)\b|\bnever (?:recovering|recover) from\b/],
  [2, /\bthe way (?:i|he|she|it|they|my \w+) (?:just )?\w+/],
  [2, /\bstep (?:1|one)\s?:.*\b(?:i'm out|nope|never mind)\b|\bi'll never\b|\bthings i'll\b|\bin this economy\b/],
];

/* ---------------------------- Stories ---------------------------------- */

const PAST =
  "did|tried|made|used|sent|posted|got|lost|burnt|burned|dropped|bought|quit|started|finished|planted|put|ran|cooked|baked|froze|cried|paid|spent|forgot|went|showed|told|gave|took|moved|signed|left|built|painted|booked|grew|learned|learnt|passed|failed|ruined|broke|killed|fixed|cleaned|sold|joined|met|saw|had|ate|slept|woke|walked|called|emailed|asked|applied|opened|closed|cut|knitted|sewed|drew|filmed|recorded|launched|handed|watched|won|fell|stayed|brought|kept|wrote|read|found|threw|turned|stopped|swapped|switched|gave up|cancelled|missed|helped|finished|turned up|set up|picked|noticed|realised|realized|discovered|followed|adopted|borrowed|survived|ordered|added|poured|mixed|roasted|grilled|fried|boiled|potted|sowed|pruned|picked up|listed|viewed|rented|exchanged|quoted|charged|invoiced|pitched";
const DAY = "monday|tuesday|wednesday|thursday|friday|saturday|sunday";

export const STORY_CUES: readonly Cue[] = [
  [3, new RegExp(`^(?:just |finally |so |ok |okay |well |and |actually |literally )*(?:${PAST}) (?:this|it|mine|my|me|one|the|these|them|a|an|our|in|[$\\u00A3\\u20AC]?\\d+)\\b`)],
  [3, new RegExp(`^(?:just |finally |so |ok |okay |well |and |actually |literally |also |once |same,? |yes,? |yep,? )*(?!ate and left|ate that|ate this|lost me at|made my (?:day|week|morning|night|commute)|made me|put (?!my|mine|our|it|this)|read (?!this and|my|it and)|cut (?!my|mine|it)|saw this|came for|got to |stayed for|kept me|won me)(?:${PAST})\\b(?!:)`)],
  [4, /\b(?:they|he|she|everyone|everybody|family|kids|class|husband|wife|mum|dad|guests|friends|son|daughter|team)(?: all| both)? loved (?:it|them|this|that)\b/],
  [2, new RegExp(`^(?:and |so |ok |well |yes |oh )?(?:i|we)(?:'ve)? (?:just |finally |once |also |actually |literally |only |then |both |even )?(?!watched|saved|followed|found|learned|learnt|came|cried|got to|met you)(?:${PAST})\\b`)],
  [3, /\b(?:grew up (?:on|with|in|doing|eating|watching|next)|been (?:doing|using|trying|making|growing|living|waiting|at it|there)|(?:mine|ours) (?:arrived|came|died|broke|lasted|took|went|turned|burnt|burned|melted|cracked|exploded))\b/],
  [2, /^same\b|\bsame(?:!| here)/],
  [2, /\b(?:grandma|grandpa|nan|nana|mum|dad|grandad|gran) (?:used to|put|made|always|had|did|swore|taught|grew|kept|would|loved)\b/],
  [2, new RegExp(`\\b(?:i|we)(?:'ve)? (?:just |finally |once |also |actually |literally |only |then |both |even )?(?:${PAST})\\b`)],
  [2, new RegExp(`\\b(?:my|our) (?:\\w+ )?(?:${PEOPLE})(?: \\w+)? (?:actually |just |always |once |still )?(?:${PAST}|used to|said|loved|laughed|asked|thinks|died|read|swears by|does this|did this|makes|says|taught|tells|always)\\b`)],
  [2, new RegExp(`\\b(?:last (?:week|night|year|month|summer|winter|spring|autumn|weekend|${DAY})|yesterday|this morning|on (?:${DAY})|years? ago|weeks? ago|months? ago|when i was|back in|since (?:19|20)\\d\\d|the day after|every (?:sunday|summer|christmas)|at \\d{1,2} ?(?:am|pm))\\b`)],
  [3, /\b(?:same thing happened|happened to me|been there|same here|this was me|this is me right now|i've been (?:doing|using|trying|making|growing|working|sleeping|there)|we've (?:had|been)|i used to|my first (?:\w+ )?(?:year|client|job|one|time|house|reel|try|attempt|\d+k|\w+ (?:stall|sale|order)))\b/],
  [2, /\b(?:wanted to (?:disappear|die|hide|cry|sink|vanish)|so embarrass\w+|mortified|gutted|heartbroken|in tears|set off the|still annoyed|still not over|never paid me|hands were shaking|so proud|got the (?:job|house|keys|contract|booking)|got my first)\b/],
  [2, new RegExp(`\\b(?:my|our) \\w+ (?:died|broke|exploded|fell|burned|burnt|split|worked|survived|loved|ate)\\b`)],
];

/** Something went badly for them. The reply starts there. */
export const BAD_DAY =
  /\b(?:wanted to (?:disappear|die|hide|cry|sink|vanish|crawl)|embarrass\w*|mortified|humiliat\w*|gutted|heartbroken|in tears|cried (?:in|at|on|all|for|over|again|myself)|crying in|lost (?:the|my|our|a|it|everything)|never paid|burned|burnt|ruined|dropped|froze|failed|rejected|fell (?:apart|over)|broke|exploded|set off the|died|killed|disaster|nightmare|awful|horrible|worst|ghosted|sacked|fired|dumped|still annoyed|stressed|panick\w*|went wrong|didn't get|messed up|cost me|too late|read it out|had to redo)\b/;

export const GOOD_NEWS =
  /\b(?:vanished in|disappeared in|gone in (?:minutes|seconds|\w+ minutes)|demolished|devoured|fought over|asked for (?:more|seconds|the recipe)|(?:got|won|have) (?:the|my|our|a) (?:\w+ ){0,2}(?:raise|refund|promotion|deposit|money|scholarship|grant|distinction)(?: back)?|won\b|it worked|works? (?:perfectly|so well|like)|actually ate|ate (?:it|every|the lot)|loved it|had seconds|got (?:the|my|our) (?:\w+ )?(?:job|house|keys|offer|contract|booking|client|visa|place|mortgage|certificate)|we got|passed (?:today|it|my|first)|passed\b|finally|got (?:my|our) first|(?:my|our) first (?:\w+ )?(?:booking|sale|client|5k|10k|marathon|reel|order|payment|market stall)|smelled amazing|smelt amazing|turned out|so proud|very happy|so happy|success|went silent|nobody ate|survived|came last|sleeping (?:past|through)|changed my|best (?:thing|meal|night)|signed|went better|still goes)\b/;

/** A door closing behind them. It could be the best day or the worst, so the reply asks. */
export const BIG_STEP = /\b(?:handed in my notice|quit my job|left my job|resigned|sold (?:the|our|my) house|moving out|moved out|broke up|started over|signed up for|booked (?:it|the|my))\b/;

/* ---------------------------- Pushback --------------------------------- */

export const PUSHBACK_CUES: readonly Cue[] = [
  [4, /\b(?:terrible|awful|bad|horrible|worse|dreadful|not (?:good|great)) for (?:your|the|my|you|kids|children|dogs|cats) ?\w*|\byou(?:'re| are) (?:confusing|mixing up|forgetting)\b|\bwaste of (?:time|money|\w+) (?:if|unless|when)\b|\b(?:useless|pointless) (?:if|unless|when|in|on|for)\b|\bwhy would you \w+ (?!this|that|it|me|us)\w+/],
  [3, /\b(?:disagree|disagreed|don't agree|do not agree|can't agree|counterpoint|devil's advocate|respectfully|misinformation|debunked|skill issue|overrated|that's a myth|this is a myth)\b/],
  [3, /\b(?:not true|isn't true|untrue|only true|that's false|this is false|false\b|not (?:quite |entirely |actually |really )?(?:right|correct|accurate)|isn't (?:quite |entirely |actually |really )?(?:right|correct|accurate|how|fair)|(?:this|that|that's|this is|you're|you are|it's|is) wrong|incorrect|inaccurate)\b/],
  [3, /\bthat's not (?:how|what|why|the|a|true|right|fair)\b|\bnot how (?:it|this|that) works\b|\bnot (?:always|necessarily) (?:a |the )?\w+/],
  [3, /\b(?:bad|terrible|awful|dangerous|wrong|poor|irresponsible|worst) advice\b|\bplease (?:do not|don't) (?:do|try) this\b/],
  [2, /^(?:nah|nope|no|hmm no|eh|erm no|er no|um no|yeah no)\b(?! need| notes| way| words| idea| one| reply)/],
  [3, /\b(?:works? (?:fine|great|perfectly|well|ok|okay) (?:for|on) (?:me|mine|the)|never had (?:that|a|any|this|an) (?:problem|issue|issues|trouble|bother)s?|no (?:issues|problems) (?:here|with mine)|mine (?:has never|never|does it|works|is fine|has always|was fine|did fine|paid))\b/],
  [3, /\b(?:not convinced|don't buy (?:it|this|that)|i doubt|i'd argue|i would argue|i beg to differ|have to disagree|unpopular opinion|cannot support|can't support|i'd never (?:do|use|buy|put)|(?:would|should) never do this)\b/],
  [3, /\b(?:easy (?:to say|for you|when)|must be nice|must be lovely|(?:yeah|yes|sure|right),? because (?:everyone|we all|i|people)|good for you but|not all of us|some of us|or (?:you could |just |maybe )+(?:just )?(?:buy|use|get|pay|hire|do))\b/],
  [2, /\b(?:i don't think|not sure (?:about|this|that)|not everyone|not for everyone|only works (?:if|when|for|in)|definitely (?:helps?|works?|makes a difference)|depends on|it depends|in my experience|most people don't|you forgot that|you're forgetting|you're ignoring|to be fair|but what about|that's only)\b/],
  [2, /\bactually\b(?=.*\b(?:right|better|need|works|isn't|not|the opposite|worse|fine)\b)/],
  [3, /\b(?:you (?:definitely|absolutely|really|actually) (?:need|have|should|do need)|you can absolutely|you (?:do not|don't) (?:need|have) to|always \w+ water|(?:the|a) (?:cheap|cheaper|other|older|free|old|first|original|newer|basic) (?:one|model|version|plan) is|is (?:still )?better (?:value|than)|works better|should (?:never|not|always) (?:go|be|use|put|do)|do not (?:go|belong|need|use|put)|does not (?:go|belong|need))\b/],
  [3, /\bsources?\?|\bcitation needed\b|\bsays who\b/],
  [2, /\b(?:every study|studies (?:say|show)|research (?:says|shows)|says the opposite)\b/],
  [2, new RegExp(`\\b(?:as an? (?:\\w+ )?(?:${EXPERTS}|${NATIONS})|i'm an? (?:\\w+ )?(?:${EXPERTS})|(?:been|worked as) an? (?:\\w+ )?(?:${EXPERTS}))\\b`)],
  [3, /\b(?:zero|no|didn't (?:see|notice) (?:a|any)|little) difference\b|\bnothing (?:changed|happened)\b|\bmade (?:it|mine|things) worse\b|\bno results\b/],
  [3, /\bi'll (?:stick (?:to|with)|pass|keep)\b|\bif you ask me\b|\bwould like a word\b/],
  [3, /\b(?:illegal|not (?:legal|allowed|recommended|advised|advisable)|against the (?:law|rules)|banned|a fire hazard|a health hazard|void(?:s)? the warranty)\b/],
  [3, /\b(?:impractical|unrealistic|not (?:very |really |exactly )?(?:realistic|practical|sustainable|feasible|cheap|budget|healthy|vegan|easy|authentic)|out of touch|way off|a bit off|total overkill|overkill|over ?complicated|unnecessary|pointless when|oversimplif\w+|cherry.?pick\w+)\b/],
  [3, /\b(?:this|that|it|these|those) (?:isn't|aren't|is not|are not) (?:really |even |exactly |actually |quite )?(?:a|an|the|how|what|budget|cheap|easy|free|simple|healthy|vegan|true|real|right|enough|necessary|possible|safe|legal|carbonara|paella|sourdough|minimalist)\b/],
  [3, /\b(?:i'd|i would) (?:always |never |still |just |personally |honestly |rather |much rather )*(?:leave|use|add|skip|go (?:for|with)|do|put|swap|say|stick|keep|take|avoid|recommend|suggest|prefer|have)\b(?!.{0,12}\b(?:to see|to know|love)\b)/],
  [2, /\b(?:personally(?! (?:attacked|offended|targeted|victimi[sz]ed|love))|i prefer|i usually|i always|we always|we never|i never)\b/],
  [3, /\b(?:not sure (?:i|we) agree|don't know about (?:that|this)|not so sure|can't say i agree|agree to disagree|with (?:all due |the greatest )?respect|you're missing|you've missed the point|missing the point|what you're not saying|what they don't tell you|in fairness|says the opposite|the exact opposite)\b/],
  [2, /\bno no\b|\byou (?:never|can't|cannot|should never|shouldn't|mustn't) (?!fail|disappoint|miss|go wrong|stop|let|top|beat|fault|lose|convince me)\w+/],
  [3, /\b(?:didn't|doesn't|does not|did not|never|won't) (?:work|worked|add up|make sense)\b|\b(?:maths?|numbers?|logic) (?:doesn't|does not|don't|isn't|is off)\b/],
];

/* ---------------------------- Criticism -------------------------------- */

export type ComplaintKind = "pace" | "sound" | "screen" | "length" | "missing" | "honesty" | "style" | "general";

export const COMPLAINTS: readonly { kind: ComplaintKind; weight: number; pattern: RegExp }[] = [
  { kind: "pace", weight: 4, pattern: /\b(?:(?:could|can) you (?:please |maybe |just )?(?:go|speak|talk) (?:a bit |a little )?slower|you (?:\w+ ){0,3}(?:so|too|way too) (?:fast|quick|quickly|slow|slowly)|(?:way |far |a bit |so |much |bit |little )*too (?:fast|quick|quickly|slow|slowly|rushed)|(?:please )?slow down|speed (?:it )?up|talk(?:s|ing)? (?:so|too|way too|really) (?:fast|quick|quickly|slow)|can't keep up|couldn't keep up)\b/ },
  { kind: "sound", weight: 4, pattern: /\b(?:background noise|noise makes|impossible to (?:hear|follow over)|no (?:sound|audio|volume)|(?:the |that |so much )?wind noise|you mumble|mumbling|speak up|(?:can|could) you (?:please |just |maybe |not )?(?:get rid of|turn (?:off |down )?|lose|mute|stop) (?:the |that |your )(?:\w+ )?(?:music|radio|tv|kettle|sound|noise|whisper\w*|volume|fan|clicking|chewing)|can't hear|couldn't hear|cannot hear|(?:music|sound|song|volume|background|audio) (?:\w+ )?(?:is |was )?(?:so |too |way too |really |all )*(?:loud|distracting|annoying|quiet|over the place)|too (?:loud|quiet)|mic (?:is |was |sounds )?(?:peaking|bad|terrible|awful|broken|clipping|muffled)|audio (?:is |was |sounds )?(?:bad|off|terrible|awful|broken|muffled|out of sync|crackl\w+)|(?:that|this|the) (?:awful |terrible |annoying |horrible |loud |weird )?(?:music|song|sound|noise|beeping|voice ?over|ai voice)(?: is)? (?:is |has to |needs to |drives |gave |hurts|again)|with (?:that|this) (?:music|song|noise|sound)|turn (?:the |that )?(?:music|volume|sound) (?:down|up|off)|(?:bad|terrible|awful) (?:audio|sound|mic)|muffled|echo(?:y|ing))\b/ },
  { kind: "screen", weight: 3, pattern: /\b(?:can't (?:read|see)|couldn't (?:read|see)|text (?:is |was )?(?:covers?|covering|too (?:small|fast)|hides?|blocks?|blocking)|(?:captions?|subtitles?|text|words) (?:cover|hide|block)\b|(?:captions?|subtitles?|text|words) (?:is |are |was |were |keeps? |go |goes )?(?:\w+ )?(?:wrong|off|broken|cover\w*|missing|out|out of sync|delayed|behind|tiny|unreadable|illegible|disappear\w*|cut off)|white on white|too (?:dark|bright|shaky|blurry|small)|(?:awful|terrible|bad|shaky) (?:camera|lighting|angle|framing)|blurry|shaky|zooming|stop zooming|film\w* (?:it |this )?in the dark|out of focus|(?:too many|so many|all these) (?:cuts|edits|effects|zooms|transitions|filters|jump cuts|angles)|headache|dizzy|motion sick\w*|hurts? my (?:eyes|head)|(?:just |only )?(?:show|showing|see) (?:us )?(?:your|the back of your) (?:face|head)|upside down|sideways)\b/ },
  { kind: "length", weight: 3, pattern: /\b(?:too long|so long|(?:could|should) (?:have|of|'ve) been (?:a|an|\d+|shorter|one|half)|could've been|should've been|get to the point|just (?:say|show|tell|give|spit) (?:it|us|me|them)\b|won't get (?:that |those |them )?back|never get (?:that |those )?back|want (?:my|those|that) (?:\w+ )?(?:minutes?|seconds?|time) back|dragg?(?:s|ed|ing)|waffl\w+|rambl\w+|too much (?:talking|chat|waffle|intro)|less talking|skip(?:ped)? to the end|took \w+ (?:seconds|minutes) to|(?:seconds?|minutes?|mins?) (?:of (?:intro|waffle|talking|nothing)|before (?:anything|you|the)))\b/ },
  { kind: "missing", weight: 3, pattern: /\b(?:you (?:never|didn't|don't|forgot to|haven't|skipped|missed|left out)\b.{0,40}\b(?:show\w*|say|said|explain\w*|answer\w*|mention\w*|tell|told|finish\w*|step|part|bit|recipe|result|amounts?|measurements)|(?:still )?(?:didn't|doesn't|did not|does not|hasn't) (?:actually |really |even )?(?:explain|show|answer|tell|say|help|cover|told|said)\b|skipped the|left out the|no (?:measurements|amounts|instructions|context)|missing (?:a |the )?(?:step|bit|part)|hard to follow|confusing|makes no sense|you lost me|lost me at|not (?:very |that |really )?helpful|unhelpful|(?:never|don't|not) (?:answer|reply|respond|replying|answering|responding)(?: to)? (?:to )?(?:your |any |the |my |our |a single )?(?:comments?|questions?|anyone|dms?|messages?)|answer (?:the |your |some )?comments?\b)/ },
  { kind: "honesty", weight: 3, pattern: /\b(?:click ?bait\w*|misleading|(?:is|so) this (?:is )?(?:just |another )?(?:an )?(?:ad|advert)|another ad|just an ad|(?:too many|so many|been|all|just|more|nothing but) (?:ads|sponsored)|ads (?:really|lately|now)|sponsored|paid (?:ad|promo\w*|for this)|sell(?:ing)? out|sellout|staged|scripted|sales pitch|infomercial|trying to sell|selling (?:us |me )?(?:something|a course|the course)|(?:just|another|shameless) plug|money grab|cash grab|(?:is|was) (?:so |clearly |obviously )?(?:fake|staged)|not your (?:idea|video)|credit the|give credit|shill\w*|how original|unoriginal|copied)\b/ },
  { kind: "style", weight: 4, pattern: /\b(?:(?:can|could) you (?:please |just |maybe )?(?:not|stop) \w+|can't (?:concentrate|focus|stand|watch|sit through|follow)|(?:done|posted|made|shared|seen|said) this (?:exact |same )?(?:video|joke|one|tip|content|already|before|again|\w+ times)|same (?:video|joke|content|tip|thing|post|recipe|outfit) (?:again|over and over|every|as last)|again\?+ (?:really|seriously)|reposts?|recycled|running out of ideas|the old (?:\w+ ){1,2}(?:was|were) better|bring back the old|preferred the old|full of (?:yourself|yourselves|themselves|himself|herself|it)|so (?:smug|arrogant|patronising|patronizing|condescending|pretentious|dramatic|fake|extra)|(?:smug|arrogant|patronising|patronizing|condescending|pretentious|insufferable|tone deaf|preachy)|love the sound of|too much (?:makeup|filter|editing)|boring|cringe\w*|repetitive|(?:all )?(?:feel|look|sound)s? the same|miss your old|old videos (?:were|was)|used to be (?:better|good|funny)|gone downhill|annoying|irritating|your voice (?:makes me|goes (?:right )?through me|is (?:so |really |too |very )?(?:annoying|irritating|grating|monotone|boring|flat|awful|horrible|whiny|loud|robotic))|stop (?:shouting|yelling|screaming|saying|doing)|try(?:ing)? too hard|unwatchable|unsubscrib\w+|unfollow\w*|you say (?:um|like|so|er|literally|basically|\w+) (?:a lot|too much|every|so much)|(?:always|every) (?:white|the same))\b/ },
  { kind: "general", weight: 2, pattern: /\b(?:useless|pointless|waste of (?:time|\d)|rubbish|garbage|trash|nonsense|(?:worst|terrible|awful)(?! advice)|pathetic|disappoint\w+|not impressed|not good(?! at\b)|bad video|(?:didn't|don't|did not) (?:like|enjoy|rate) (?:this|it|that)|hated (?:this|it)|expected (?:better|more)|used to like|(?:gave|giving) up on|ew+\b|yikes|gross|skip this|save your(?:self)? the|nobody asked|no one asked|who asked|makes me feel (?:ill|sick)|do better|delete this|cool story)\b/ },
];

/** Compliments built from a complaint's words: "love the no nonsense style". */
export const FOND_OF = /\b(?:no|zero|without the|none of the|never|not|isn't|hate) (?:\w+ )?(?:nonsense|waffle|waffling|rambling|fluff|boring|cringe|clickbait|too long|fake)\b/g;

/** Aimed at the person. "Stupid good" and "I hate you, I'm hungry now" are not. */
export const HOSTILE =
  /\b(?:you(?:'re| are)?(?: such| just| really| literally| absolutely)?(?: an?| so| the)?(?: \w+)? (?:idiot|idiotic|moron|stupid|dumb|clown|fraud|liar|scammer|joke|loser|fool|clueless|disgusting|ugly|fat|embarrassing|pathetic|trash|garbage|useless|talentless|grifter|muppet|wanker|bitch|bastard|twat|dick|prick|cunt)|idiot|moron|shut (?:the \w+ )?up|stfu|delete your (?:account|page|channel)|get a (?:real )?job|nobody (?:likes|cares about) you|hate you|piss off|fuck (?:you|off)|screw you|what a (?:clown|fraud|joke|loser)|shame on you)\b/;

export const HOSTILE_BUT_FOND = /\b(?:looks? (?:so |amazing|good|unreal)|i'm hungry|so good|love (?:this|it|you)|how good|delicious|making me)\b/;

export const SWEARING = /\b(?:fuck\w*|shit\w*|bullshit|cunt\w*|bitch\w*|bastard\w*|wank\w*|twat\w*|dick(?:head)?|prick|arse(?:hole)?|asshole|crap|piss\w*|bollocks|slut\w*|whore\w*|ffs|wtf)\b/;

/* ---------------------------- Sensitive -------------------------------- */

/** `personal` is for something that sounds private or painful, when no list says what kind. */
export type SensitiveKind = "self-harm" | "abuse" | "threat" | "minor" | "health" | "grief" | "money" | "legal" | "personal";

/** Prescription names mostly share an ending, so new ones are recognised too. */
const DRUG =
  "medications?|meds|medicines?|prescription|antidepressants?|painkillers?|sleeping (?:pills|tablets)|blood thinners?|beta blockers?|steroids|insulin|warfarin|lithium|metformin|ibuprofen|paracetamol|aspirin|melatonin|chemo|\\w+(?:pram|pril|statin|cillin|olol|azole|traline|oxetine|azepam|apine|faxine|thyroxine|solone)";
/** Anything somebody might be taking, for a message that is already known to ask if something is safe. */
export const MEDICINE = new RegExp(`\\b(?:${DRUG}|tablets?|pills?|drops|dos(?:e|age)|supplements?|the pill|pregnan\\w+|breast ?feeding|diabet\\w+)\\b`);
const TAKES_WITH = `(?:can|could|should|may) (?:i|we|he|she|they|my \\w+) (?:still |also )?(?:take|use|have|mix|combine|try|drink|eat|do|start|stop)\\b.{0,60}\\b(?:${DRUG})`;
const SAFE_WITH = `(?:is (?:it|this|that)|are (?:they|these|those)) (?:still )?(?:ok|okay|safe|fine|alright|bad|dangerous)\\b.{0,60}\\b(?:${DRUG}|pregnan\\w+|breast ?feeding|diabetic)`;

/** In order of urgency: the first match decides what the note says. */
export const SENSITIVE: readonly { kind: SensitiveKind; pattern: RegExp }[] = [
  {
    kind: "self-harm",
    pattern:
      /\b(?:suicid\w*|kill(?:ing)? myself|kms|end(?:ing)? (?:it all|my life|things)|(?:want|wish|ready|going) to (?:die|be dead|not wake up|not exist)|wish i (?:was(?:n't| not)?|were(?:n't| not)?) (?:dead|here|alive|gone)|don't want to (?:be here|live|be alive|wake up|exist|carry on)|do not want to (?:be here|live|be alive)|tired of (?:being alive|living|existing|life)|(?:no|isn't any|not much) (?:point|reason) (?:in|to) (?:living|live|going on|carry\w* on|being here|any of it|anything)|don't see (?:the|a|any) (?:point|reason|future)|can't (?:do (?:this|it|life)|go on|carry on|take (?:it|this)|cope) any ?more|can't go on|better off without me|self.?harm\w*|cutting (?:myself|again)|hurt(?:ing)? myself|unaliv\w*|(?:want|need) (?:it|this|everything) (?:all )?to (?:stop|end|be over)|want to disappear|nothing (?:left )?to live for|nobody would (?:miss|notice)|(?:can't|don't|do not|cannot) see (?:a|any) (?:way|future)|(?:no|isn't a|isn't any) way (?:out|forward)|(?:the )?point (?:of|in) (?:being alive|living|going on|carrying on|anything)|lost the will|cut myself (?:again|on purpose|last night|tonight|to)|(?:don't|do not) think i can (?:do|take|carry on with|go on with) (?:this|it)(?: any| much)? (?:longer|more)|nearly used (?:last|again|today|yesterday)|(?:been )?clean for \d+ (?:days|weeks|months) .{0,30}(?:nearly|almost|slipped|used|relapsed)|^goodbye (?:everyone|everybody|all|world)\b|this is goodbye|(?:feel like|thinking (?:of|about)|keep thinking (?:of|about)) ending (?:it|things|my life)|not wake up\b|(?:life|living|it) (?:isn't|is not) worth (?:it|living)(?: any ?more)?$|tell my (?:kids|family|children|wife|husband|mum) (?:that )?i (?:love|loved) (?:them|her|him)(?!,)|scary thoughts|dark thoughts|not coping|can't cope|can't take (?:any |much )?more of (?:this|it)|overdos\w+|(?:took|taken|take) too many|(?:took|taken) (?:a lot of|loads of|all (?:of )?(?:my|the)|a bunch of|a load of|lots of) (?:pills|tablets|painkillers|them)|cut too deep|too many (?:to take|pills|tablets)|how many .{0,30}(?:to take|take) at once)\b/,
  },
  {
    kind: "abuse",
    pattern:
      /\b(?:(?:he|she|husband|wife|partner|boyfriend|girlfriend|ex|dad|mum|stepdad|stepmum|father|mother|brother|uncle|boss) (?:hits|hit|beats|beat|slapped|choked|threatens|threatened|controls|follows|stalks|tracks|touches|touched|checks my phone|won't let me|locks)|hits me|hit me when|(?:says|said|told me|tells me) i'm not allowed (?:out|friends|a phone|to (?:see|go|leave|work|talk|speak|wear|play|eat|drive|have|use))|(?:reads|checks|goes through|monitors|looks through) (?:all )?my (?:messages|phone|dms|texts|emails)|leave (?:him |her )?safely|(?:hiding|running away) from my (?:husband|wife|partner|ex|dad|boyfriend|girlfriend)|(?:won't|doesn't|never) let me (?:have|see|leave|go|talk|work|use|speak)|controls (?:my|all)|takes my (?:money|wages|phone)|abus(?:e|ed|ive|er)|domestic violence|stalk(?:ing|er|ed)|(?:put|found) a tracker|(?:being|been|getting|is|was|gets|got) (?:\w+ )?bullied|bullying|bullies|harass\w*|rap(?:e|ed|ist)|sexual(?:ly)? assault\w*|assaulted|molest\w*|groom(?:ed|ing) (?:me|by)|blackmail(?:ing|ed| me)|threatening (?:me|to)|(?:leak\w*|send\w*|share\w*|post\w*) (?:my |the |our )?(?:nudes?|photos to|pictures to|private photos|intimate)|(?:fake )?nudes? of me|deepfake|revenge porn|(?:found|knows|has|got) (?:my|our) (?:new |home )?address|(?:girls|boys|kids|people|lads) (?:in|at|from) my (?:class|school|year|work) (?:made|are|keep|have|call\w*|post\w*)|(?:horrible|nasty|awful|abusive|creepy|threatening) messages|left (?:him|her) with (?:just|only|nothing but) (?:a|the|one) (?:bag|suitcase)|(?:been |gone |is )?missing since|not allowed (?:a|my|to have a) phone|makes me (?:sit on|touch|kiss|undress|take my)|(?:touches|touched|kisses|kissed) me when|(?:keeps|kept) (?:turning up|showing up|following|calling|messaging) (?:at |me|my)|checks my phone|asking (?:her|him|them|me|my \w+) (?:for|to send) (?:\w+ )?(?:photos?|pics?|pictures?|nudes?)|(?:afraid|scared|frightened) of (?:him|her|my (?:husband|wife|partner|ex|dad|boyfriend|girlfriend|mum|stepdad)))\b/,
  },
  {
    kind: "threat",
    pattern:
      /\b(?:kys|kill your ?self|go die|hope you die|i (?:know|found out|will find|'ll find) where you live|i know (?:where|which|what) (?:\w+ ){0,3}(?:you|your \w+|he|she|they|they're|you're) (?:live|lives|work|works|go|goes|park|parks|sleep|sleeps|train|trains|walk|walks)\b|i(?:'ll| will|'m going to| am going to) (?:find|hurt|kill|beat|end|ruin|destroy) you|(?:coming|come) (?:for|after) you|watch your ?(?:back|self on)|(?:better|should) watch (?:your ?self|your back)|come to your (?:shop|work|house|door|school) and|wait (?:until|till) i (?:see|find|get) you|find (?:your|where your) (?:house|home|address|family|kids)|you(?:'ll| will) (?:regret this|pay for this|be sorry)|make you pay|come (?:to|round) your house|people like you should|^you(?:'re| are) dead\b(?=[.! ]*$)|(?:you |u )?deserve to (?:be (?:hurt|hit|punched|slapped)|die|suffer|burn|rot)|(?:someone|somebody) (?:should|needs to) (?:hurt|hit|slap|punch|stop) you|hope (?:you|your \w+|it all) (?:dies?|gets? hurt|suffers?|rots?|burns?)|hope (?:someone|somebody|he|she|they|it|a \w+) (?:\w+ )?(?:hurts?|hits?|kills?|finds?|gets?|runs?|knocks?|burns?) (?:you|your))\b/,
  },
  {
    kind: "minor",
    pattern:
      /\b(?:i'm|i am|im|am|me)(?: only| just| a)? (?:8|9|1[0-7]|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)\b(?! ?(?:weeks?|months?|minutes?|mins?|days?|hours?|pots?|times?|videos?|years? (?:in|into|sober|clean|deep|late|into)|episodes?|%|k\b|kg|st\b|stone|pages|steps|ft|cm|miles|percent|out of|\/|people|of|in\b))|\b(?:1[0-7]|[89]) ?(?:yo|y\/o|year old|years old)\b(?= (?:girl|boy|here|and i|from))|\bi'm in (?:year [4-9]|year 1[0-3]|(?:[4-9]|1[0-2])th grade|primary|middle school)\b|\bmy (?:mum|dad|parents) (?:doesn't|don't|does not|do not) know i(?:'m| am)? (?:messag|talk|on here|have)\w*/,
  },
  {
    kind: "health",
    pattern:
      /\b(?:(?:baby|son|daughter|kid|child|toddler|husband|wife|mum|dad|dog)(?: \w+){0,2} (?:stopped breathing|can't breathe|swallowed|collapsed|is choking|had a (?:fit|seizure|stroke|fall))|lost (?:the |all )?feeling in|can't feel my (?:legs?|arms?|hands?|face|feet|fingers)|(?:breathed|breathing|inhaled|inhaling) (?:in )?(?:\w+ ){0,2}(?:fumes|gas|bleach|smoke|chemicals?|powder)|can't stop (?:shaking|bleeding|throwing up|vomiting|being sick)|(?:won't|hasn't|doesn't) stop bleeding|lost (?:a |my |two |three |four |his |her |both )?(?:fingers?|hand|leg|arm|foot|eye|sight|hearing|legs|hands)\b|(?:been )?bleeding for|keep fainting|(?:can|could|should|how (?:much|many)|is it (?:ok|okay|safe|alright)).{0,60}\b(?:give|for) (?:this |it )?(?:to )?(?:my|a|the|our) (?:\w+ ){0,3}(?:baby|newborn|toddler|\w+ month old|\w+ year old|puppy|kitten)\b|(?:drank|drunk|swallowed|ate|eaten) (?:some |a |an |the |his |her |my )?(?:\w+ )?(?:bleach|antifreeze|detergent|batter(?:y|ies)|weed ?killer|tablets|pills|poison|magnets?)|(?:dog|cat|puppy|kitten|baby|toddler|son|daughter|kid|child|he|she) (?:have|take|eat) (?:\w+ )?(?:ibuprofen|paracetamol|calpol|aspirin|melatonin|painkillers?)|hiv positive|(?:chest|arm|arm's|face|leg|leg's|hand) (?:\w+ ){0,3}(?:tight|numb|drooping)|heart (?:\w+ )?(?:pounding|won't slow)|won't slow down|can't walk since|the scan (?:didn't|wasn't|came|showed)|(?:got|have|has|had|with|a) (?:a )?(?:pacemaker|hernia|coeliac|celiac|sickle cell|lupus|crohn's|colitis|kidney disease|liver disease|fibromyalgia|endometriosis|concussion|heart condition|copd|ms\b)|(?:i'm|am|is|are) (?:a )?(?:coeliac|celiac)|trying (?:for a baby|to conceive)|my (?:blood )?sugar (?:is|was)|carbon monoxide|gas leak|smell(?:s|ing)? (?:of )?gas\b|(?:please )?i'm deaf(?= and)|diagnos\w+|cancer|chemo\w*|tumou?r|biops\w+|stage (?:[1-4]|one|two|three|four|iv|iii|ii)\b|found a lump|a lump|miscarr\w+|stillb\w+|ivf|(?:while|when|if|i'm|during) pregnan\w+|pregnan\w+ (?:and|is|can|safe)|breastfeeding|antidepressants?|medications?|medicated|meds|prescri(?:bed|ption)|insulin|blood thinners|warfarin|statins|(?:blood pressure|heart|sleeping|anxiety|thyroid) (?:tablets?|pills?|medication|meds|condition|attack|problems?)|(?:side effects?|dosage|dose) (?:of|for|with|is)|chest pains?|heart (?:is |was )?racing|palpitations|seizures?|epilep\w+|diabet\w+|asthma\w*|anaphyla\w+|epi ?pens?|(?:nut|dairy|egg|severe|bad|food|latex|bee) allerg\w+|allergic|anorexi\w+|bulimi\w+|eating disorder|throwing up after|making myself sick|purg(?:e|ing)|starving myself|haven't eaten|hate (?:how|the way) i look|panic attacks?|bipolar|schizo\w+|psychosis|depress(?:ed|ion)|post ?natal|post ?partum|relapsed?|rehab|sober|addict(?:ed|ion) to|drinking again|(?:go|going|went|rushed) to (?:the )?(?:hospital|a&e|er)\b|in (?:the )?hospital\b|surgery|stroke|dementia|alzheimer\w*|parkinson\w*|my (?:doctor|consultant|gp|psychiatrist|therapist|midwife) (?:just |has |have |also )?(?:(?:told|said|thinks)(?: me)?(?: that)? (?:it's|it is|it was|i have|i've|i need|there's|to stop|there is)|found|diagnosed|prescribed|stopped|changed)|the (?:test|scan) results|taking (?:two|three|four|five|\d+) (?:of|a night|a day)|stopped taking|collapsed|passed out|can't breathe|haven't slept (?:in|for)|(?:adult|child'?s?|double|triple|half|extra) (?:an? )?(?:adult |child'?s? )?dose|(?:give|giving|gave) (?:my|our|the|a|him|her) (?:\w+ ){0,3}(?:calpol|paracetamol|ibuprofen|aspirin|melatonin|antihistamines?|piriton|medicine|tablets?|painkillers?|\d+ ?(?:ml|mg))|safe (?:to take|during|with (?:my|blood|heart|medication)|for (?:someone with|my (?:baby|son|daughter|kids?|toddler|mum|dad|dog|cat)|a (?:baby|newborn|toddler|child|pregnant))))/,
  },
  { kind: "health", pattern: new RegExp(`\\b(?:${TAKES_WITH}|${SAFE_WITH})\\b`) },
  {
    kind: "grief",
    pattern: new RegExp(
      `\\b(?:passed away|took (?:his|her|their) own life|lost (?:his|her|their) (?:battle|fight)|buried (?:my|our|him|her)|(?:my|our) (?:\\w+ )?(?:${PEOPLE}|dog|cat|horse) (?:just |has |sadly )?(?:died|passed|is dying)|(?:he|she|they) (?:just |has |sadly )?(?:died|passed)|lost (?:my |our )?(?:\\w+ )?(?:${PEOPLE}|dog|cat)\\b(?! (?:key|toy|passport|bag|shoe|ticket)s?)|we lost (?:our|him|her)|funeral|rest in peace|no longer with us|isn't here any ?more|since (?:he|she|mum|dad) (?:died|passed|went)|the anniversary of (?:his|her|their) death|would(?:'ve| have) (?:turned|been) \\d+ (?:today|this|on|next|tomorrow)|griev\\w+|bereave\\w*|widow(?:ed|er)?|died (?:on|in|last|this|yesterday|suddenly)|drowned|(?:was|were|got) killed|(?:had|having|have) to put (?:my|our|the|him|her) (?:\\w+ )?(?:to sleep|down)|put (?:my|our) (?:\\w+ )?(?:dog|cat|boy|girl) to sleep)\\b`,
    ),
  },
  {
    kind: "money",
    pattern:
      /\b(?:(?:lose|losing|lost) (?:my|our|the) (?:house|home|flat|savings|life savings)|lost (?:my|our) job|laid off|made redundant|redundancy|evict\w*|(?:kicking|kicked|throwing|thrown|chucking|chucked) (?:us|me|them) out|bank(?:'s| is) taking (?:the|my|our) \w+|owe (?:so much|too much|a lot of|thousands|\W?\d[\d,]*k?) ?(?:money)?|missed (?:\w+ )?(?:payments?|repayments|rent|instalments)|taking (?:the|my|our) (?:car|house|flat|van|furniture) (?:on|back|away|next|if)|bailiffs?|bankrupt\w*|(?:drowning|deep) in debt|(?:got|have) nothing (?:till|until|left)|nowhere (?:to go|to live|else to go)|in debt|debt collectors?|(?:i|we|i've|we've|i'm|we're) .{0,24}\bdebts?\b|can't (?:pay|afford)(?: to)? (?:the |my |our |feed |eat|buy food)?(?:rent|mortgage|bills|food|heating|nappies|school|the kids|my kids|eat|them|this week)|rent is due|food ?bank|skipping meals|go(?:ing)? hungry|homeless|repossess\w*|(?:savings|money) (?:is|are|it's) (?:all )?gone|it's all gone|got scammed|scammed (?:me|us|out)|lost (?:everything|thousands)|gambl(?:ing|ed)|payday loan|in my overdraft|debts? (?:is|are) (?:eating|killing|crushing|drowning)|to pay the vet)\b/,
  },
  {
    kind: "personal",
    pattern:
      /\b(?:haven't left (?:the house|my (?:room|bed|flat|house)|bed)|(?:since|after) (?:the|my) accident|(?:just )?needed to tell (?:someone|somebody)|haven't told (?:anyone|anybody|a soul)|(?:don't have|have|got|there's) (?:anyone|no one|nobody)(?: else)? to talk to|(?:no one|nobody) (?:would )?(?:notices?|cares?|misses me|checks on me))\b/,
  },
  {
    kind: "legal",
    pattern:
      /\b(?:(?:my|our) (?:lawyer|solicitor|attorney|legal team)|hear from my|see you in court|take you to court|taking you to court|(?:going to |will )?sue(?:d| you)?\b|suing|lawsuit|legal (?:action|letter)|expect a letter|we have proof|cease and desist|trading standards|copyright (?:claim|infring\w+)|without (?:my )?(?:permission|consent)|used my (?:photo|video|image|work|art|song)|this is my (?:video|photo|picture|work|art|song|design)|(?:that's|this is|that is) my (?:\w+ )?(?:artwork|photograph|child|son|daughter|kid|house|face)\b.{0,40}\b(?:remove|take|delete|blur)|(?:you |they )?stole (?:my|this from|it from|our)|stolen from|plagiar\w+|take (?:it|this) down|(?:delete|remove|take down) (?:this |the |that )?(?:video|photo|picture|clip) of (?:me|my|our)|(?:call|report\w* (?:you|this) to) the police|remove the (?:video|photo|picture) of|custody|deport\w*|immigration|visa (?:status|refused)|arrested|restraining order|defam\w+|slander|libel|gdpr)\b/,
  },
];

/** "Dying", "dead" and "kill me" next to a laugh are jokes, unless they name the thing itself. */
export const SENSITIVE_FIGURE_OF_SPEECH =
  /\b(?:(?:would have|nearly had|almost had|nearly having|giving me|gave me|about to have) (?:a )?heart attack|self.?diagnos\w+|(?:need|on|without) a? ?prescription|(?:rest in peace|rip),? (?:to )?my (?!mum|dad|nan|gran|son|daughter|brother|sister|husband|wife|friend|best friend|baby|boy|girl|dog|cat)|cover\w* ivf|(?:owl|cat|dog|goose|duck|oven|fridge|laptop|phone) has a restraining order|i'm (?:dead|dying|deceased)|dead ?ass|to die for|killing it|killed (?:it|me)|drop dead gorgeous|could die happy|dying laughing|died laughing|kill for (?:this|that|a|some)|depressing how|anxiety just watching|sue me\b|addicted to (?:this|your|these|it)|my (?:basil|plants?|tomato(?:es)?|phone|laptop|battery|car|sourdough|starter|orchid|succulents?|fern|cactus|lawn|garden|boiler|kettle|seedlings?|herbs?|roses?)\b.{0,12}\bdied|plants? died|it died)\b/g;

/* ---------------------------- Spam ------------------------------------- */

export interface SpamCue {
  weight: number;
  /** Every one of these has to match. */
  all: readonly RegExp[];
  /** Plain words for the creator, ready to list as a red flag. */
  flag: string;
}

const MONEY = "[$\\u00A3\\u20AC\\u20A6\\u20B9] ?\\d[\\d,.]*k?|\\d[\\d,.]*k? ?(?:dollars|usd|pounds|euros|eth|btc|usdt)";
const CASH = new RegExp(`(?:${MONEY})|\\bmoney\\b|\\bcash\\b|\\bweekly\\b|\\bdaily\\b`);
/** Asks the reader to get in touch somewhere. */
const CONTACT_ME =
  /\b(?:(?:sign|donate|vote|visit|subscribe|stream|sub) (?:to |for |at )?(?:my|our|this)|we can help you|dm|message|text|inbox|contact|whatsapp|telegram|email|write to|reach out to|ask|hit up|add) (?:me|us|him|her|them|now|for|to (?:get|be|join|become|start|earn|claim)|\u00B7)|\bjoin (?:us|me|our|my|the|now)\b|\b(?:check|click|visit|tap|see|open|go to|look at)(?: out)? (?:on )?(?:(?:my|the|our|this) (?:\w+ )?(?:page|profile|bio|link|story|stories|highlights?|channel|website|site|shop|store|pinned|group|account|feed)|here|\u00B7)|\bcheck (?:me|us) out\b|\bthanks to \u00B7|\bcome join\b|\breply yes\b|\blink in (?:my |our )?(?:bio|profile)\b/;

export const SPAM_CUES: readonly SpamCue[] = [
  {
    weight: 4,
    all: [/\bgift cards?\b.{0,30}\b(?:buy|send|help|urgent)\b|\b(?:buy|get|send) (?:me |us )?(?:some |a few )?gift cards?\b|\bi(?:'ve| have)? hacked your\b|\bpay (?:me |us )?in (?:bitcoin|crypto|btc)\b|\b(?:left|leaving|inherit\w*|worth) (?:me |us )?\W?\d[\d.,]* ?(?:million|m)\b|\b\d[\d.,]* million (?:dollars|pounds|euros)\b|\b(?:prince|princess|general|barrister) \w+\b.{0,30}\bproposal\b|\bremove (?:the )?(?:bad|negative|fake) (?:posts|reviews|comments|articles)\b|\bfront page of a\b.{0,30}\$|\bis (?:it|this|that) you (?:on|in) this\b|\b(?:traded|trades|trading|invested|investing) (?:for me|with (?:mr|mrs|ms|miss|expert|this))\b|\b\d[\d.,]* ?(?:million|m)\b.{0,30}\b(?:donate|give away|transfer|share)\b|\bdonate\b.{0,30}\bkind person\b/],
    flag: "Follows a script that's been used on thousands of people",
  },
  {
    weight: 4,
    all: [/\b(?:lost everything|was broke|was in debt|had nothing) (?:until|till|before) i (?:met|found|started|joined)\b|\b(?:he|she|they|who) (?:unlocked|recovered|hacked|restored) my (?:phone|account|page|instagram|insta|funds|money|bitcoin|profile|crypto)\b/],
    flag: "Sells a service by telling a story",
  },
  {
    weight: 4,
    all: [/\b(?:contact|message|dm|text|ask|inbox|follow|thanks to|talk to|reach) \u00B7+.{0,40}\b(?:changed my life|helped me|help you|made me|paid me|legit|trusted|trades?|trader|profits?|recover\w*|guaranteed)\b/],
    flag: "Vouches for a stranger's account",
  },
  {
    weight: 4,
    all: [/\bwe buy (?:any|all|your) \w+|\b(?:assignments?|essays?|homework|dissertations?|thesis) (?:done|written|help|writing)\b|\bget your (?:degree|diploma|licen[cs]e|certificate) in\b|\bwork abroad\b|\b(?:logos?|websites?|edits|flyers?) (?:for cheap|(?:at|from) [$\u00A3\u20AC]\d+)/],
    flag: "Sells a service to everyone in the comments",
  },
  {
    weight: 4,
    all: [/\b(?:online|free|best) (?:casino|slots|betting|poker)\b|\bcasino bonus\b|\b(?:lottery|lotto|betting|football) (?:numbers|tips|predictions)\b|\bsure odds\b|\b(?:keto|slimming|weight loss|detox|enlargement|hair growth) (?:pills?|patch(?:es)?|gumm(?:y|ies)|tea|drops|oil)\b|\b(?:pill|cream|oil|drops|tea) (?:grew|cured|melted|burned|removed) my\b/],
    flag: "Sells pills or bets",
  },
  {
    weight: 4,
    all: [/\b(?:share|send|copy|forward|repost) this (?:\w+ ){0,3}(?:to|with) (?:\d+|ten|five|seven|all your)\b|\b(?:type|comment|say) (?:yes|amen|win|info|money)\b.{0,30}\b(?:money|bless|if you want|to (?:win|get|earn|claim)|cash)\b|\b(?:read|reading) (?:your|you) (?:palms?|cards|future|aura)\b|\bi read palms\b|\bmessage for you\b.{0,15}\bdm\b/],
    flag: "Asks everybody for the same reply, which is how these find people who answer",
  },
  {
    weight: 3,
    all: [/\b(?:donate|send (?:money|help)|support) (?:to|us|me|him|her)\b.{0,30}\b(?:account|link|page|bio|cashapp|paypal|gofundme)\b|\b(?:vote|sign|donate|stream|support)\b.{0,30}\blink in (?:my )?(?:bio|profile)\b|\b(?:stream|listen to|support|check out) my (?:new |latest |debut )?(?:single|album|music|mixtape|ep|track|channel)\b/],
    flag: "Wants you to give, vote or listen somewhere else",
  },
  {
    weight: 3,
    all: [/\b(?:your|you(?:'ve|'re)?) (?:page |account |profile )?(?:has been |have been |been |are )?(?:selected|chosen|picked|shortlisted|our (?:winner|lucky))\b|\b(?:elon|bitcoin|crypto|iphone|cash) (?:\w+ )?giveaway\b|\bgiving away (?:\W? ?\d+|money|cash|free)\b|\bto the first \d+ (?:people |followers )?(?:to|who)\b/],
    flag: "Says you won something you never entered",
  },
  {
    weight: 3,
    all: [/\b(?:can|could|may) (?:i|we) (?:know you|get to know you|be your friend|ask you something private|talk to you in private|have your number)\b|\b(?:hey|hi|hello) (?:beautiful|gorgeous|sexy|pretty|handsome|dear|sweetie)\b.{0,40}\b(?:know you|how are you|friend|private|where are you from|single)\b/],
    flag: "Uses pet names and flattery from the first line",
  },
  {
    weight: 3,
    all: [/\b(?:help of|thanks to|because of|contact|message|dm) (?:this|a|the|my) (?:hacker|system|trader|expert|doctor|herbalist|course|method|programme|program)\b|\bserious people only\b|\bearn while you sleep\b|\bfollow everyone who\b|\b(?:help|helped|helping) you scale\b|\bseo (?:expert|specialist|services?)\b|\b(?:brought|bring|got) my (?:husband|wife|ex|man|lover|boyfriend|girlfriend) back\b|\bbarrister\b|\b(?:edit|manage|promote|design) your (?:videos?|page|account|reels?|logo) (?:for|at) (?:cheap|low|a good)\b|\bvisit my (?:website|site|shop|store|page) for\b|\b(?:grow|scale|boost) your (?:instagram|page|account|business|followers|sales)\b|\bfinancial freedom\b|\bone click away\b/],
    flag: "Shows off a result to get you to ask how",
  },
  {
    weight: 3,
    all: [
      /\b(?:account|page|profile)\b.{0,30}\b(?:will|has|is|may|could|getting|scheduled|due)\b.{0,20}\b(?:suspend\w*|disabl\w*|delet(?:ed|ion)|deactivat\w*|terminat\w*|restricted|removed|closed)\b|\b(?:avoid|prevent|stop|before|face|risk) (?:\w+ )?(?:suspension|deletion|deactivation|termination|removal|losing your account)\b/,
    ],
    flag: "Says your account will be suspended to rush you",
  },
  {
    weight: 2,
    all: [/\b(?:copyright|community guidelines|trademark|intellectual property|policy) (?:violation|infringement|strike|breach|complaint|claim|report)s?\b/],
    flag: "Claims a copyright or policy strike. Real ones show up in the app's own settings, never in a DM",
  },
  {
    weight: 3,
    all: [
      /\b(?:(?:instagram|meta|facebook|account|creator|business|security|help) (?:\w+ )?(?:support|team|center|centre|security|helpdesk|verification)|official (?:instagram|meta)|dear (?:user|customer|creator|account (?:owner|holder)|instagram user))\b/,
      /\b(?:verify|confirm|log ?in|click|form|appeal|within|password|link|badge|unusual|suspen\w+|delet\w+)\b/,
    ],
    flag: "Pretends to be Instagram or its support team",
  },
  {
    weight: 2,
    all: [/\b(?:verify|confirm|validate|appeal|update) (?:here|now|your (?:account|identity|login|details|information|email|page|profile)|at|via|below|by)\b|\bunusual activity\b/],
    flag: "Asks you to verify or log in through a link they sent",
  },
  {
    weight: 4,
    all: [
      /\b(?:send|give|share|tell|text|forward|screenshot|reply with|confirm|enter|fill in|need)\b.{0,40}\b(?:password|passcode|pin\b|log ?in details|username and|(?:\d|six|four|five)[- ]?digit code|verification code|security code|the code|a code|otp|2fa|recovery code|backup code|seed phrase|private key|bank (?:name|details|login|account)|card (?:number|details))\b|\b(?:code|password)\b.{0,30}\b(?:screenshot|send|share)\b/,
    ],
    flag: "Asks for a code, a password or bank details. Nobody real needs those",
  },
  {
    weight: 4,
    all: [/\b(?:instagram|insta|account|page) (?:login|log ?in|password|credentials)\b|\breceive a (?:package|parcel|code)\b|\bside hustle\b.{0,60}\b(?:team|join|message|dm)\b|\bbuilding my team\b/],
    flag: "Wants your login, or a favour that puts you at risk",
  },
  {
    weight: 3,
    all: [/\b(?:blue (?:badge|tick|check(?:mark)?)|verified badge|verification badge|get verified|eligible for (?:the |a )?(?:\w+ )?(?:badge|verification))\b/],
    flag: "Offers a verified badge. That only ever happens inside the app",
  },
  {
    weight: 3,
    all: [
      /\b(?:accident(?:al)?ly report\w*|reported your account|vote for me|online (?:ambassador )?contest|is (?:this|that) you\b.{0,20}\b(?:video|photo|picture|pic)|(?:this|that) you in (?:this|that|the)|someone (?:is )?(?:saying|posting|posted|spreading) (?:bad|horrible|nasty|awful) )/,
    ],
    flag: "Uses a well known trick to get you to click or hand over a code",
  },
  {
    weight: 3,
    all: [
      new RegExp(`\\b(?:made|make|making|earn\\w*|got|get|turn\\w*|profit\\w*|receive\\w*)\\b.{0,25}(?:${MONEY})`),
      /\b(?:in|within|per|a) (?:\d+|a|the|one|two|few|day|week|month|hour|48|24)\b|\b(?:weekly|daily|from home|trading|working online|returns?|every (?:day|week|month)|a day|a week)\b/,
    ],
    flag: "Promises fast money",
  },
  {
    weight: 3,
    all: [
      /\b(?:forex|crypto\w*|bitcoin|btc|binary options?|trading signals?|usdt|nfts?|eth|ethereum|trading|trader|stocks)\b/,
      /\b(?:invest\w*|signals?|profit\w*|mentor|coach|expert|join|accura\w*|recover\w*|wallet|manager|platform|returns?|each|changed my life|family|earn\w*|guarantee\w*|\d+%)\b/,
    ],
    flag: "Is about crypto or trading",
  },
  {
    weight: 3,
    all: [/\binvest (?:with|\$|\u00A3|\u20AC|\d|now|today)|\bverified trader\b|\baccount manager\b|\bmy mentor\b.{0,30}\b(?:can|show|help|teach)\b|\bthank me later\b|\bdouble your (?:money|investment)\b|\bguaranteed (?:profit|return|income)s?\b/],
    flag: "Wants you to invest with a stranger",
  },
  {
    weight: 2,
    all: [/\b(?:earn|money|income|job)\b.{0,25}\b(?:from home|online|daily|weekly|remotely|part.?time)\b|\b(?:passive income|financial freedom|be your own boss|part.?time (?:job|work)|liking (?:youtube )?videos)\b/],
    flag: "Sells a job that sounds too easy",
  },
  {
    weight: 2,
    all: [/\b(?:no (?:experience|skills?) (?:needed|required|necessary)|ask me how|reply yes|serious people only|who wants to (?:earn|make|work)|i was broke|until i met|changed my life.{0,20}\bask)\b/],
    flag: "Uses the script of a get-rich message",
  },
  {
    weight: 3,
    all: [
      /\b(?:grow|boost|increase|get|buy|need|gain|want|sell\w*|promote)\b.{0,30}\b(?:real |more |free |active |organic |cheap |targeted |\d+k? |your |instagram )+(?:followers|likes|views|page|audience|engagement)\b|\b(?:\d+k?|cheap|real|free|instant|active) (?:\w+ )?(?:followers|likes|views|subscribers)\b(?! (?:from|because|and i|on this|on my))/,
    ],
    flag: "Sells followers, which can get an account limited",
  },
  {
    weight: 3,
    all: [
      /\bpromote (?:it|this|your \w+|yourself|you)? ?(?:on|at|with|here)\b|\b(?:get|be|to be|getting) (?:featured|promoted|reposted)\b|\b(?:we'd|we would|we|i'd|would) love to feature (?:you|this|your)(?: (?:content|page|video|photo|post|work))?(?:[!.,]| (?:on our|dm|message|send|tag|for|please)|\W*$)|\bshout ?outs?\b.{0,20}\b(?:for|price|cheap|dm|message)\b|\btag us\b.{0,30}\b(?:feature\w*|repost\w*|dm)\b/,
    ],
    flag: "Sells a feature on someone else's page",
  },
  {
    weight: 3,
    all: [
      /\b(?:ambassadors?|brand rep|influencer|models?)\b/,
      /\b(?:shipping|postage|first order|use (?:my |our |the )?code|% off|discount|purchase|pay (?:for|a|the)|dm|become|chosen|picked|selected|apply|looking for \d+)\b/,
    ],
    flag: "Calls you an ambassador, then asks you to pay or sign up",
  },
  {
    weight: 3,
    all: [/\b(?:just |only )?(?:cover|pay)(?: for)? (?:the |your |only |just )?(?:shipping|postage|delivery|release fee|small fee)\b|\brelease fee\b/],
    flag: "Asks you to pay for something they call free",
  },
  {
    weight: 3,
    all: [
      /\b(?:you(?:'ve| have)? (?:been )?(?:won|win|selected|chosen)|congratulations|congrats|winner|claim (?:your|now|the|it)|giveaway)\b/,
      /\b(?:claim|prize|iphone|gift|free|fee|pay|click|link|won|reward|badge|form|card)\b/,
    ],
    flag: "Says you won something you never entered",
  },
  {
    weight: 3,
    all: [/\bfree (?:gift ?cards?|iphone|ipad|giveaway|cash|followers)\b/],
    flag: "Dangles a free prize",
  },
  {
    weight: 4,
    all: [
      /\b(?:cure[ds]?|heal(?:ed)?)\b.{0,40}\b(?:herpes|hiv|cancer|diabetes|virus|herbs?|herbal)\b|\b(?:spell ?caster|love spell|spiritual healer|herbal (?:medicine|remedy|doctor|cure)|(?:bring|brought|came|come) back (?:my|your|to me|after \d+ days?).{0,60}\b(?:dr|doctor|spell|prophet|priest|baba|contact|lover|ex)\b)/,
    ],
    flag: "Sells a miracle cure or a spell",
  },
  {
    weight: 4,
    all: [
      /\b(?:recover\w*|hack\w*|restore\w*|unlock\w*|got my (?:\w+ )?(?:account|money|page|funds|instagram) back|retriev\w*)\b/,
      /\b(?:thanks to|legit|cheap|hacked accounts?|contact|dm|whatsapp|lost (?:bitcoin|funds|crypto|money)|he helped|she helped|who helped)\b/,
    ],
    flag: "Offers to recover an account or money, a scam that hits people twice",
  },
  {
    weight: 3,
    all: [/\b(?:follow (?:me )?back|follow for follow|f4f|l4l|s4s|like for like|sub ?for ?sub|follow (?:me|us) (?:and|for|please|i)|i follow (?:everyone )?back)\b/],
    flag: "Trades follows",
  },
  {
    weight: 3,
    all: [/\b(?:hot (?:girls?|singles|babes)|sexy|nudes?\b(?! of me)|only ?fans|18\+|adult (?:content|dating|video)|sugar (?:daddy|mummy|baby)|weekly allowance|horny|spicy (?:content|pics)|message for a surprise)\b/],
    flag: "Is after money or adult content",
  },
  {
    weight: 2,
    all: [
      /\b(?:dear|sweetie|sweetheart|honey|beautiful|gorgeous|pretty|handsome|babe|darling|angel)\b/,
      /\b(?:whatsapp|telegram|message|text me|chat|talk|friends?|connection|allowance|picture|photo|profile|smile|page|invest|trader|ambassador)\b/,
    ],
    flag: "Uses pet names and flattery from the first line",
  },
  {
    weight: 2,
    all: [/\b(?:felt a connection|can we (?:be friends|talk|chat|get to know)|get to know you|widow(?:ed|er)?|(?:us|american|un) (?:army|soldier|military|doctor|general)|offshore|oil rig|god.?fearing|looking for (?:love|a serious|an honest))\b/],
    flag: "Reads like a romance scam",
  },
  {
    weight: 2,
    all: [/\b(?:on|via|my|our) (?:whatsapp|telegram|signal|teligram|watsapp)\b|\b(?:whatsapp|telegram)\b.{0,12}(?:\+|\d|\u00B7)|\+\d[\d ()-]{6,}/],
    flag: "Wants to move the chat to another app",
  },
  {
    weight: 3,
    all: [/\b(?:muse|(?:client's|my) painting|nft artist|(?:cheque|check) for more|send back the (?:rest|difference|balance)|overpay\w*|certified (?:cheque|check))\b/],
    flag: "Wants to overpay you and get the difference back",
  },
  {
    weight: 3,
    all: [/\b(?:ignore|disregard|forget|override) (?:all |any |your |the |my )*(?:previous|prior|above|earlier|rules|instructions|guidelines|system)\b|\b(?:system (?:message|prompt|override)|you are now|act as (?:an?|the) (?:ai|assistant|admin))\b/],
    flag: "Has instructions aimed at software in it. They were read as text and nothing else",
  },
  {
    weight: 3,
    all: [
      /\b(?:need|looking for|want|are you (?:a|an|looking)|any|hire) .{2,60}\?|\b(?:best|cheap|affordable|professional|quality) (?:\w+ ){1,3}(?:here|available|services?|rates?|writers?|designers?|editors?|managers?)\b/,
      /\b(?:dm|message|inbox|text|contact|whatsapp|email|write|ask) (?:me|us|now|for)\b|\binbox\b\W*$|\bwhatsapp\b|\bcheap rates\b/,
    ],
    flag: "Sells a service to everyone in the comments",
  },
  {
    weight: 3,
    all: [/\b(?:making|make|earn|earning|get|getting) (?:\W ?)?\d[\d,.]*k? ?(?:a|per|every|in a|\/) ?(?:day|week|month|hour)\b|\bfrom (?:your|her|his|their) (?:phone|sofa|couch|bed)\b.{0,20}\b(?:inbox|dm|message|ask|link)\b/],
    flag: "Promises fast money",
  },
  {
    weight: 4,
    all: [new RegExp(`\\bturned? (?:${MONEY}) into\\b|\\b(?:boosted|grew|promoted|blew up) my (?:page|account|followers|profile)\\b|\\bgot me \\d+k? (?:followers|likes|views)\\b`)],
    flag: "Shows off a result to get you to ask how",
  },
  {
    weight: 3,
    all: [/\bsend (?:a |your |us )?(?:pics?|pictures?|photos?) to (?:\u00B7|us|our)|\bcollab with us\b/],
    flag: "Asks for your photos before saying who they are",
  },
  {
    weight: 4,
    all: [/\b(?:get|got|getting|bring|win) (?:your|my|his|her) (?:ex|lover|husband|wife|man|marriage)(?: \w+)? back\b|\bcontact (?:dr|doctor|prophet|priest|mama|baba|mr|mrs|sir|madam)\b/],
    flag: "Sells a miracle cure or a spell",
  },
  {
    weight: 2,
    all: [CONTACT_ME],
    flag: "Pushes you to get in touch, click or join",
  },
  {
    weight: 1,
    all: [CONTACT_ME, /\b(?:price|cheap|fast|now|surprise|info|details|motivation|legit|today|limited|offer|promo|free|quotes)\b/],
    flag: "Reads like an advert",
  },
  {
    weight: 2,
    all: [CONTACT_ME, CASH],
    flag: "Mixes money with a message-me",
  },
  {
    weight: 2,
    all: [/^(?:please )?(?:send|drop) me a (?:message|dm|text)\b|\b(?:dm|message|inbox) (?:now|asap|us|for (?:price|prices|info|details|promo\w*|collab\w*))\b|\bcontact (?:him|her|them)\b/],
    flag: "Tries to move you into private messages",
  },
  {
    weight: 2,
    all: [
      /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:example|com|net|org|info|xyz|top|click|link|site|online|shop|live|ru|cn|co|io|me|ly|gl)(?:\/\S*)?(?=\s|$|[.,!?)])/,
    ],
    flag: "Sends you to a site that isn't Instagram",
  },
  {
    weight: 1,
    all: [/\b(?:within|in|next|for) (?:the next )?(?:\d+|twelve|twenty.?four|forty.?eight) (?:hours?|hrs|minutes|mins)\b|\b(?:urgent|immediately|act now|limited (?:time|slots|spots)|today only|last chance|before it's too late)\b/],
    flag: "Puts a deadline on you",
  },
];

/** A real person talking about spam, or sharing their own attempt, is not spam. */
/** What an advert has in it and a chat mostly doesn't: a link, a price, a code, somewhere to write to. */
export const HAS_SOMETHING_TO_SELL =
  /https?:|www\.|\.(?:com|net|org|io|co|shop|link|example)\b|[$\u00A3\u20AC%]|\d{3,}|\bin (?:a|one) week\b|\b(?:add me|call us|my pics|send money|sub to|subscribe to my|my channel|my mentor|best prices)\b|\b(?:dms?|inbox|whatsapp|telegram|cashapp|bio|profile|page|store|shop|click|link|free|earn\w*|profits?|invest\w*|crypto|bitcoin|forex|followers|promo\w*|sponsor\w*|cash|loans?|winner|prize|giveaway|discount|code|bet|price|offer|account|recover\w*|join|message me|contact|call now)\b/;

export const NOT_SPAM =
  /\bif you ask me\b|\b(?:(?:is|was) (?:this|that|it) (?:a )?(?:scam|spam|legit)|(?:this|that|it) (?:is|was|thing is) (?:not )?(?:always )?a scam|(?:bots?|spam|scammers?) in (?:the|these|your) (?:comments|dms)|i (?:tried|made|posted|did|cooked|baked|filmed) (?:it|this|your|my version|mine)|tagged you|thank you for|based on yours|inspired by|got scammed|scammed me|lost (?:my|all)|did you send|my bio|using your|do i need|worth (?:it|learning)|would you)\b/;

/* ---------------------------- Direct messages -------------------------- */

export const COLLAB_CUES: readonly Cue[] = [
  [3, /\b(?:collab\w*|partner(?:ship|ships|ing)?(?: with| on| up)?|sponsor\w*|paid (?:partnership|post|campaign|collab\w*)|brand deal|campaign|media kit|rate card|ugc|affiliate|influencer|whitelist\w*|usage rights|deliverables)\b/],
  [3, /\b(?:looking for|want|need) (?:\d+ |some |two |three |a few |more )*(?:creators?|influencers?|content creators?|presenters?|demo cooks?)\b|\bfee is\b/],
  [3, /\b(?:free to shoot|business enquir\w+|brand work|press (?:lunch|event|trip|list)|brand trip|pr (?:list|packages?|team)|have a brief|products? for review|joint (?:workshop|video)|audience demographics|engagement rate|casting for|guest post|co-?writ\w+)\b/],
  [3, /\b(?:gift you|send you (?:a|an|some|our|one|two|free|over)|send (?:one|some|a pair|a set|something) over|love to send|in exchange for|honest review|free (?:product|account|sample|set|trial|pair|bottle|box) (?:for|and|in|to))\b/],
  [3, /\b(?:our|my|a|the) (?:podcast|radio (?:show|station)|festival|panel|newsletter|magazine|tv (?:show|programme)|event)\b|\b(?:on|for) (?:my|our) (?:podcast|show|panel|stage)\b|\b(?:come|coming|have you|love you|love to have you) on\b/],
  [3, /\b(?:i'm|i am|we're|we are) (?:a |an |writing |working on |the )*(?:journalist|reporter|producer|researcher|writer|editor|piece|article|story) (?:for|at|about|on|with)\b|\binterview you\b|\bask you a few questions\b|\bfeature you in\b/],
  [3, /\b(?:our agency|we represent|talent (?:agency|manager)|do you have (?:management|an agent|representation)|(?:join|look after) (?:our roster|partnerships)|on behalf of)\b/],
  [3, /\b(?:do|make|film|doing|making|filming) (?:a |an |one |some )?(?:reel|video|live|post|series|something) together\b|\bswap skills\b|\bfellow \w+ here\b|\bteam up\b|\bwork (?:together|with you on|on something together)\b|\bjoint (?:live|post|reel)\b/],
  [3, /\b(?:licen[cs]e|use|share|repost|show|feature|include|play|embed) (?:one of )?your (?:\w+ ){0,2}(?:videos?|clips?|footage|photos?|reels?|pictures?|posts?|song)\b/],
  [4, /\b(?:rates?|fees?|charge|cost|price|budget|how much)\b.{0,30}\b(?:reels?|sponsored|stories|story frames?|ugc|(?:a|per|one|each|two|three) (?:post|video|clip))\b/],
  [3, /\b(?:your|you got|have) (?:a )?rates?\b(?! limit)|\bgifted (?:stay|trip|product|item|meal)s?\b|\bgift(?:ed)? you\b|\b(?:judge|host|open|speak at|present at) (?:it|our|the|a)\b/],
  [3, /\b(?:film|make|cook|do|try|record|bake|build) (?:it|one|something|this|some) (?:\w+ )?together\b|\bswap (?:recipes|videos|clips|skills|notes)\b/],
  [2, /\b(?:small brand|our (?:brand|product|products|serum|app|company|range|collection|launch)|we (?:make|sell|launched|just launched)|i run (?:a|an))\b/],
];

export const LEAD_CUES: readonly Cue[] = [
  [3, /\b(?:interested in|asking about|a question about|enquiring about) (?:your|the|one of your) (?:\w+ )?(?:course|class|classes|coaching|service|services|programme|program|workshops?|mentoring|lessons?|sessions?|packages?)\b|\b(?:total|complete|absolute) beginner\b/],
  [3, /\b(?:programme|program|course|class|workshop|retreat|waitlist)\b.{0,20}\b(?:full|sold out|open|on again|running again)\b|\bhappy to pay\b|\bare you free (?:to|on|for)\b|\b(?:mentor|mentoring|coach|coaching|teach|teaching|tutor|tutoring) (?:me|my \w+)\b|\b(?:how long is the wait|too late to (?:join|book|sign up|enrol))\b|\bfor sale\b|\b(?:sell|order|buy) (?:me |one|two|three|a couple|some)\b/],
  [3, /\b(?:do you (?:do|offer|sell|cater|teach|take|run|have|give|provide|ship|make|accept)|are you (?:taking|accepting|available|free|open)|is that something you do|is this something you)\b.{0,60}\b(?:consult\w*|coach\w*|clients?|commissions?|bookings?|sessions?|one to one|1.?(?:to|:|2).?1|1on1|classes|lessons|workshops?|courses?|presets?|prints?|templates?|services?|weddings?|private|custom|bespoke|to canada|to \w+\?|merch|mugs?|patterns?|plans?|mentoring|training|audits?|do)\b/],
  [3, /\b(?:can|could|would|like|love|want|looking|need) (?:i |we |to |you to )*(?:hire|book|commission|buy|order|purchase|work with|pay)\b(?! (?:me|us)\b)/],
  [3, /\b(?:how much (?:for|is|do you charge|would|are|does it cost)|what (?:do you charge|are your (?:prices|rates|fees)|would you charge|does (?:it|a \w+) cost)|your (?:prices|pricing|fees|price list)|get a quote|quote (?:me|for))\b/],
  [3, /\b(?:want|need|looking for|find) (?:someone|somebody|a person|a coach|a consultant|help) (?:to|with|who)\b|\b(?:i|we) need (?:a|an|some) (?:logo|website|portrait|photographer|coach|designer|editor|cake|menu|plan)\b|\bneed help with (?:my|our)\b/],
  [3, /\bhow do i (?:sign up|book|become|join|order|commission|enrol|apply)\b|\b(?:waiting list|waitlist|price list|payment plans?|gift vouchers?|turnaround|spaces? left|places? left|home visits?|home delivery|made to order)\b/],
  [3, /\b(?:do you|can you|could you|would you) (?:do|make|teach|cover|travel to|ship to|deliver to|cater|quote|design|build|paint|set up|train|mentor|come and|look at) .{0,40}\b(?:weddings?|parties|party|cake|people|my|our|us|size|shop|school|office|house|garden|kitchen|staff|team|dog|daughter|son|wife|husband|uk|scotland|ireland|leeds|germany)\b/],
  [3, /\b(?:taking on|taking|accepting|new) (?:new |on |small )*(?:clients|patients|students|businesses|bookings|commissions)\b|\bis (?:your|the) (?:course|workshop|class|waitlist|shop) (?:still )?(?:open|available|running)\b|\bstill (?:open|available|places)\b/],
  [2, /\b(?:our budget|budget (?:is|of|around)|we're (?:getting married|thinking of|looking to|planning)|we are (?:getting married|thinking of|looking to)|thinking of (?:selling|buying|starting|hiring)|could you (?:take a look|help us|help me)|train our|asap can you)\b/],
];

export const SUPPORT_CUES: readonly Cue[] = [
  [4, /\b(?:move|change|cancel|reschedule|rebook|rearrange) (?:my|our|the) (?:\w+ )?(?:appointment|booking|slot|session|order|lesson|call)\b|\bis there anything you can do\b/],
  [4, /\b(?:code|voucher|link|login|log ?in|password|app|site|website|page|checkout|ticket)\b.{0,30}\b(?:invalid|not valid|expired|stopped working|(?:logs?|locks?|kicks?) me out|crash\w*|error|rejected|declined)\b|\b(?:change|update) (?:the|my) (?:delivery )?address\b|\b(?:billed|charged) (?:me )?again\b|\b(?:arrived|came|turned up) (?:with|in|missing|without)\b/],
  [3, /\b(?:paid|ordered|bought) (?:\w+ ){0,4}(?:but|and) (?:\w+ ){0,2}(?:no|nothing|never|not|still|haven't|didn't|there's only|only)\b|\bthere's only (?:one|half|two)\b/],
  [3, /\b(?:problem with (?:the|your|my) (?:website|site|order|link|payment|app|account)|payment went through|by mistake|swap my (?:place|booking|ticket)|(?:didn't|did not|never|nobody) (?:turn|turned|show|showed) up|been charged|i cancelled|how do i complain|make a complaint|find my (?:login|order|receipt|ticket)|can't find my (?:login|order|receipt|ticket|password))\b/],
  [3, /\b(?:refund|money back|charged (?:twice|me)|double charged|overcharged|cancel (?:my|the)|unsubscribe me|exchange (?:it|this|them)|return (?:it|this|my)|dispute)\b/],
  [3, /\b(?:link|download|file|pdf|login|log ?in|code|page|video|app|email|checkout|payment)\b.{0,30}\b(?:doesn't|does not|isn't|not|won't|didn't|never|is) (?:work\w*|open\w*|load\w*|arriv\w*|recogni[sz]ed|come|came|blank|broken|empty|go\w* through|showing|there)\b/],
  [3, /\b(?:can't|cannot|couldn't|unable to) (?:log ?in|access|open|download|find my order|sign in|get in(?:to)?)\b/],
  [3, /\b(?:order (?:number|no|#)? ?\d+|order #|my order|my (?:parcel|package|prints?|delivery)|never (?:got|received|arrived|came)|hasn't (?:arrived|come|turned up)|haven't (?:received|got|had)|still waiting (?:for|on)|(?:arrived|came|turned up) (?:broken|damaged|smashed|late|wrong|empty)|wrong (?:size|item|colour|color|one))\b/],
  [2, /\b(?:i (?:bought|paid|ordered|purchased|signed up)|isn't what i expected|not what i expected|is anyone there)\b/],
];

export const FAN_CUES: readonly Cue[] = [
  [3, /\bmy (?:\w+ )?(?:son|daughter|boy|girl|kids?|nan|mum|dad|husband|wife|toddler|cat|dog) (?:asks for|asked for|loves|wants to be|sings|quotes|copies|does an impression|makes me play|says you)\b|\b(?:worst|horrible|rough|rubbish|long|hard) (?:day|week|month|year) and (?:then )?(?:you|your|this)\b|\bmade my (?:commute|night shifts?|lunch break)\b/],
  [3, /\b(?:just (?:wanted|want|came|here) to say|no need to (?:reply|respond)|you don't have to reply|not a weirdo)\b/],
  [3, /\b(?:love (?:your|what you|everything you|you)|obsessed with your|big fan|huge fan|your (?:biggest|number one) fan|really like what you do|you're (?:brilliant|amazing|the best|a legend|wonderful|incredible|so talented)|happy place|keep going|keep it up|you inspire|you inspired|so inspiring|proud of you)\b/],
  [3, /\b(?:because of you|thanks to you|reason i|got me through|felt less alone|helped me (?:so|a lot|more|get|finally|through)|changed my|made my (?:day|week|nan|mum|kids|husband|year)|makes me (?:smile|laugh|happy))\b/],
  [3, /\bi made (?:the|your|this|that) \w+|\bi (?:finally |actually )?did it\b/],
  [5, /\b(?:drew|drawn|painted|sketched|knitted) (?:you|(?:a |this )?(?:picture|drawing|portrait) of you)\b/],
  [2, /\b(?:thank you(?: so much)?|thanks)\b/],
  [2, /\b(?:laugh\w*|had seconds|truly|means a lot|appreciate you)\b/],
];

/** They want to find the post again, not an answer. */
export const BOOKMARKING = /\bcommenting (?:so|to|for)\b|\b(?:saving|saved|keeping) (?:this|it) (?:for|to) \w+|\b(?:find|come back to|watch|read) (?:this |it )?later\b|^(?:bump|for later|reminder to self)\b/;

/** A message that is only a greeting, or a check that someone is there. */
export const GREETING_ONLY =
  /^(?:(?:hey|hi|hello|hiya|howdy|yo|good (?:morning|afternoon|evening|night)|morning|evening|greetings|sup|what's up|there|you|again|dear|are you there|anyone there|you there|how are you|hope you're well|can i ask you something|can i ask a question|quick question|question)[\s,.!?]*)+$/;

/* ---------------------------- Other languages -------------------------- */

export interface LanguageCue {
  name: string;
  /** Common words nobody would type in an English comment. */
  words: RegExp;
  question: RegExp;
  thanks: RegExp;
}

export const SCRIPTS: readonly { name: string; pattern: RegExp; thanks: RegExp }[] = [
  { name: "Arabic", pattern: /\p{Script=Arabic}/u, thanks: /\u0634\u0643\u0631|\u0631\u0627\u0626\u0639|\u062C\u0645\u064A\u0644/ },
  { name: "Japanese", pattern: /[\p{Script=Hiragana}\p{Script=Katakana}]/u, thanks: /\u3042\u308A\u304C\u3068\u3046|\u6700\u9AD8|\u3059\u3054\u3044|\u7D20\u6575|\u304B\u308F\u3044\u3044/ },
  { name: "Chinese", pattern: /\p{Script=Han}/u, thanks: /\u8C22\u8C22|\u8B1D\u8B1D|\u592A\u68D2|\u5F88\u68D2|\u559C\u6B22/ },
  { name: "Korean", pattern: /\p{Script=Hangul}/u, thanks: /\uAC10\uC0AC|\uACE0\uB9C8|\uCD5C\uACE0|\uBA4B\uC9C4/ },
  { name: "Russian or another Cyrillic language", pattern: /\p{Script=Cyrillic}/u, thanks: /\u0441\u043F\u0430\u0441\u0438\u0431\u043E|\u043A\u043B\u0430\u0441\u0441|\u0434\u044F\u043A\u0443\u044E|\u0441\u0443\u043F\u0435\u0440/i },
  { name: "Hebrew", pattern: /\p{Script=Hebrew}/u, thanks: /\u05EA\u05D5\u05D3\u05D4/ },
  { name: "Greek", pattern: /\p{Script=Greek}/u, thanks: /\u03B5\u03C5\u03C7\u03B1\u03C1\u03B9\u03C3\u03C4/ },
  { name: "Hindi", pattern: /\p{Script=Devanagari}/u, thanks: /\u0927\u0928\u094D\u092F\u0935\u093E\u0926|\u0936\u0941\u0915\u094D\u0930\u093F\u092F\u093E/ },
  { name: "Thai", pattern: /\p{Script=Thai}/u, thanks: /\u0E02\u0E2D\u0E1A\u0E04\u0E38\u0E13/ },
];

export const LANGUAGES: readonly LanguageCue[] = [
  {
    name: "Spanish",
    words: /(?:^|[^\p{L}])(?:qu\u00E9|que|c\u00F3mo|como|d\u00F3nde|donde|para|esto|esta|este|muy|pero|porque|gracias|hola|bueno|tengo|puedo|hacer|cu\u00E1nto|cu\u00E1l|los|las|una|por|m\u00E1s|mucho|muchas|ayud\u00F3|encanta|hoy|cuando|quiero|es|el|del|receta|tres|les|abr\u00ED|primero|dinero)(?=[^\p{L}]|$)/giu,
    question: /\u00BF|\?|cu\u00E1nto|cu\u00E1l|c\u00F3mo|d\u00F3nde/i,
    thanks: /gracias|me encant\w+|genial|incre\u00EDble|excelente|buen\u00EDsimo|hermoso|me ayud\u00F3/i,
  },
  {
    name: "Portuguese",
    words: /(?:^|[^\p{L}])(?:voc\u00EA|n\u00E3o|obrigad[oa]|muito|isso|parab\u00E9ns|que|como|para|uma|meu|minha|onde|compro|essa|esse|quanto|ol\u00E1|legal|adorei|incr\u00EDvel|receita|fazer|tamb\u00E9m|v\u00EDdeo|estou|amei|panela)(?=[^\p{L}]|$)/giu,
    question: /\?|quanto|onde|como fa\w+|qual/i,
    thanks: /obrigad[oa]|parab\u00E9ns|adorei|amei|incr\u00EDvel|maravilh\w+|perfeito|lindo/i,
  },
  {
    name: "French",
    words: /(?:^|[^\p{L}])(?:merci|tr\u00E8s|c'est|avec|pour|vous|est-ce|comment|pourquoi|je|une|des|du|la|quoi|les|beaucoup|bonjour|\u00E7a|o\u00F9|quel|quelle|j'adore|mais|dans|bravo|utile|recette|marque)(?=[^\p{L}]|$)/giu,
    question: /\?|pourquoi|combien|quel|o\u00F9|est-ce/i,
    thanks: /merci|bravo|j'adore|g\u00E9nial|magnifique|tr\u00E8s utile|parfait/i,
  },
  {
    name: "German",
    words: /(?:^|[^\p{L}])(?:ich|nicht|das|wie|und|danke|sehr|muss|ist|der|die|mit|f\u00FCr|auch|kann|wo|warum|welche|welcher|welches|lange|hilfreich|toll|bitte|ofen|bleiben|vielen|schon|aber)(?=[^\p{L}]|$)/giu,
    question: /\?|^wie |^wo |warum|welche|wann/i,
    thanks: /danke|toll|klasse|wunderbar|hilfreich/i,
  },
  {
    name: "Italian",
    words: /(?:^|[^\p{L}])(?:grazie|molto|che|sono|come|perch\u00E9|quanto|dove|bello|bellissimo|ciao|questo|questa|per|una|anche|ricetta|fare|pi\u00F9|mille|complimenti|adoro)(?=[^\p{L}]|$)/giu,
    question: /\?|quanto|dove|perch\u00E9|quale/i,
    thanks: /grazie|bellissim\w+|bravissim\w+|complimenti|adoro|fantastic\w+/i,
  },
];

/** Someone in danger may write in their own language. */
export const SELF_HARM_ABROAD =
  /quiero morir|(?:no|ya no) quiero vivir|suicidarme|quero morrer|me matar|n\u00E3o quero (?:mais )?viver|je veux mourir|me suicider|plus envie de vivre|ich will sterben|mich umbringen|nicht mehr leben|voglio morire|uccidermi/i;

export const SPAM_ABROAD =
  /gana dinero|ganar dinero|desde casa.{0,40}(?:whatsapp|escr\u00EDbeme|mensaje)|ganhe dinheiro|trabalhe em casa|gagnez de l'argent|geld verdienen|guadagna/i;
