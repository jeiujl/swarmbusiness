import type { CommentIntent } from "../../types";
import type { HintList } from "./lean";

/**
 * Words that lean towards an intent, for comments the rules don't recognise.
 * The weights were counted from 3,838 labelled comments. To teach it something new, add
 * the word under the intent it belongs to. See `lean.ts` for how to read the marks.
 */
export const COMMENT_HINTS: HintList<Exclude<CommentIntent, "tag">> = {
  question: {
    start: -0.5,
    words: {
      9: "?|^are|^do|^how|^is|^what|^when|^which|do i|do you",
      8: "^can|can it|do it|how long",
      7: "^any|^will|^would|any|do she|freeze|if this|is it|it the|or|run|where can|which|will|would it|you don't",
      6:
        "^where|^who|as the|as well|bad|bad knee|be do|beginner|better than|but where|can|catch|chair|cheaper|do mine|" +
        "every day|flour|go for|how do|if|is he|normal|or no|plan|tape|the paint|this work|use|was that|what|what are|" +
        "what if|what size|what that|where|where your|will this|you pay|you still|you think",
      5:
        "^anyone|^could|^have|^was|all of|at night|be that|before you|between|cold|do we|enough|have to|have you|" +
        "how many|how old|i be|i need|if you're|is she|is that|is the|is there|is your|it if|it worth|leave|much was|" +
        "need to|on a|or do|should it|skip the|so do|so is|that ?|that bad|the #|the best|the one|the second|the smell|" +
        "this the|those|though ?|what the|what would|what your|which one|without a|you go|you need",
      4:
        "^so|^why|app|are those|as|best|blue|can i|charge|coffee|colour|come|count|do with|drill|go|hour a|how|how far|" +
        "how often|if they|in it|it matter|it too|knee|know if|long|make the|many|mine|often|old|one ?|one from|pick|" +
        "price|self|should i|size|skip|song|than the|then|there|there an|this for|though|two|was it|what brand|" +
        "what happen|when do|who do|winter|work|work for|work on|worth|would|would you|you get|you keep",
      3:
        "# or|@size4|before or|can you|clean|coat|could|day|difference|do|do that|do the|do this|do your|dry|far|food|" +
        "from|good|happen if|he|hurt|if the|in the|is a|it|it after|it in|it with|it work|kid|lid|much|need|ok|ok for|" +
        "or after|or the|own|paper|plant|rent|she|should|start|still|that|that a|that before|that the|the leave|the lid|" +
        "them|them with|this in|to a|try|was the|what do|what in|when|when they|why|with the|you say|you start|you use",
      2:
        "^mine|a week|after|age|anyone|are|are the|are you|at the|before|bite|book|brand|buy|cheap|cut|every|for that|" +
        "get the|hair|happen|him to|how much|i'm|if i|in #|in a|is|is this|it so|like that|long do|mean|need a|not|" +
        "of the|often do|ok but|rice|say no|sell|smell|take|than|till|to the|too|use for|wash|what should|where the|who|" +
        "you know|you wash|your",
    },
  },
  request: {
    start: -0.5,
    words: {
      9: "^part|^talk|do one|please",
      8: "^do|next|template|us",
      7:
        "^show|budget|but for|can we|could you|do a|for people|need the|on this|one for|post the|video on|we need|" +
        "would love|write|you put|you share|you show",
      6:
        "^can|^could|^would|a full|back|by|can you|film the|full|how you|i need|link|of these|one about|one on|" +
        "one please|please make|share the|stuff|this into|to see|want|would be|you should|you test|you try",
      5:
        "^film|^need|^next|a video|could|cover|explain|it on|list|make a|make this|need|part|people who|review|show how|" +
        "story|to do|tutorial|us the|version|version please|we get|winter|with no|would",
      4:
        "^i'd|^more|^one|a printable|about|and after|be great|before and|can|dad|do|do an|drop the|how to|kitchen|life|" +
        "longer|make|make one|measurement|mine|more|more of|one with|please show|printable|put|see|see the|sery|share|" +
        "show|show us|talk|the before|the measurement|through|try|we|we have|with your",
      3:
        "^a|^drop|^make|^post|^someone|a|a longer|an|behind|behind the|bite|bring|but|caption|drop|i'd|inside of|it in|" +
        "next one|next please|of this|on how|one|please do|should|slow|talk about|the|the next|the one|the whole|" +
        "version of",
      2:
        "do more|film|for this|how|if|into a|love|love a|on|on the|post|room|someone|the inside|these|watch|when|whole|" +
        "would you|you do|you make",
    },
  },
  praise: {
    start: -0.1,
    words: {
      9: ":warm|beautiful|favourite|i could|page is|patience|save|so good|stunning|this make|to you|what a|who doesn't",
      8: "^your|colour|gorgeous|have your|lovely|perfect|proud|right now|to all|underrated|unreal|you make",
      7:
        "^thank|art|be on|brilliant|calm|every single|finally someone|for not|genius|gold|happy|heal|helpful|honest|" +
        "i'm in|i'm so|immediately|in your|incredible|is gold|it better|legend|love it|love that|my whole|need to|obsess|" +
        "so well|teach|than in|that finish|this have|what i|wow",
      6:
        "# no|^#|^best|^look|^make|^save|^such|^wish|^yes|all the|best|cook|could watch|easy|ever|every|explain|for you|" +
        "how i|i'd|in a|internet|life|love|love the|make my|need this|obsess with|of an|on here|satisfy|save me|talent|" +
        "that you|the best|the internet|this deserve|this on|top|try this|you and|you explain|you have|you've get",
      5:
        "@size0|^can't|^exactly|^gorgeous|^love|^obsess|^okay|^real|^respect|^the|^you're|^you've|alway|better than|" +
        "finally|for real|forward|forward to|good advice|have such|i can|i look|i need|i'm obsess|is perfect|is so|" +
        "just save|like a|look forward|my favourite|okay|on that|on the|school|single|so happy|someone who|thank you|" +
        "the light|true|understand|useful|voice|well|you are|you for|you're a|you're do",
      4:
        "^clear|^finally|^goosebump|^great|^more|^never|^ok|^share|^so|^that|actually|advice|been do|clean|clear|deserve|" +
        "exactly|exactly what|explain it|feel|for the|good|goosebump|great|honestly|i love|i've|is beautiful|is the|" +
        "it look|live|look|love how|mate|money|more|never|real|respect|save this|sery|share|should be|show|simple|so|" +
        "stop|style|such|thank|that|that is|the only|this heal|this to|though|tip|to the|to watch|way|were my|whole|wish|" +
        "you never|you were|your so",
      3:
        "@i|@size1|^couldn't|^how|^i'd|^this|^underrated|^wow|a good|day|everything|follow|here|i don't|i feel|i want|" +
        "i'd have|light|love your|make me|make this|me feel|me so|on you|one is|one yet|page|people|really|sense|" +
        "so simple|such good|teacher|this|this just|time|to my|video|want|watch|work|yes|yes yes|your video",
      2:
        "# #|@you|^chef|^every|^just|^you|about the|account|after|already|amazing|and i|are|are you|be|best one|but|chef|" +
        "chef kiss|content|couldn't|fun|here for|i|is a|is my|is what|is why|kiss|learn|love this|make|make it|me|my|" +
        "need|nice|of the|on a|one|say|skin|so much|something|take|ten|than|than my|that a|the point|the way|thing|" +
        "this for|this is|today|want to|why i|without|yet|you do|you look|you so|you're|you're so|you've|your house",
    },
  },
  story: {
    start: -1.6,
    words: {
      9: "^our|finally|mine in|my first|two year",
      8: "^been|^start|and have|green|happen to|i'm still|never look|quit|ring|so this|there|thirty|twice|yesterday",
      7:
        "$#|@size4|^play|^use|and then|break my|burn|dress|drop|exactly like|flood|for year|grandad|i do|i quit|i sell|" +
        "learn|lockdown|lot|me of|mine|mine come|morning|move|mum house|my grandad|my manager|never again|night and|" +
        "now and|of these|on day|our|regret|since|still|take me|wedding|whole",
      6:
        "# and|^break|^go|^have|about it|as a|at #|buy our|dad was|do this|down outside|each|from there|i'm a|in and|" +
        "in law|in on|into a|it last|like this|make this|nearly|on that|one of|out in|over|over a|school|test|the same|" +
        "this happen|this last|this when|toast|use to|was just|we get",
      5:
        "# because|^buy|^fail|^get|^grow|^just|^make|^take|allotment|and he'd|and nobody|and they|bin|christma|class and|" +
        "day|door|eat it|eleven year|every|everything|exactly|fail my|first|happen|have one|have our|have that|i nearly|" +
        "i pass|i teach|in her|in with|job|just have|like that|manager|may|mile|mine never|mine to|month|my notice|" +
        "my wedding|notice|of them|on saturday|outside|same|saturday|scare of|sell my|shop|sit|start|summer|taste|" +
        "the day|the whole|then|thirty year|this at|this before|this every|till|today|turn|wedding and|who do|yes",
      4:
        "@size3|@size5|^mine|^move|^my|^we|a wedding|again|and|and a|and it|and my|and never|and now|and still|and the|" +
        "ask for|been there|book|boss|client|dad|daughter|do exactly|dog|drive|finish|first time|for this|get my|give me|" +
        "gran|great|grow|handed|have this|her|i couldn't|i cry|i was|i work|i'd never|i'm #|i've have|in #|in january|" +
        "in the|it at|it still|january|last month|law|love it|me for|me this|mistake|move in|my daughter|my gran|my own|" +
        "my son|nan|night|now|on|on this|once|one on|scare|since #|so|son|still go|ten year|that was|there in|they|" +
        "this from|this on|those|three|through|through this|to my|to us|today and|today i|two|up|use|very|was|was on|" +
        "watch this|we didn't|we do|we have|wear|with one|work|year",
      3:
        "3am|@i|^try|^when|a month|and he|and this|and we've|at 3am|at the|been do|best|but|but we|by|come out|do mine|" +
        "each other|eleven|ever|exact|four|friday and|from|have the|help|how i|in|in may|in one|it take|it with|last|" +
        "last week|laugh|me at|me to|me two|my|my kid|my nan|my sister|of|of my|out like|raise|she|sister|sleep|" +
        "take mine|tell me|ten|there was|this exact|this is|this morning|this with|to a|to me|use it|was my|we|we eat|" +
        "week|when we|with a|work in|year and|yesterday and",
      2:
        "^he|^i|^same|a plumber|a year|about|after|and i|and i'm|and she|anyone|at my|at school|back|bake|been|before|" +
        "break|but i|buy|car|cat|couldn't|die|do my|eat|exactly this|fall|feel|find|first one|for a|for the|forty|get|" +
        "give|have a|have to|haven't|he|husband|i|i use|i'm|i've get|into|it|it for|it was|last night|me|me and|my boss|" +
        "my husband|my mum|never|not|nothing|now it|of the|of you|on a|on friday|other|post|read|read it|sell|send|six|" +
        "someone|still have|sunday|take|teach|tell|that|the first|them|this|this to|time|until|was a|weekend|when|when i|" +
        "with|with my|wrong",
    },
  },
  joke: {
    start: 0.5,
    words: {
      9: ":laughing|^me|since #",
      8: "^if|brain|chicken|drawer|have see|invent|look like|my knee|not me|personality|pigeon|plot",
      7:
        ":crying|^somebody|by this|i would|i'm the|list of|look at|my bank|own|relate|say no|seagull|see this|sir|sock|" +
        "somebody|the dog|will be",
      6:
        "? i|and now|confidence|eat the|fear|goose|i too|is my|is now|its|kettle|like i|me by|not the|now i|of thing|" +
        "own a|run|take note|that one|the spoon|the way|watch this",
      5:
        "^my|^the|a potato|all of|also|cat|even|from a|gym|he|he look|her|him|hold|i come|i look|me just|open|plant|" +
        "potato|rent|sir that|smoke alarm|stand|than my|this but|with one|you say",
      4:
        "^he|^i'd|^i'm|^it|^mine|^someone|^tell|and a|be in|by a|can't|chair|cry|divorce|four|have|have one|he not|hear|" +
        "hear about|i am|i can|in this|it just|it like|it was|like a|like he|me i'll|me now|me watch|me with|" +
        "my therapist|never do|not|now a|of a|order|say|shed|smoke|spreadsheet|start|than me|that a|that my|therapist|" +
        "this in|toddler|up|walk|while|who|you need",
      3:
        "?|@i|^add|^and|^not|^so|alarm|also me|am|and|ask for|at the|boil|but|but i|by|call|car|check|dad|do the|eat|" +
        "from my|give|go to|heart|house|i was|i will|i'll|i'm|if|if you|in my|it to|just|kitchen|knee|like it|live|me at|" +
        "need a|need me|of these|out of|read|she|than|this and|trust|type|why|would have|year|you're",
      2:
        "^can't|^i|^is|^that|a|about the|and i|and that|and the|ask|attack|be|don't|find|for me|for the|have been|his|i|" +
        "i'd|i've|is|is just|is the|is this|it the|just a|level|light|like|look|my|my kid|now|of|on the|once|one of|put|" +
        "show|sleep|sound|spoon|that|that in|that is|the|the cat|think|this to|this with|three|to be|today|try|two|under|" +
        "very|was a|watch|we|what",
    },
  },
  pushback: {
    start: 1.1,
    words: {
      9: "depend|difference|disagree|fine|isn't|opposite|source|you can",
      8: "^as|about that|doesn't|false|go in|is not|myth|nurse|skin|sorry|too much|what about",
      7:
        "^in|^or|^with|a reason|agree with|aren't|because|bleach|do nothing|don't need|fat|for #|it than|old|shouldn't|" +
        "terrible|the opposite|wreck|you but|you shouldn't",
      6:
        "cheap|cheaper|coat|don't|don't do|for your|have time|illegal|it need|like it|never|never have|never work|" +
        "not how|not in|not what|ruin|say the|some|stretch|tax|than that|that easy|that go|that isn't|that it|that only|" +
        "that to|that up|that will|they're|year and|you can't",
      5:
        "^it|any of|around|before|better|break|but the|different|do not|don't think|first|forty|have to|hot|how you|" +
        "i'd rather|knee|matter|mine|mine do|nan|not|not that|of us|only work|over that|point|powder|rather|research|" +
        "some of|than|that much|the first|the other|their|this will|true|trust|will|would|wouldn't|wreck your|you'd|" +
        "you'll|you've get",
      4:
        "^a|^nah|^never|^nobody|^too|actually|afford|an|because of|being|both|but|but no|butter|by|cheap one|easy|for a|" +
        "for anyone|for that|four|i'd never|i'll|if you're|kill|kind|last one|leave|mate|most|nah|never do|never use|" +
        "not for|of this|ok|one is|only|please don't|protein|respect|that|that would|thing|think|this if|those|to a|" +
        "to have|two|use|when you|work if|wrong|you'd be",
      3:
        "^don't|^i'd|^i'll|^no|^not|^that|^those|^you'd|advice|alway|as a|bad|budget|but that|buy it|can't|change|didn't|" +
        "do it|everyone|fix|for me|for this|half|i like|i think|if you|in #|in my|is a|it a|it for|kid|more than|near|" +
        "need|not to|out of|people|real|right|round|since|someone who|sound|still|ten|that just|though|to say|way round|" +
        "work for|year|you're|you're not|you've",
      2:
        "@size3|^every|^hard|^i've|^the|^there|^this|^you|about the|agree|all|and never|as|at all|baby|bite|but it|call|" +
        "do that|do this|everyone have|food|from|hard|have a|have that|have the|hour|i'd|if|is|it|it in|it just|it the|" +
        "just|light|need to|new|no|nothing|on that|or|out|over|say it|shop|should|sorry but|tell|that not|that the|" +
        "the same|them|this for|this only|walk|when|why|with|with you|work|work in|you do|you have",
    },
  },
  criticism: {
    start: 0.7,
    words: {
      9: "^stop|ai|answer|camera|i miss|not your|title",
      8: "# second|ads|cringe|joke|load of|mumble|music|noise|please stop|that filter|the text|use to|you didn't",
      7:
        "^another|a hack|and you're|can't see|embarrass|filter|finish|full of|hack|intro|is just|it isn't|painful|shout|" +
        "tell us|the audio|to like|too fast|we're|what you're",
      6:
        "^no|^too|^you|ad|an ad|another|background|caption are|care|clickbait|didn't|half the|i can't|leave the|make me|" +
        "much talk|nobody|not very|of this|over the|part|ten|text|the music|this page|to watch|what you|you keep",
      5:
        "^get|^nothing|^unfollow|^why|a load|audio|awful|been|caption|cut|don't|film|get a|have to|how much|it off|load|" +
        "loud|minute|much|no measurement|no one|nothing|nothing new|old|on your|over|pay|really|result|screen|see|" +
        "so loud|the end|the video|this for|this one|time|unfollow|voice|way through|we can't|where it|which is|" +
        "whole way|why do|with that|you know|you not|you talk",
      4:
        "^could|^that|^the|^you've|anything|at all|at the|been one|change|could have|doesn't|every|feel|language|many|" +
        "match|not|on this|picture|point|same|second|show the|so what|stop|than the|that was|the camera|the point|" +
        "the same|then|tip|to say|too|too many|turn|us|us the|video|was a|with the|you cut|you say|you skip",
      3:
        "? you|@you|^didn't|^nobody|^not|^so|^this|^where|^your|again|already|alway|and the|are|ask|better|but the|by|" +
        "can you|content|could you|dog|down|everyone|give|is|know|many of|measurement|minute to|of it|off|please|recipe|" +
        "say|skip|so|so fast|sound|that not|the whole|then ?|this could|through|to do|to us|up|what a|why is|wrong|" +
        "you never|your",
      2:
        "@size0|@size5|^is|^please|^show|^who|are you|before|bite|can't|didn't say|end|hand|have been|hear|i have|i'm|" +
        "in the|is an|is so|is this|isn't|it|new|of|only|or|out|post|price|still|talk|the|the caption|this is|to the|" +
        "very|way too|where|who|whole|why|why are|would|you're|you're so|you've|yourself",
    },
  },
  sensitive: {
    start: -0.4,
    words: {
      9: "i'm go|that my|won't",
      8: "anymore|cancer|die|girl|hit|is in|lose our|miscarriage|myself|of me|thursday",
      7:
        "^they're|antidepressant|any|being|drink|ex|for one|from my|gamble|goodbye|i can't|i wasn't|i've lose|it ok|kick|" +
        "me when|my baby|my ex|not wake|ok if|take this|this ok|this safe|where you|without",
      6:
        "^she|^someone|a way|and my|and not|and this|and you|been|brother|bully|can't leave|chemo|christma|doctor|" +
        "down or|eat|everything|feed|find|he|him|home|hospital|i keep|i take|i'll be|if i|kill|me through|of being|ok to|" +
        "only thing|report you|see a|should i|six month|stop take|take|these|this morning|this was|to take|watch these|" +
        "we've|year #|yourself",
      5:
        "# can|^a|^he|^we're|again|and i'm|baby|cut|didn't|everyone would|fail|haven't eat|he won't|he'll|hit me|hurt|" +
        "i haven't|i stop|i'll|i'm #|i'm scare|i've get|in year|keep|last night|meal|my dad|my family|my little|my mum|" +
        "nine|nobody would|pass|put|report|so much|someone should|song|they're|think about|this week|to go|want to|" +
        "was in|way out|we have|we lose|we're|what do|who to|you'll",
      4:
        "# and|^i'll|^i'm|^i've|^my|^the|^we|alive|and he|and we|can|can i|can we|car|come|do i|don't want|everyone|" +
        "fail and|family|follow me|friday|haven't|he'd|how many|i have|i still|i'm|in march|into|isn't|it all|kid|" +
        "know what|last year|lose|march|me out|month|my|my brother|nobody|of what|ok|safe|safe to|she|since my|six|sleep|" +
        "someone|someone is|stop|talk|the house|the kid|us|wasn't|we've been|week|what should|when i|your house",
      3:
        "@size4|^i|^nobody|^you|all my|and i|and i've|be|be here|can't|can't see|dad|day|do this|for me|for someone|" +
        "friend|go|have been|i|i hate|i know|i might|i was|i'm not|i'm on|i've|i've been|is it|is my|is this|it safe|" +
        "last week|little|lose my|love this|make myself|many|many of|me|might do|morning|much|my friend|my son|" +
        "myself sick|night|no|of my|of this|ok for|only|our|photo|should|someone with|son|tablet|to be|to sleep|too many|" +
        "use|video|watch|we|what|where|would",
      2:
        "#|@i|^do|^is|account|after|an|at my|because of|can't stop|dog|down|feel|for this|get|get a|give|have|have a|" +
        "here|his|i do|i don't|i lose|i'm so|in a|is|just|like|love|make|might|mum|off|off the|out|own|phone|please|" +
        "pregnant|scare|school|see|sick after|think|this and|this is|this with|to me|too|wake up|want|was|way|what to|" +
        "will|with|work|year",
    },
  },
  spam: {
    start: 0.3,
    words: {
      9: "contact|cure|dear|dm|loan|message|promote|thank to",
      8: "click|follower|help|our|whatsapp|win|with this",
      7: "# a|# off|ambassador|best price|designer|dr|get your|i meet|inbox|link in|pic|to #|trade",
      6:
        "#|# to|^free|^promote|back|bio|channel|cheap|dm me|earn|follow back|from home|giveaway|god|in bio|invest|" +
        "look for|me how|money|on telegram|service|telegram|to this|work from|your page",
      5:
        "^buy|^join|a message|am a|available|can help|check your|claim|comment|content|day from|debt|dm to|expert|free|" +
        "join|lady|let|message me|my life|my new|my page|near you|page|people|support|text me|verify|want|will be|you a",
      4:
        "# in|^cheap|^earn|^get|^hot|account|am|any|ask me|bitcoin|can i|cash|check out|dm for|essay|everyone|fast|" +
        "follow|for you|get #|gift|hot|i am|i can|i get|in my|me on|meet|message for|message us|music|near|out my|phone|" +
        "price|text|thank|to become|to my|today|until i|us|we can|weekly|while you|will|your account",
      3:
        "$#|?|? we|^dm|^hi|^need|^your|are you|at my|become|been|change|check|check my|daily|follow me|for daily|" +
        "for free|for sale|friend|here|hi|i make|join our|like|look|lose|me and|me for|me to|mrs|my|my profile|need a|" +
        "only|profile|sale|send|signal|video|week|with|your",
      2:
        "# day|:warm|? dm|@i|^check|^follow|^he|^i'm|a day|ask|best|business|buy|click my|collab|credit|for|for a|" +
        "for price|he|her on|in #|it on|link|me|my bio|need|new|nice|now|or|please|rate|something|to earn|until|while|" +
        "you've",
    },
  },
  other: {
    start: 0.5,
    words: {
      7: "^comment|^on|comment|here",
      6: "@size0|algorithm|anyone|else|from|lunch",
      5: "^here|^is|^it|^same|again|in #|my lunch|today|watch",
      4: ":only|^early|^hi|^just|^test|day|for the|from the|here before|here for|hi|ok|on my|same",
      3: "^from|^hello|^ok|^who|^yep|at|early|hello|here from|then|yep",
      2: "@size1|in|on|test|up|who|with",
    },
  },
};
