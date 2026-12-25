import type { Lines } from "../manner";

/** Replies to things that happened to people, to jokes, and to people who brought a friend. */

/**
 * It went badly. What happened comes first, and nobody gets a lesson.
 * {wish}: "to disappear". {lost}: "the deposit". {whoElse}: "the client".
 */
export const BAD_NEWS: Lines = {
  dry: [
    "Oh no. I'd have wanted {wish} too. How did you leave it with {whoElse}?",
    "Oof. Not {lost}.",
    "Still {feeling} is allowed. I'd be the same.",
    "Oh no. {whoElseDid}.",
    "Oof. I'm sorry, that's a whole bad day in one comment.",
    "That one hurts to read. Is it still stinging?",
    "I read that through my fingers. Are you all right?",
  ],
  brisk: [
    "Ouch. Not {lost}.",
    "No. I'd have wanted {wish} as well. What did {whoElse} say?",
    "Still {feeling}? Fair. I would be.",
    "That's rough. How did {whoElse} take it?",
    "Ouch. That'll be funny one day. Not today.",
    "Oh, that's a bad one. You all right?",
    "Rotten luck. I'm sorry.",
  ],
  chatty: [
    "Oh no, not {lost}. I'm so sorry.",
    "Oh no, I felt that. I'd have wanted {wish} too. Was {whoElse} okay about it?",
    "Honestly I'd still be {feeling} too.",
    "Oh no, how was {whoElse} about it?",
    "Oh no, I'm so sorry, that's horrible.",
    "Oh that's awful, are you okay?",
    "My heart sank reading that. I'm sorry.",
  ],
  formal: [
    "I am so sorry. I would have wanted {wish} too. How were things with {whoElse} afterwards?",
    "Anyone would have wanted {wish}. I do hope {whoElse} was kind about it.",
    "I am sorry to hear about {lost}.",
    "How upsetting, and to lose {lost} as well.",
    "It is quite understandable to still be {feeling}.",
    "That sounds very uncomfortable. How are things with {whoElse} now?",
    "I am sorry that happened to you. {signOff}",
    "What a difficult thing to go through. I hope it is behind you now.",
    "That must have been a hard day. Thank you for telling me about it.",
  ],
  plain: [
    "Oh no, I'm sorry. I'd have wanted {wish} too. How did it go with {whoElse}?",
    "I'm sorry about {lost}.",
    "I'd still be {feeling} too.",
    "That sounds awful. How are things with {whoElse} now?",
    "I'm so sorry, that sounds horrible.",
    "That's a rough one. I hope it's better now.",
    "Oh no. Are you okay?",
  ],
};

/** {news}: "Your kids actually ate it". */
export const GOOD_NEWS_LINES: Lines = {
  dry: [
    "{news}. That's the only review I need.",
    "{news}. I'm taking some of the credit.",
    "{news}. Frame this one.",
    "That's the best thing in these comments.",
    "Well, now I'm smiling at my phone like an idiot.",
  ],
  brisk: ["{news}. Job done.", "{news}. Told you.", "{news}? Good. Do it again.", "That's what I like to hear.", "Good. You did that, not me."],
  chatty: [
    "{news}! I'm so happy for you.",
    "Aw. {news}. I love that.",
    "Okay, this is the best news. {news}.",
    "Oh I love this so much.",
    "That's made me so happy, well done you.",
  ],
  formal: [
    "{news}. I am delighted for you.",
    "I am so pleased to hear that. You should be proud.",
    "How wonderful. {news}.",
    "Thank you for telling me. That is very good news.",
  ],
  plain: ["{news}. I'm really happy for you.", "That's great news, well done.", "I'm so pleased for you.", "That's really good to hear."],
};

/** {relative}: "your nan". {she}: "she". */
export const FAMILY_MEMORY: Lines = {
  dry: ["{relative} was doing it long before the rest of us.", "{relative} sounds like my kind of person.", "I'd have liked {relative}.", "{relative} had it worked out."],
  brisk: ["Smart {woman}, {relative}.", "{relative} knew.", "{relative} got there first.", "I'd listen to {relative} over me."],
  chatty: ["Aw, I love that. {relative} knew what {she} was doing.", "Oh that's lovely. {relative} sounds great.", "I can picture it. {relative} had the right idea."],
  formal: ["What a lovely thing to remember about {relative}.", "Thank you for telling me about {relative}. That made me smile.", "{relative} clearly knew a good thing."],
  plain: ["I love that about {relative}.", "That's a lovely memory, thank you for sharing it.", "{relative} knew what {she} was doing."],
};

