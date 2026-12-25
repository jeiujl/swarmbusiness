import type { Lines } from "../manner";

/** Replies to requests and to questions. {slot} is the gap only the creator can fill. */

/* ---------------------------- Requests --------------------------------- */

/** {wanted}: "landlord horror stories". A yes without a date. */
export const WANTS_A_POST: Lines = {
  dry: [
    "{wanted}. What could go wrong. It's on the list, no date attached.",
    "{wanted}. Noted, and I make no promises about when.",
    "I like how you think. {wanted} is on the list.",
    "Maybe. What would you want to know first?",
    "It's on the list. Dates and I don't get on.",
  ],
  brisk: [
    "{wanted}. Good shout. It's on the list.",
    "On the list. No promises on when.",
    "Could do. What's the bit you're stuck on?",
    "Fine. {wanted}. Don't ask me when.",
    "Good idea. I'm having it.",
  ],
  chatty: [
    "Ooh, {wanted}. That's going on the list, just don't ask me when.",
    "I love this idea. No idea when, but it's on the list.",
    "Ooh, maybe. What would you want in it?",
    "Yes to {wanted}. I'll add it, I just can't say when.",
  ],
  formal: [
    "Thank you for the suggestion. {wanted} would be worth doing properly.",
    "I have added {wanted} to my list, although I cannot say when I will get to it.",
    "A good idea. I would want to give {wanted} the time it needs.",
    "That is a good idea, and I have noted it down. I cannot promise when.",
    "Perhaps. What would you most like me to cover?",
  ],
  plain: [
    "Good idea: {wanted}. It's on my list, though I can't say when.",
    "Noted. I can't promise a date, but it's on the list.",
    "Maybe. What would help you most?",
    "I'll add {wanted} to the list. No date yet.",
  ],
};

/** {part}: "part two". */
export const WANTS_PART_TWO: Lines = {
  dry: ["{part}. You're assuming there's more in here.", "Greedy. I respect it.", "It's on the list, right under the last one."],
  brisk: ["Patience.", "One thing at a time. But noted.", "{part}. Fine. Don't ask me when."],
  chatty: ["Ha, okay, {part} is going on the list.", "Oh, you want more? That's so nice.", "Maybe! What did this one leave out?"],
  formal: ["I will add {part} to my list, although I cannot say when.", "I am glad you would like more. What did I leave out?", "Perhaps. Is there anything you would like me to spend longer on?"],
  plain: ["{part} is on the list. No date yet.", "Glad you want more. What should it cover?", "Maybe. What was missing from this one?"],
};

export const WANTS_MORE: Lines = {
  dry: ["More of the same. My favourite kind of feedback.", "Noted. I'll try to be this useful twice.", "Careful, I'll take that as permission."],
  brisk: ["More. Got it.", "Noted. Which bit do you want more of?", "Good. I wasn't going to stop."],
  chatty: ["Aw good, that's nice to know.", "Ooh, okay. Anything in particular?", "Yes, let's. What should be next?"],
  formal: ["I am glad they are useful. Is there anything in particular you would like?", "Thank you. That is helpful to know.", "Gladly. Do tell me what you would like to see."],
  plain: ["Good to know. Anything in particular?", "Noted, thank you.", "Happy to. What would you like more of?"],
};

/** {stuff}: "the recipe". {answer} is the method from the reel, when it's in there. */
export const WANTS_THE_THING: Lines = {
  dry: ["{answer}", "{stuff} is {slot}. Look after it.", "You'll find {stuff} {slot}.", "{slot}. Tell it I sent you."],
  brisk: ["{answer} {landing}", "{answer}", "{stuff}: {slot}.", "You'll find it {slot}. Go."],
  chatty: ["Here you go. {answer}", "{stuff} is {slot}. Shout if you can't find it.", "You'll find it {slot}, I hope it helps.", "Here: {slot}."],
  formal: ["{answer}", "You will find {stuff} {slot}.", "{stuff} is {slot}. I hope it is useful.", "It is {slot}. Do let me know if anything is unclear."],
  plain: ["{answer}", "{stuff} is {slot}.", "You can find {stuff} {slot}.", "It's {slot}."],
};

