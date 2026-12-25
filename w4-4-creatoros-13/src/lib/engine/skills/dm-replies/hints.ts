import type { DmIntent } from "../../types";
import type { HintList } from "../comment-replies/lean";

/**
 * Words that lean towards an intent, for messages the rules don't recognise.
 * The weights were counted from 1,166 labelled messages. To teach it something new, add
 * the word under the intent it belongs to. See `lean.ts` for how to read the marks.
 */
export const DM_HINTS: HintList<DmIntent> = {
  collab: {
    start: -0.5,
    words: {
      9: "brand",
      8: "^our|campaign|email|in my",
      7: "@size5|collab|cook|could|creator|open to|product|rate|review|together",
      6:
        "? no|^let|a joint|but|can pay|could i|fancy|festival|joint|launch|licence|love you|pay|reel|sery|three|to post|" +
        "to try|we|we make|we'd|write|write a|you open",
      5:
        "?|a few|a reel|about|and would|audience|be interested|budget|business|do a|few|film|kit|let|love to|media kit|" +
        "of our|of your|on our|one of|our new|over ?|partnership|post|programme|second|term|to discuss|to our|usage|" +
        "would|you'd be",
      4:
        "# month|$# and|$# for|? it|? we|^could|^we'd|a brand|a budget|a video|and i'd|can we|clip|could we|for|have you|" +
        "if we|in being|kitchen|like to|media|of $#|on a|open|story|swap|talk to|teach|to do|video|we are|we would|" +
        "we'd love|would love|you'd|your rate",
      3:
        "# for|? #|? there|@size4|^do|^hey|^what|a #|a panel|about a|ad|agency|an ad|and #|at|be up|discuss|do you|" +
        "exchange for|fee|food|hey|i'm a|in|in exchange|interested|love|magazine|of|on the|other|our|panel|put|" +
        "put together|send you|share your|spring|talk about|there|to have|to you|together a|we send|we'd need|would like|" +
        "would you|you ?|you be|you do|you like|you to",
      2:
        "^are|^can|^hi|^we're|a|a free|a tv|are you|are your|as an|at the|can i|cover|do|exchange|for a|for an|for the|" +
        "garden|have a|here|i'd love|month|need #|next|no|people|send|share|there a|to talk|tv|up for|use|we can|" +
        "we'd like|we're|we're look|what are|who|work|you on|you our|you with",
    },
  },
  lead: {
    start: -0.6,
    words: {
      9: "sell",
      8: "hire|wedding|you do",
      7: "coach|could you|design|do i|dog|i book|list|logo|over my|session|table",
      6:
        "^can|a gift|a logo|and what|any|are the|cake|can you|class|commission|consultation|one in|set up|something you|" +
        "still|take on|train|under|you charge|you make|you offer",
      5:
        "# of|^could|^i'd|^is|^would|are|blue|client|daughter|do it|for|gift|help with|house|how do|i get|i want|i'd|" +
        "in the|is it|is the|my daughter|my dog|need|need a|of the|price|run a|that something|to come|we're|with our|" +
        "you sell|your price",
      4:
        "^do|after a|are your|around|at our|book|charge|could|do you|for the|get a|how much|in june|is that|june|look|" +
        "month|much|much for|much is|mum|my mum|need help|offer|one of|over|run|sell the|two|what are|what do|with my",
      3:
        "?|? we're|^we|^we're|and need|as a|can|come|do|for our|i need|i'd like|interested|interested in|love|on|on a|" +
        "one to|open|set|someone to|spring|to one|we need|we're a|work|would|would you|you take|you to",
      2:
        "$#|? i|@size4|^are|^how|^i've|^need|^what|a|after|book you|buy|for a|how|is|is there|learn|like|look for|new|" +
        "one|small|to|up|us|wait|want|want to",
    },
  },
  question: {
    start: -0.5,
    words: {
      9: "which",
      8: "do the|on your",
      7: "^where|old|smell|use|you say|you think",
      6: "^any|^what|^which|at #|between|do|how|is that|or|random|start|them|they|was|with a|you ever|you put|you use",
      5:
        "^when|ever|freeze|from|from in|have to|is the|it ok|it was|or a|same|that|the same|think|time|was the|what your|" +
        "why",
      4:
        "^can|^how|^quick|at|between the|do a|do it|do you|do your|dog|how often|if|it with|just|leave|name of|often|" +
        "ok to|question|quick|reel|start with|the name|the two|what|what would|when you|would|you find",
      3: "^is|any|book|can i|film|in your|is|is there|it|off|one do|should|there a|when|where do|you start",
      2:
        "?|@size2|^hey|^hi|a|but|hey|how do|is it|keep|like|name|on|put|say|the|try|two|up|where|with|would you|you have|" +
        "your",
    },
  },
  support: {
    start: -0.1,
    words: {
      8: "cancel|charge|doesn't|order",
      7: "? it|^the|and nobody|box|email|hi i|twice|won't|wrong",
      6:
        "^your|after one|and there|but the|cancel my|haven't|i buy|i pay|isn't|miss|my order|need an|nobody|the course|" +
        "the wrong|through|with the|you send",
      5:
        "# and|^it|^still|arrive|been|but it|card|change|i cancel|i open|it|it isn't|lesson|link|me for|pdf|refund|the|" +
        "the pdf|want",
      4:
        "^my|but|can you|course|do i|doesn't work|download|email with|for a|get a|how do|i|i didn't|i was|it been|it for|" +
        "it won't|keep|pattern|pay|print|someone|still no|the email|the pattern|when i",
      3:
        "^i'd|after|an|book|can't|didn't|get|hasn't|have|i can't|i'd like|it hasn't|my|on the|only|page|please|there|" +
        "there no|three|to the|two|up|was",
      2: "#|^can|^hi|^i|^i've|^there|^you|back|break|by|can|i'd|never|no|not|one|open|say|sign|since|week|when|work",
    },
  },
  fan: {
    start: 0.2,
    words: {
      9: "thank you",
      8: "first|to say",
      7: "about your|but|exam|get me|never|of you|think you're|what you",
      6:
        "about you|alone|and they|do what|every|get the|good|i just|i make|is my|like we're|love|make my|not|thing|voice|" +
        "you've|your voice",
      5: ":warm|feel|for being|make|my first|night|really|recipe|reel|say|since|so|use your|were|you're do|you're the",
      4:
        "^no|^you've|^your|about|again|and it|because|because of|don't|ever|he|help|i'm not|i've|just want|laugh|" +
        "me laugh|me through|of|start|thank|the only|through|time|was|watch|you and|you know|you're|your page",
      3:
        "@you|^i've|^my|^we|^you're|and she|being|garden|hope|i don't|i get|just|less|much|my own|now|on|own|they|video|" +
        "want to|we're|you do|you make|your|your video",
      2:
        "@size2|@size3|^just|^you|after|all|anything|day|for the|here|husband|keep|know|like|make me|my husband|my nan|" +
        "nan|need|one|page|sleep|through a|to my|with a|you for",
    },
  },
  sensitive: {
    start: 0.3,
    words: {
      9: "baby|die|i'm #",
      8: "^someone|eat|without",
      7: "and he|car|do this|everything|hit|is in|myself|of me|on friday|safe|these|touch",
      6:
        "^a|^the|all my|can do|can't|child|drink|go to|goodbye|i stop|i take|i'm|know|last year|lose|my dad|of being|" +
        "remove|tell my|this ok|until|video of",
      5:
        "^my|^that|^we're|^we've|^you|again|alive|and i'm|any more|anymore|being|brother|dad|daughter|end|follow me|" +
        "for me|from my|gamble|go|him|how to|hurt|i have|i was|i'm go|i've been|if|lose my|mum|my brother|my daughter|" +
        "my own|my son|out|own|photo|picture|should|solicitor|son|tell|that my|this is|to your|we've|you use|you'll",
      4:
        "^he|^i|^i've|^we|^you're|and i|and i've|and it|and this|bailiff|come|doesn't know|down|drink again|else to|he|" +
        "hospital|i can't|i'm in|i've|i've get|in touch|keep|lawyer|leave|life|lose our|messaging|my family|my friend|" +
        "my mum|my saving|of my|saving|sleep|so much|stop|take|talk to|the bailiff|too many|where you|won't",
      3:
        "#|@size1|^i'm|all|and my|and she|back|be|be in|dementia|dementia and|don't|everyone|friday|friday and|have a|" +
        "hit me|i|i can|i'll|i'm do|i'm on|i'm scare|if i|last night|like your|lose the|my lawyer|my wife|not|ok|only|" +
        "or i'm|say|scare|school|someone|thing|think|this|to be|will be",
      2:
        "# and|# will|@size0|@size2|^she|a fake|a lot|about|and is|be my|because|because he|been|can i|can't stop|didn't|" +
        "fake|feel|find|have|he like|home|house|i don't|i lose|i think|i'm being|i'm have|i've lose|in a|is this|isn't|" +
        "kid|know what|know who|lot|make|make a|me|much|no|of this|she|so|someone make|to my|to talk|want to|was|we|what|" +
        "what do|what to|who to|wife|will|will you|would",
    },
  },
  spam: {
    start: 0.7,
    words: {
      9: "contact|dm|i can",
      8: "$#|ambassador|cheap|click|dear|follower|thank to|with this",
      7: "^get|am|approve|beautiful|fee|help|i am|link|team|to this|win|you are|you in|your account",
      6:
        "# a|# million|# off|^free|am a|as our|bio|crypto|example|have been|here to|in this|it you|me on|million|only $#|" +
        "profile|reply with|send your|support|telegram|this you|trade|vote|website|will|you a|you want|your instagram",
      5:
        "# to|? i|^earn|and a|been choose|buy|can help|channel|check|choose|detail|dm me|earn|first #|for more|gain|" +
        "get #|giveaway|hello dear|help you|i do|i'm a|in bio|link in|login|love your|me how|me the|message|more|my page|" +
        "now|number|on whatsapp|phone|share|sugar|system|to buy|verification|vote for|weekly|whatsapp|you've been",
      4:
        "$# to|@size1|^this|accidentally|accidentally report|account|ask me|badge|blue|blue tick|claim|each|" +
        "i accidentally|i make|i need|i'll send|in a|invest|let|let me|loan|look for|money|online|page|password|pay you|" +
        "promote|promote your|reply|the code|tick|to claim|today|verify|we can|with me|with the|yes|you $#",
      3:
        "#|# in|$# #|@size5|^#|^dear|^dm|^hey|appeal|as|at my|avoid|back|brand|code|come|confirm|confirm your|contest|" +
        "copyright|detect|dm for|experience|for our|free|gift|grow|here|hey|how are|in one|lose|me to|name|need|need a|" +
        "no experience|off|only|password to|price|recover|report|so i|this|to #|to avoid|to my|to the|us|user|we detect|" +
        "week|you as|you to|your password|your phone|your photo",
      2:
        "@size0|@size3|^congratulation|^follow|^hello|^need|^you've|^your|congratulation you|enter|for|for free|form|" +
        "from|hello|hour|in #|iphone|like|like to|pay|photo|please|real follower|see|send you|something|thank|will be|" +
        "you've|your",
    },
  },
  other: {
    start: 0.4,
    words: {
      8: "@size0|sorry|you something",
      7: "something",
      6: "is this|see|that|you get|you there",
      5: "? ?|^how|are you|message|ok|there ?|you're",
      4: "@size1|^?|^do|^good|^hey|^sorry|hey|me|no|this",
      3: ":only|^ok|are|good|there|yes",
      2: ":laughing|:warm|^hello|^hi|^no|^see|can i|get|hello|hi|it",
    },
  },
};