/** The same, for someone who still does it: "my mum swears by a sherry". */
export const FAMILY_NOW: Lines = {
  dry: ["Never argue with {relative}.", "{relative} sounds like my kind of person.", "I'm on whatever side {relative} is on."],
  brisk: ["Don't argue with {relative}.", "{relative} knows.", "I'd listen to {relative} over me."],
  chatty: ["Ha, I love {relative} already.", "Aw, tell {relative} I said hi.", "Honestly {relative} sounds great."],
  formal: ["I would not dare disagree with {relative}.", "{relative} sounds like very good company.", "Please give {relative} my regards."],
  plain: ["{relative} sounds great.", "I wouldn't argue with {relative}.", "Tell {relative} hello from me."],
};

/** {since}: "1998". */
export const LONG_SERVICE: Lines = {
  dry: ["Since {since}. It's earned a rest.", "Since {since}? It has seniority.", "It should have its own pension by now."],
  brisk: ["Since {since}. That's a proper one.", "{since}. It's seen some things.", "Don't you dare replace it."],
  chatty: ["Since {since}?! That's amazing.", "Oh wow, don't ever get rid of it.", "It's basically family by now."],
  formal: ["Since {since}. That is remarkable.", "You have clearly looked after it well.", "How good to hear of something that has lasted."],
  plain: ["Since {since}? That's impressive.", "You've looked after it well.", "Good to hear it's still going."],
};

/** Something big and unfinished: they handed in their notice, they booked it. */
export const BIG_MOMENT: Lines = {
  dry: ["That's a big thing to put in a comment. How are you feeling?", "And you're here? Go and sit down for a minute.", "I need the next part of this."],
  brisk: ["Big day. How do you feel?", "Right. What's the plan?", "Good or terrifying? Both?"],
  chatty: ["Oh wow, how are you feeling about it?", "That's huge! Are you okay?", "I want to hear everything."],
  formal: ["That is a considerable step. How are you feeling about it?", "I hope it turns out to be the right one. How has it been since?", "Thank you for telling me. I wish you well with it."],
  plain: ["That's a big step. How are you feeling about it?", "I hope it goes well for you.", "How has it been since?"],
};

/** It isn't over yet: they've sent the email, they start on Monday. */
export const UNFINISHED_STORY: Lines = {
  dry: ["And? I need the next part.", "Report back. I'm invested now.", "You can't leave it there."],
  brisk: ["And? Then what?", "Good. How did it go?", "Come back and tell me."],
  chatty: ["Wait, tell me how it went.", "Okay, I need to know what happens next.", "Ooh, keep me posted."],
  formal: ["I would love to know how it turns out.", "I hope it goes well. Do let me know.", "Thank you for telling me. How has it been since?"],
  plain: ["How did it go in the end?", "I hope it goes well.", "Let me know how it turns out."],
};

/** {howLong}: "two years". */
export const THEIR_STORY: Lines = {
  dry: ["{howLong}? You've earned the right to be smug.", "This is better than the reel.", "I'd have watched that as a series.", "Now I want the long version."],
  brisk: ["{howLong}? That's commitment.", "Now that's a story.", "That beats mine.", "You should've filmed that."],
  chatty: ["{howLong}! Okay, I'm impressed.", "I love that you did that.", "Okay, that's such a good story.", "I can picture the whole thing."],
  formal: ["{howLong} is a long time. I hope it feels worthwhile.", "Thank you for telling me that.", "I enjoyed reading that.", "That is good of you to share."],
  plain: ["{howLong} is a long time. Good for you.", "Thanks for telling me that.", "I enjoyed reading that.", "I love that."],
};

/** {joke}: "the blazer", from a line in the reel. */
export const LAUGHED_AT_A_LINE: Lines = {
  dry: ["{joke} has asked for a raise.", "I stand by {joke}.", "{joke} was the only serious part.", "Nobody ever asks how {joke} feels."],
  brisk: ["Respect {joke}.", "Don't laugh at {joke}.", "{joke} deserved better.", "{joke} heard that."],
  chatty: ["Honestly {joke} had it coming.", "I can't stop thinking about {joke} either.", "I'm so glad someone else noticed {joke}."],
  formal: ["I am glad {joke} made you laugh.", "{joke} will be pleased to hear it.", "I did hope somebody would notice {joke}."],
  plain: ["Glad {joke} got a laugh.", "Ha, {joke} was worth it, then.", "{joke} had to be said."],
};

/** {mine}: "your laptop". */
export const LAUGHED_AT_THEMSELVES: Lines = {
  dry: ["{mine} has a point.", "I'd listen to {mine}.", "{mine} and I would get along.", "Tell {mine} I'm on its side."],
  brisk: ["{mine} is right.", "Sounds like {mine} is in charge.", "Ask {mine} what's for dinner, then."],
  chatty: ["Not {mine} joining in.", "Give {mine} a raise.", "Ha, {mine} gets it."],
  formal: ["{mine} may well be right.", "My sympathies to {mine}.", "Please pass on my regards to {mine}."],
  plain: ["Ha, {mine} has a point.", "{mine} might be right.", "I think {mine} and I agree."],
};