/** {access}: "subtitles". */
export const WANTS_TO_GET_IN: Lines = {
  dry: ["Fair ask. That should've been there already.", "Consider me told.", "You're right. I'll try to remember, and nag me if I don't."],
  brisk: ["Fair. {access}. Got it.", "Good point. I'll sort it.", "You're right. Noted."],
  chatty: ["Ah yes, sorry, that should be there already.", "Good point, I'll try to do that from now on.", "Oh, of course. Sorry about that."],
  formal: ["That is a reasonable request, and I am sorry it was missing.", "Thank you for telling me. I will do my best to include that.", "You are quite right."],
  plain: ["Fair ask, sorry about that.", "Good point, thank you. I'll try to include that.", "You're right, that would help."],
};

/* ---------------------------- Questions the reel answers --------------- */

/** {answer} is a full sentence in the creator's own words. */
export const ANSWERED: Lines = {
  dry: ["{answer}", "{answer} It's in there, but it goes by fast.", "{answer} That's the whole trick.", "Good, someone's taking notes. {answer}"],
  brisk: ["{answer} {landing}", "{answer}", "{answer} That's it.", "Pay attention at the back. {answer}"],
  chatty: ["{answer}", "{answer} Tell me how it goes.", "So, {answerLower}", "Easy to miss, it goes by quickly. {answer}"],
  formal: ["{answer}", "{answer} I hope that helps.", "To put it simply: {answerLower}", "{answer} Do ask if anything is unclear."],
  plain: ["{answer}", "{answer} Hope that helps.", "It goes by quickly in the video. {answer}"],
};

/* ---------------------------- Questions only they can answer ----------- */

/**
 * Said after the answer, about how they asked. {doing}: "paste a whole client
 * call into it". {advice}: what the reel says to do about exactly that.
 */
export const ASKED_FIRST: Lines = {
  dry: ["And good instinct: {adviceLower}", "And good instinct, asking before you {doing}."],
  brisk: ["Smart to ask. {advice}", "Smart, asking before you {doing}."],
  chatty: ["Good call asking first. {advice}", "Good call asking before you {doing}."],
  formal: ["You are wise to ask first. {advice}", "It is wise to ask before you {doing}."],
  plain: ["Good idea to ask first. {advice}", "Good idea to ask before you {doing}."],
};

export const EITHER_WAY: Lines = {
  dry: ["Either way, {adviceLower}"],
  brisk: ["Either way, {adviceLower}"],
  chatty: ["Whatever you do, {adviceLower}"],
  formal: ["Either way, {adviceLower}"],
  plain: ["Either way, {adviceLower}"],
};

export const CALLED_IT_DUMB: Lines = {
  dry: ["Not a dumb question, by the way."],
  brisk: ["Not dumb. Nobody's born knowing it."],
  chatty: ["And it's not a dumb question at all."],
  formal: ["It is not a foolish question in the least."],
  plain: ["It's not a dumb question at all."],
};

export const HOPED_NOT_TO_PRY: Lines = {
  dry: ["I don't mind you asking."],
  brisk: ["Ask away."],
  chatty: ["Don't mind at all."],
  formal: ["I do not mind you asking."],
  plain: ["I don't mind you asking."],
};

export const ASKED_LOUDLY: Lines = {
  dry: ["I felt the capitals."],
  brisk: ["I heard you the first time."],
  chatty: ["I can feel the panic from here."],
  formal: ["I hope that helps."],
  plain: ["Hope that helps."],
};

export const ASKED_NICELY: Lines = {
  dry: ["And thank you."],
  brisk: ["And cheers."],
  chatty: ["And thank you, that's so nice."],
  formal: ["And thank you for the kind words."],
  plain: ["And thank you."],
};

/** The reel was where they looked for it. */
export const LEFT_IT_OUT: Lines = {
  dry: ["I should've said that in the reel."],
  brisk: ["Should've said."],
  chatty: ["Sorry, I should've said."],
  formal: ["I ought to have said so in the video."],
  plain: ["Sorry, I should have said."],
};