export const CAUGHT: Lines = {
  dry: ["I saw nothing.", "Caught. I won't tell anyone.", "This is a safe place for that."],
  brisk: ["Caught you.", "I saw that.", "Carry on. I didn't see a thing."],
  chatty: ["Haha, caught in the act.", "No judgement here, promise.", "I'm not even surprised."],
  formal: ["Your secret is safe with me.", "I shall say nothing.", "Then I shall pretend not to have seen it."],
  plain: ["Ha, caught.", "Your secret's safe.", "I won't say a word."],
};

export const FELT_SEEN: Lines = {
  dry: ["Nothing personal. Slightly personal.", "I didn't use your name, did I?", "It was aimed at all of us."],
  brisk: ["Good. It was about you.", "If it fits, it fits.", "Sorry. Not very sorry."],
  chatty: ["If it helps, it was aimed at me too.", "Ha, sorry, I promise I wasn't watching you.", "We're all in this one together."],
  formal: ["I promise it was said with affection.", "You are in very good company.", "It was not aimed at you alone."],
  plain: ["Not aimed at you, promise.", "Ha, you're not the only one.", "It gets a lot of us."],
};

export const ANY_JOKE: Lines = {
  dry: [
    "This comment is better than the reel.",
    "I'm stealing this.",
    "I laughed, and I don't give those out.",
    "Put that on a T-shirt.",
    "No comeback. Well done.",
    "You win this one.",
    "Someone get this person a microphone.",
  ],
  brisk: [
    "Right, who let you in?",
    "Stealing that.",
    "Go on, that's a good one.",
    "I'm not laughing. You're laughing.",
    "Behave.",
    "Very good. Back to work.",
    "How long have you been waiting to say that?",
  ],
  chatty: [
    "Okay, this got me.",
    "Haha, I'm stealing that.",
    "Stop, I just snorted.",
    "I read that in your voice and I don't even know your voice.",
    "You're too funny.",
    "Not me reading this out loud.",
    "Can't breathe, thank you.",
  ],
  formal: [
    "That made me laugh. Thank you.",
    "I may have to borrow that.",
    "You have a gift for this.",
    "Very good indeed.",
    "This deserves a wider audience.",
    "My compliments on that one.",
    "It is hard to follow that.",
    "Now I shall never see it any other way.",
    "Well played.",
  ],
  plain: [
    "Ha, that's a good one.",
    "This made me laugh.",
    "Okay, that's funny.",
    "I wasn't expecting that.",
    "Now I'm laughing too.",
    "You win the comments today.",
    "That got me.",
    "Might be my favourite comment.",
    "Good one.",
  ],
};

/** {friend}: "@tomas.demo". {when}: "on Monday". */
export const BROUGHT_A_FRIEND: Lines = {
  dry: [
    "Hi both. Good luck {when}.",
    "{friend}, I'm sorry you had to find out this way.",
    "Hello to you both. One of you is clearly in trouble.",
    "Hi both. {friend}, you've been summoned.",
  ],
  brisk: ["Right, {friend}, you're up.", "{friend}, no excuses now.", "Hello both. Get on with it, then.", "Both of you. {whenCapital}. Go."],
  chatty: ["Aw, hi you two. Good luck {when}.", "Hi both! {friend}, you've got a good one there.", "Hello you two, this has made me smile.", "Hiya {friend}, welcome to the chaos."],
  formal: ["Good luck to you both {when}.", "Hello, {friend}. It sounds as though someone was thinking of you.", "How nice to see you both here.", "Hello to you both. I hope it is useful, {friend}."],
  plain: ["Good luck {when}, both of you.", "Hi both. Hope this helps, {friend}.", "Hello, {friend}. Good to have you both here."],
};

/** The tag was a question: "should we do this one tonight?" */
export const ASKED_A_FRIEND: Lines = {
  dry: ["I vote yes. {friend}, your move.", "Hi both. For what it's worth, yes.", "{friend}, I'd say yes. I'm biased."],
  brisk: ["Yes. Do it. {friend}, say yes.", "{friend}, the answer's yes.", "Stop asking each other and do it."],
  chatty: ["Yes, do it, both of you.", "Hi you two. {friend}, please say yes.", "I'm voting yes from over here."],
  formal: ["I would say yes, if my vote counts. Hello to you both.", "{friend}, I hope you will say yes.", "Hello to you both. I do hope you try it."],
  plain: ["I'd say yes. Hi both.", "{friend}, I hope you say yes.", "Hello both. Let me know what you decide."],
};