/** Names of things. {it}: "It's", "They were". {noun}: "app". {touch}: one of the lines above. */
export const NAMES_IT: Lines = {
  dry: ["{it} {slot}. {touch}", "{slot}. {touch2}", "{it} {slot}. {tool} did most of the work.", "{the} {is} {slot}.", "That'd be {slot}.", "{slot}. Now you know all my secrets."],
  brisk: ["{slot}. {touch}", "{the}: {slot}.", "{it} {slot}. {touch2}", "{it} {slot}. You're welcome.", "Easy one. {slot}.", "{slot}. Write that down."],
  chatty: ["{it} {slot}. {touch}", "{slot}. {touch2}", "{the} {is} {slot}, thank you for asking.", "So {the} {is} {slot}.", "Oh, {it} {slot}.", "{slot}! I'm so glad you asked."],
  formal: ["{it} {slot}. {touch}", "{the} {is} {slot}.", "{it} {slot}. {touch2}", "That would be {slot}.", "I am glad you asked. {it} {slot}."],
  plain: ["{it} {slot}. {touch}", "{the} {is} {slot}.", "{slot}. {touch2}", "That would be {slot}.", "{slot}. Thanks for asking."],
};

/** Where something is from. {thing}: "the jumper". */
export const SAYS_WHERE: Lines = {
  dry: ["{fromIt} from {slot}. {touch}", "{slot}. Don't all rush.", "{thing} {is} from {slot}.", "Try {slot}. Leave some for the rest of us."],
  brisk: ["{slot}. {touch}", "{thing}: {slot}.", "{fromIt} from {slot}. Off you go.", "Try {slot} first."],
  chatty: ["{fromIt} from {slot}. {touch}", "{slot}. {touch2}", "{thing} {is} from {slot}.", "Ooh, have a look at {slot}.", "{slot}, go and treat yourself."],
  formal: ["{fromIt} from {slot}. {touch}", "{thing} {is} from {slot}.", "The answer is {slot}.", "You could try {slot}, if you would like one too."],
  plain: ["{fromIt} from {slot}. {touch}", "{thing} {is} from {slot}.", "{slot}. {touch2}", "Have a look at {slot}.", "{fromIt} from {slot}, if you want one too."],
};

export const SAYS_COST: Lines = {
  dry: ["{it} {slot}. {touch}", "{slot}. Don't tell my bank.", "{it} {slot}. {touch2}", "The damage: {slot}."],
  brisk: ["{slot}. {touch}", "{it} {slot}. Shop around.", "{slot}. That's the damage."],
  chatty: ["{it} {slot}. {touch}", "So, {slot}.", "{it} {slot}, if that helps.", "Ooh, {slot} last time I looked."],
  formal: ["{it} {slot}. {touch}", "The answer is {slot}.", "{it} {slot}. {touch2}", "I believe {it} {slot}, but do check before you buy.", "{slot}, when I last looked."],
  plain: ["{it} {slot}. {touch}", "{it} {slot}, if that helps.", "{slot}. {touch2}", "{slot} last time I looked, so check first.", "I think {it} {slot}."],
};

/** How long, how hot, how often, how many. */
export const SAYS_HOW_MUCH: Lines = {
  dry: ["{slot}. {touch}", "Give or take, {slot}.", "{slot}. Nobody's timing you.", "Let's call it {slot}, and adjust from there."],
  brisk: ["{slot}. {touch}", "{slot}. No more, no less.", "I'd say {slot}.", "Start with {slot}, then see."],
  chatty: ["I'd say {slot}, give or take.", "So, {slot}. {touch}", "Usually {slot}.", "I go with {slot}, but see how you get on."],
  formal: ["I would say {slot}. {touch}", "As a guide, {slot}.", "{slot}. {touch2}", "I would suggest {slot} to begin with.", "It does vary a little, but {slot} is a good place to begin."],
  plain: ["I'd say {slot}. {touch}", "Usually {slot}.", "{slot}. {touch2}", "I'd start with {slot} and see how it goes.", "It varies a bit, but {slot} is a good place to start."],
};