/** More than one friend. */
export const BROUGHT_EVERYONE: Lines = {
  dry: ["Hello, everyone. I see we have a committee.", "Hi all. Who's in charge here?", "The whole group? I'm honoured. And nervous."],
  brisk: ["All of you. No excuses.", "Hello, you lot. In you come.", "Right, everyone, pay attention."],
  chatty: ["Hi all of you, this is lovely.", "Hello everyone! Come in, come in.", "Oh good, you brought people."],
  formal: ["Hello to all of you.", "How nice to see you all here.", "Welcome, everyone. I hope it is useful."],
  plain: ["Hi all, good to have you here.", "Hello, everyone.", "Good to see you all. Hope it helps."],
};

/* ---------------------------- Everything else -------------------------- */

/** {from}: "Lagos". */
export const HELLO_FROM: Lines = {
  dry: ["Hello, {from}. Thanks for making the trip.", "Hi, {from}. Tell everyone there hello from me.", "Hi, {from}. Come in."],
  brisk: ["{from}. Welcome.", "Hello, {from}.", "Good to have {from} in the room."],
  chatty: ["Hi, {from}! So good to have you here.", "Oh hello, {from}.", "Aw, a big hello to {from}."],
  formal: ["Hello to {from}. How lovely to have you here.", "Good to hear from {from}.", "A warm hello to {from}."],
  plain: ["Hello, {from}. Good to have you here.", "Thanks for saying hi from {from}.", "Welcome, {from}.", "I like that this made it to {from}."],
};

/** "First." {place}: "First". */
export const CAME_FIRST: Lines = {
  dry: ["{place}. The prize is nothing, sorry.", "{place}? Do you ever sleep?", "Your medal is in the post."],
  brisk: ["{place}. Gold star.", "{place}. Quick hands.", "Somebody had to be."],
  chatty: ["{place}! You're quick.", "Ha, look at you go.", "Were you just sitting there waiting?"],
  formal: ["{place}. That was very prompt of you.", "You are quick.", "Good to see you here so early."],
  plain: ["{place}. You're quick.", "Hello, and well spotted.", "That was fast."],
};

export const SAID_HELLO: Lines = {
  dry: ["Hello. Come in, mind the mess.", "Hi. What brings you here?", "Hello, you."],
  brisk: ["Hello. In you come.", "Hi. What are you after?", "Morning, evening, whichever it is."],
  chatty: ["Hiya! Lovely to see you here.", "Oh hello.", "Hi hi, how are you?"],
  formal: ["Hello, and welcome.", "Hello. It is good to see you here.", "Good to hear from you."],
  plain: ["Hello, good to see you here.", "Hi there.", "Hello. How are you?"],
};

/** "Hmm", a thinking face, a lone question mark. */
export const THINKING_ABOUT_IT: Lines = {
  dry: ["Go on, say it.", "That's a loaded one. What are you thinking?", "I can hear the but coming."],
  brisk: ["Out with it.", "Go on, then.", "Say what you're thinking."],
  chatty: ["Ooh, what are you thinking?", "Go on, I want to know.", "That sounds like there's more to it."],
  formal: ["Do say what you are thinking.", "I would be glad to hear your thoughts.", "Is there something I could make clearer?"],
  plain: ["What are you thinking?", "Go on, I'd like to know.", "Is there anything I can clear up?"],
};

export const LEAVING_A_MARKER: Lines = {
  dry: ["See you when you get back.", "Smart. This is your bookmark now.", "Noted. I'll keep it warm for you."],
  brisk: ["Good. Come back and do it.", "Marked. Don't be long.", "See you later, then."],
  chatty: ["Haha, see you when you're back.", "Good plan. Just don't forget to come back.", "It'll be here waiting for you."],
  formal: ["It will be here when you need it.", "I look forward to seeing you back here.", "A sensible idea."],
  plain: ["Good idea. See you when you're back.", "It'll be here.", "Hope you find it again."],
};

/** For a comment that could be meant two ways. True to either. */
export const EITHER_READING: Lines = {
  dry: ["Go on, I'm listening.", "There's a story in there. Let's have it.", "There's more to that. Go on."],
  brisk: ["Go on.", "Say more.", "I'm listening."],
  chatty: ["Ooh, tell me more.", "Wait, say more about that.", "Okay, I'm listening."],
  formal: ["Do tell me more.", "I would be glad to hear more about that.", "What made you think of it?"],
  plain: ["Tell me more.", "I'd like to hear more about that.", "What makes you say that?"],
};