/** Yes or no. {part}: "on wool". */
export const SAYS_IF: Lines = {
  dry: ["{part}? {slot}. {touch}", "Honest answer: {slot}.", "{slot}. {touch2}", "Good thing to ask out loud. {slot}.", "Far as I know, {slot}. I'd start small, to be safe."],
  brisk: ["{part}? {slot}.", "{slot}. {touch}", "Short answer: {slot}.", "{slot}. That's all I know.", "Best I can tell you: {slot}."],
  chatty: ["{part}? {slot}. {touch}", "So, {slot}.", "{slot}. {touch2}", "Let me think. {slot}.", "As far as I know, {slot}, but tell me if I'm wrong."],
  formal: ["The short answer is this: {slot}.", "{slot}. {touch}", "Let me answer that properly: {slot}.", "It is worth asking. {slot}.", "As far as I know, {slot}.", "My understanding is this: {slot}.", "That is a sensible thing to check. {slot}."],
  plain: ["{part}? {slot}.", "Short answer: {slot}.", "{slot}. {touch}", "Good thing to check. {slot}.", "As far as I know, {slot}.", "I think {slot}, but check if it really matters.", "From what I know, {slot}."],
};

/** Yes or no, about the creator: "do you ever get nervous". */
export const SAYS_IF_THEY_DO: Lines = {
  dry: ["Honest answer: {slot}. {touch}", "{slot}. There, now you know.", "{slot}. Please don't look into it any further.", "Honest answer: {slot}.", "Let's just say {slot}."],
  brisk: ["Short answer: {slot}. {touch}", "{slot}. Next question.", "Straight answer: {slot}.", "{slot}. You?"],
  chatty: ["Honestly, {slot}. {touch}", "Ha, okay: {slot}.", "{slot}. What about you?", "So, truthfully, {slot}."],
  formal: ["The honest answer is this: {slot}. {touch}", "{slot}. Thank you for asking.", "If I am honest, {slot}.", "I am happy to tell you. {slot}."],
  plain: ["Honestly, {slot}. {touch}", "{slot}. What about you?", "Short answer: {slot}.", "Happy to say: {slot}."],
};

export const SAYS_WHICH: Lines = {
  dry: ["{slot}. I will not be taking questions.", "For me, {slot}. {touch}", "{slot}, and it's not close.", "If you're making me choose, {slot}."],
  brisk: ["{slot}. Every time.", "{slot}. {touch}", "Easy. {slot}.", "No contest: {slot}."],
  chatty: ["For me, {slot}. {touch}", "{slot}, always.", "Ooh, {slot}.", "Don't make me choose! Okay, {slot}."],
  formal: ["For me, {slot}. {touch}", "I would choose {slot}.", "{slot}, if I had to pick.", "They both have their place, but my preference is {slot}."],
  plain: ["For me, {slot}. {touch}", "I'd go with {slot}.", "{slot}, usually.", "Both are fine, but if I had to choose, {slot}."],
};

/** Why, how, and everything that takes a sentence. */
export const EXPLAINS: Lines = {
  dry: ["Short version: {slot}. {touch}", "{slot}. {touch2}", "{slot}. That's the whole trick.", "I wish it were more exciting. {slot}."],
  brisk: ["{slot}. {touch}", "Simple. {slot}.", "{slot}. That's it.", "Right. {slot}."],
  chatty: ["So, {slot}. {touch}", "Honestly, {slot}.", "{slot}. Shout if that doesn't make sense.", "Okay, so basically {slot}."],
  formal: ["In short, {slot}. {touch}", "Let me answer that properly: {slot}.", "{slot}. I hope that makes sense.", "It is worth explaining. {slot}.", "Put simply, {slot}.", "Briefly, {slot}.", "A fair thing to wonder about. {slot}."],
  plain: ["The short answer: {slot}. {touch}", "{slot}. Hope that makes sense.", "In short, {slot}.", "Happy to explain. {slot}.", "It comes down to this: {slot}.", "The way I see it, {slot}."],
};

/** Should they buy it? {good} and {bad} are the creator's own verdict lines, {yes} and {no} their words for it. */
export const GIVES_A_VERDICT: Lines = {
  dry: [
    "Depends what you want it for. {good} {bad}",
    "{yes}: {goodPart}. {no}: {badPart}.",
    "{good} {bad} I'd decide from there.",
    "Honest answer: {slot}. {touch}",
    "{slot}. That's me being honest, not polite.",
    "If it were my money: {slot}.",
    "For now, {slot}. Ask me again in a month.",
  ],
  brisk: ["{good} {bad} You decide.", "{slot}. {touch}", "Straight answer: {slot}.", "{slot}. Keep your money until you're sure.", "Your call. Mine would be {slot}."],
  chatty: ["Honestly, it depends what you want it for. {good} {bad}", "Honestly? {slot}. {touch}", "If it were me, {slot}.", "For me, {slot}.", "Okay, my completely honest opinion: {slot}."],
  formal: ["It depends on what you need from it. {good} {bad}", "My honest view is {slot}. {touch}", "I would weigh it up slowly. {slot}.", "For most people, {slot}.", "I can only speak for myself: {slot}."],
  plain: ["It depends what you need. {good} {bad}", "My honest answer: {slot}. {touch}", "I'd say {slot}.", "For me, {slot}.", "I can only speak for myself: {slot}.", "Take your time deciding. {slot}."],
};

/** Theirs went wrong. {state}: "soggy", "purple". */
export const WORKS_OUT_WHY: Lines = {
  dry: ["{state} isn't the plan, no. My guess is {slot}.", "Annoying. My guess is {slot}.", "Usually that's {slot}. It gets everyone once."],
  brisk: ["{state} means one thing: {slot}.", "Most of the time? {slot}.", "Annoying. Usually {slot}."],
  chatty: ["Oh no, not {state}. I think it's {slot}.", "Ah, that's so annoying. It might be {slot}.", "Don't give up on it. I think {slot}."],
  formal: ["I am sorry it turned out {state}. The likely reason is {slot}.", "How frustrating. The usual cause is {slot}.", "I suspect the reason is {slot}."],
  plain: ["Sorry it went {state}. My best guess is {slot}.", "That's annoying. It's usually {slot}.", "It could be {slot}."],
};

/** About the creator, not the post. The second version keeps the answer private. */
export const KEEPS_IT_PERSONAL: Lines = {
  dry: ["{slot}. That's all you're getting.", "That one stays off the internet, sorry.", "{slot}. Next question."],
  brisk: ["{slot}. Next.", "Not telling. Nice try.", "{slot}. Why, who's asking?"],
  chatty: ["{slot}, since you asked.", "Ha, I'm keeping that one to myself.", "So, {slot}."],
  formal: ["{slot}. Thank you for asking.", "I prefer to keep that private, but thank you for asking.", "It is {slot}."],
  plain: ["{slot}.", "I'd rather keep that private, but thanks for asking.", "It's {slot}."],
};

/** "How??" with nothing after it. */
export const ASKS_WHICH_BIT: Lines = {
  dry: ["Which bit lost you? I'll try again with fewer jokes.", "That's a big question for one word. Which part?", "Narrow it down for me."],
  brisk: ["Which bit?", "Give me more than that. Which part?", "Ask me the whole question and I'll answer it."],
  chatty: ["Which bit? Happy to explain.", "Ooh, which part do you mean?", "Tell me which bit and I'll have a go."],
  formal: ["Which part shall I explain?", "I would be glad to help. What would you like to know?", "Could you tell me a little more?"],
  plain: ["Which bit do you mean?", "Happy to help. Which part?", "Tell me a bit more and I'll answer."],
};

/** Asked in a language these replies aren't written in. */
export const ANSWERS_IN_ENGLISH: Lines = {
  dry: ["Answering in English, sorry: {slot}.", "{slot}. Blame the translate button for anything odd."],
  brisk: ["In English, sorry: {slot}.", "{slot}. Hope the translate button's kind to me."],
  chatty: ["Sorry, I'll have to answer in English: {slot}.", "{slot}. I hope that translates okay."],
  formal: ["Forgive me for answering in English: {slot}.", "{slot}. I hope that comes across in translation."],
  plain: ["Sorry to answer in English: {slot}.", "{slot}. I hope that translates."],
};
