import type { Lines } from "../manner";

/**
 * Replies to people who disagree and people who complain. The first half grants
 * what is true, the second holds what the creator said. Nobody has to win.
 */

/* ---------------------------- Granting it ------------------------------ */

/** {run}: "six months". */
export const GRANTS_THEIR_RUN: Lines = {
  dry: ["{run} is a proper test."],
  brisk: ["{run}? Fair."],
  chatty: ["{run} is a long time, fair enough."],
  formal: ["{run} is a good length of time to judge by."],
  plain: ["{run} is a good test."],
};

/** {trade}: "a nurse". */
export const GRANTS_THEIR_TRADE: Lines = {
  dry: ["I'll take that from {trade}.", "{trade} would know."],
  brisk: ["Fair. I'd listen to {trade}.", "{trade} would know."],
  chatty: ["Okay, I'm not going to argue with {trade}.", "Well, {trade} would know."],
  formal: ["I would always listen to {trade} on this.", "{trade} would know better than most."],
  plain: ["That's fair, coming from {trade}.", "{trade} would know."],
};

/** {exception}: "clay soil". */
export const GRANTS_THE_EXCEPTION: Lines = {
  dry: ["Fair, {exception} changes things."],
  brisk: ["Fair. {exception} changes it."],
  chatty: ["That's true, {exception} makes a difference."],
  formal: ["You are right that {exception} makes a difference."],
  plain: ["Fair point, {exception} makes a difference."],
};

export const GRANTS_IT_IS_NOT_FOR_ALL: Lines = {
  dry: ["Fair. It's not for everyone, and I could've said so."],
  brisk: ["Fair. It won't suit everyone."],
  chatty: ["No, that's fair, it's not for everybody."],
  formal: ["That is a fair point. It will not suit everyone."],
  plain: ["That's fair, it's not for everyone."],
};

export const GRANTS_THE_QUESTION: Lines = {
  dry: ["Fair to ask."],
  brisk: ["Good. Ask."],
  chatty: ["That's fair to ask."],
  formal: ["It is right to ask."],
  plain: ["Fair question."],
};

export const GRANTS_ANYTHING: Lines = {
  dry: ["You might be right.", "I'll allow it.", "Fair enough."],
  brisk: ["Fair.", "Could be.", "All right, I'm listening."],
  chatty: ["No, that's fair.", "Okay, I hear you.", "You could be right."],
  formal: ["I understand why you would say that.", "That is a reasonable point.", "You may well be right."],
  plain: ["That's fair.", "I can see that.", "You could be right."],
};

/* ---------------------------- Holding it ------------------------------- */

/** {evidence}: something the creator did or saw, from the reel. */
export const HOLDS_WHAT_THEY_SAW: Lines = {
  dry: ["{grant} Mine went the other way: {evidenceLower}", "{grant2} {evidence} So I'm not changing my mind yet.", "I believe you. {evidence} We may both be right."],
  brisk: ["{grant} Here's mine: {evidenceLower}", "{evidence} That's what I've got. What did you do differently?", "{grant2} But {evidenceLower}"],
  chatty: ["{grant} For me it went differently though. {evidence}", "{evidence} But if yours behaves, don't touch it.", "{grant2} All I know is {evidenceLower}"],
  formal: ["{grant} What I found was different. {evidence}", "{evidence} I would be interested to know what you did differently.", "{grant2} My own experience was this: {evidenceLower}"],
  plain: ["{grant} For me it went differently. {evidence}", "{evidence} Maybe we both got lucky, or unlucky.", "{grant2} Here's what I saw: {evidenceLower}"],
};

/** {evidence}: something the creator says in the reel, without a test behind it. */
export const HOLDS_WHAT_THEY_SAID: Lines = {
  dry: ["{grant} I'm still going with this: {evidenceLower}", "{evidence} Try it once my way, then tell me I'm wrong.", "{grant2} {evidence} That's the hill I picked."],
  brisk: ["{evidence} Try it once, then shout at me.", "{grant} But {evidenceLower}", "{grant2} I'm not moving, though. {evidence}"],
  chatty: ["{grant} I'd still say it: {evidenceLower}", "{evidence} But you do yours however you like it.", "{grant2} Honestly I'd still try it once. {evidence}"],
  formal: ["{grant} My own view has not changed. {evidence}", "{evidence} I am glad to hear how others find it, though.", "{grant2} All the same, {evidenceLower}"],
  plain: ["{grant} I'd still say this: {evidenceLower}", "{evidence} But if yours works, stick with it.", "{grant2} That said, {evidenceLower}"],
};

/** Nothing in the reel answers them. */
export const HOLDS_LIGHTLY: Lines = {
  dry: ["{grant} I'm keeping my answer, but yours is in the minutes.", "{grant2} If it works for you, I'm not touching it.", "Then you've had better luck than me.", "I'd rather be corrected than wrong. Which bit would you change?"],
  brisk: ["{grant} You do yours, I'll do mine.", "{grant2} Which bit would you change?", "If yours works, don't touch it.", "Noted. I'm sticking with mine for now."],
  chatty: ["{grant} If it works for you, don't change a thing.", "{grant2} What do you do instead?", "Ooh, we disagree, I love that. Tell me more.", "Okay, now I want to see yours."],
  formal: ["{grant} I would be interested to hear how you do it.", "{grant2} Which part would you change?", "Thank you for putting it plainly. I will think about that.", "We may have to differ on this one, and that is quite all right.", "Point taken. I would like to know what you have found."],
  plain: ["{grant} If it works for you, stick with it.", "{grant2} What do you do instead?", "I'd like to hear more about how you do it.", "We can both be right on this one."],
};

/** Someone who does it for a living. The reply asks before it argues. */
export const ASKS_THE_EXPERT: Lines = {
  dry: ["{grant} Which bit would you change?", "{grant2} I'd rather be corrected than wrong, so go on."],
  brisk: ["{grant} Which bit's wrong?", "{grant2} Tell me what I should've said."],
  chatty: ["{grant} What would you do instead?", "{grant2} Go on, teach me."],
  formal: ["{grant} Which part would you put differently?", "{grant2} I would be grateful to hear what you would say instead."],
  plain: ["{grant} What would you change?", "{grant2} I'd like to know what you'd do instead."],
};

/** They want to know where it came from. {slot}: "[where you got this from]". */
export const SHOWS_THE_SOURCE: Lines = {
  dry: ["{grant} My source is me. {evidence}", "{grant} It's {slot}.", "Just my own test, nothing grander. {evidence}", "Here you go: {slot}."],
  brisk: ["{grant} {evidence} That's my source.", "It's {slot}.", "{slot}. Go and check me."],
  chatty: ["{grant} It's just what I found myself. {evidence}", "{grant} It's {slot}.", "Here you go: {slot}."],
  formal: ["{grant} I was speaking from my own experience. {evidence}", "{grant} The source is {slot}.", "I am happy to point you to it: {slot}."],
  plain: ["{grant} It's from my own experience. {evidence}", "{grant} It's {slot}.", "Here's where it's from: {slot}."],
};

/* ---------------------------- Complaints ------------------------------- */

export const TOO_FAST: Lines = {
  dry: ["Fair. I'll try leaving some gaps.", "Noted. The next one comes with breathing.", "{thanks} And fair. I'll slow down, starting with this comment."],
  brisk: ["Fair. I'll slow down. A bit.", "{thanks} And yes, slower. Got it.", "Which bit did you miss? I'll type it."],
  chatty: ["{thanks} And sorry, I'll take a breath.", "Ah, sorry. I'll slow down next time.", "Oh no, which bit did you miss?"],
  formal: ["{thanks} I will slow down.", "That is useful to know. I shall take my time.", "I am sorry it went by too quickly. Which part did you miss?"],
  plain: ["{thanks} I'll slow it down.", "Good to know. I'll go slower next time.", "Sorry about that. Was there a bit you missed?"],
};

export const TOO_SLOW: Lines = {
  dry: ["Fair. I'll get to it quicker.", "Noted. Less run-up next time.", "The short version: {gistLower}"],
  brisk: ["Fair. Quicker next time.", "Short version, then. {gist}", "Got it. Less waiting about."],
  chatty: ["Ah, sorry, I'll speed it up.", "Good to know, I'll get going quicker.", "Ha, fair. Here's the quick version: {gistLower}"],
  formal: ["Thank you. I will come to the point sooner.", "That is useful to know.", "In short, then: {gistLower}", "A fair point. I will pick up the pace.", "Noted. The next one will move along more quickly."],
  plain: ["Fair, I'll speed it up.", "Good to know, thank you.", "The short version: {gistLower}"],
};

/** {blocker}: "the music". {gist}: the point of the reel, for whoever missed it. */
export const COULD_NOT_HEAR: Lines = {
  dry: ["Sorry, {blocker} won that one. The gist: {gistLower}", "Fair. I'll turn {blocker} down.", "{thanks} {blocker} and I will have words."],
  brisk: ["Sorry about that. What I said was: {gistLower}", "Fair. Turning {blocker} down.", "Noted. {blocker} loses next time."],
  chatty: ["Oh no, sorry. The main bit was: {gistLower}", "Ah, sorry about {blocker}, I'll fix that.", "Good to know, thank you. I'll sort {blocker} out."],
  formal: ["I am sorry about that. In short: {gistLower}", "Thank you for telling me. I will see to {blocker}.", "That must have been frustrating. I will take more care with {blocker}."],
  plain: ["Sorry about {blocker}. The main point: {gistLower}", "Thanks for telling me. I'll fix {blocker}.", "Good to know. I'll check {blocker} next time."],
};

/** {blocker}: "the text", "the zooming". */
export const COULD_NOT_SEE: Lines = {
  dry: ["{thanks} {blocker} got above itself. I'll sort it.", "Fair. I'll fix {blocker} for the next one.", "You're right about {blocker}. Consider it told."],
  brisk: ["{thanks} {blocker}'s getting fixed.", "Fair. I'll sort {blocker}.", "You're right. {blocker} needs work."],
  chatty: ["{thanks} And sorry about {blocker}, I'll sort it.", "Ah, good spot. I'll fix {blocker}.", "Oh no, sorry. I'll look at {blocker}."],
  formal: ["{thanks} I will see to {blocker}.", "I am sorry about {blocker}. That is easily put right.", "You are quite right about {blocker}."],
  plain: ["{thanks} I'll fix {blocker}.", "Sorry about {blocker}. I'll sort it for the next one.", "Good spot. I'll look at {blocker}."],
};

/** "Get to the point." So here it is. */
export const WENT_ON_TOO_LONG: Lines = {
  dry: ["The short version, then: {gistLower}", "Fair. I'll cut the next one harder.", "This reply is me practising.", "Point taken. See, shorter already."],
  brisk: ["Short version: {gistLower}", "Fair. I'll cut it.", "Point taken. Quickly."],
  chatty: ["Ha, fair. The quick version: {gistLower}", "Sorry, I'll keep the next one shorter.", "Okay, okay. Shorter next time."],
  formal: ["You are right that it ran long. In short: {gistLower}", "Thank you. I will be briefer.", "That is fair. I will come to the point sooner."],
  plain: ["Fair. The short version: {gistLower}", "Good to know. I'll keep the next one shorter.", "Thanks, I'll get to it quicker."],
};

/** {leftOut}: "the result". {slot}: "[the result]". */
export const LEFT_SOMETHING_OUT: Lines = {
  dry: ["You're right, {leftOut} should've been in there. It's {slot}.", "Fair. I got carried away and skipped {leftOut}: {slot}.", "That's on me. {slot}."],
  brisk: ["You're right. {leftOut}: {slot}.", "My mistake. {slot}.", "Good catch. It's {slot}."],
  chatty: ["Oh no, you're right. {leftOut} is {slot}.", "Ah, sorry. It's {slot}.", "Good catch, I totally missed that. {slot}."],
  formal: ["You are right, and I am sorry. {leftOut} is {slot}.", "Thank you for pointing it out. {slot}.", "That was an oversight. It is {slot}."],
  plain: ["You're right, sorry. {leftOut} is {slot}.", "Good catch. It's {slot}.", "Sorry, I missed that out. {slot}."],
};

/** It didn't make sense to them. */
export const DID_NOT_FOLLOW: Lines = {
  dry: ["Fair. Which bit lost you? I'll have another go.", "Then I didn't do my job. What were you hoping for?", "The part that matters: {gistLower}"],
  brisk: ["Fair. Which bit?", "The bit that matters: {gistLower}", "Tell me what's missing and I'll answer it."],
  chatty: ["Ah, sorry. Which bit didn't make sense?", "Oh no, let me try again. The main bit is {gistLower}", "Tell me what you wanted to know and I'll help."],
  formal: ["I am sorry it was not clearer. Which part shall I explain?", "The part that matters most is this: {gistLower}", "Thank you for saying so. What were you hoping to learn?"],
  plain: ["Sorry about that. Which part wasn't clear?", "The main point: {gistLower}", "What were you hoping to find out? I'll try to answer."],
};

/** Is it an ad? {slot} is the only honest answer. */
export const SAYS_IF_PAID: Lines = {
  dry: ["Fair thing to ask. {slot}.", "You should ask that. {slot}."],
  brisk: ["Straight answer: {slot}.", "Good. Ask. {slot}."],
  chatty: ["That's fair to ask. {slot}.", "I'd ask the same. {slot}."],
  formal: ["You are right to ask. {slot}.", "I would rather be plain about it. {slot}."],
  plain: ["Fair question. {slot}.", "You're right to ask. {slot}."],
};

/** "Clickbait", "misleading title". */
export const PROMISED_TOO_MUCH: Lines = {
  dry: ["Fair. The title wrote a cheque the reel couldn't cash.", "I'll take that. What did you expect to see?", "You're right, the title got ahead of itself."],
  brisk: ["Fair. What were you expecting?", "Point taken. I'll say what it is next time.", "All right, that's on me."],
  chatty: ["Ah, that's fair. What were you hoping for?", "Sorry, I didn't mean to trick you.", "You're right, I'll word it better."],
  formal: ["That is fair. I will choose the title more carefully.", "I am sorry it did not match. What had you hoped to see?", "Thank you for saying so."],
  plain: ["That's fair. What were you expecting?", "Sorry about that. I'll word it better.", "Good to know, thank you."],
};

/** {credit}: the slot for whose idea it was. */
export const GIVES_CREDIT: Lines = {
  dry: ["If I've borrowed it, I want to say so. {slot}.", "Fair to raise. {slot}."],
  brisk: ["Credit where it's due. {slot}.", "Good. Say it out loud. {slot}."],
  chatty: ["Oh, I'd hate to miss a credit. {slot}.", "Thank you for flagging it. {slot}."],
  formal: ["I would always want to give credit. {slot}.", "Thank you for raising it. {slot}."],
  plain: ["I always want to credit people. {slot}.", "Thanks for flagging it. {slot}."],
};

/** "Do you ever answer comments?" */
export const NEVER_ANSWERS: Lines = {
  dry: ["Answering one now. It's a start.", "Fair. What did you ask?", "This counts, doesn't it?"],
  brisk: ["I'm answering this one. What did you want to know?", "Fair. Ask me again.", "You've got me now. Go."],
  chatty: ["Hello, I'm here now. What did you want to ask?", "Ah, sorry, which one did I miss?", "You're right. Ask me again and I'll answer."],
  formal: ["You are right to say so. What did you want to ask?", "I am sorry I missed it. Would you ask me again?", "That is fair. I am here now."],
  plain: ["Fair. What did you want to ask?", "Sorry I missed it. Ask me again?", "I'm here now. What was the question?"],
};

/** "You've done this exact video already." */
export const SEEN_IT_BEFORE: Lines = {
  dry: ["Fair. I clearly needed to hear it again.", "You've been here a while, then. Thank you.", "What haven't I covered?"],
  brisk: ["Fair. What haven't I done yet?", "Good memory. Pick the next one.", "Point taken. Something new next."],
  chatty: ["Ha, you noticed. What would you rather see?", "Sorry, that one's a favourite. What's missing?", "You've been here ages, I love that. What should I do next?"],
  formal: ["You are right, I have come back to it. What would you prefer to see?", "Thank you for noticing. What have I left out?", "That is fair. Is there something you would like instead?"],
  plain: ["Fair. What should I cover instead?", "You're right, it's come up before. What's missing?", "Good to know. What would you rather see?"],
};

export const MISSES_THE_OLD_ONES: Lines = {
  dry: ["That's useful, even if it stings. What do you miss?", "Fair. Which one would you bring back?", "I'll go and look at them again."],
  brisk: ["Fair. What do you miss?", "Which one would you bring back?", "Noted. That one stung a bit."],
  chatty: ["Aw, I hear you. What did you like about the old ones?", "That's good to know. Which one was your favourite?", "Okay, tell me which one to go back to."],
  formal: ["That is helpful to hear. What did you enjoy about the earlier ones?", "Thank you for your honesty. Which would you like to see again?", "I will give that some thought."],
  plain: ["Good to know. What did you like about the old ones?", "Which one would you bring back?", "Thanks for being honest about it."],
};

/** {word}: "um", which they said is overused. */
export const SAYS_A_WORD_TOO_MUCH: Lines = {
  dry: ["{overused}. Noted.", "I'll never unhear that now. Thank you.", "{overused}, you're probably right."],
  brisk: ["{overused}. Noted.", "Counting them now, thanks for that.", "Fair. It's a habit."],
  chatty: ["Haha, {overused}, sorry.", "Oh no, now I'll hear it every time.", "You're right, I can't unhear it."],
  formal: ["Thank you. I will listen out for it.", "You are right. It is a habit worth losing.", "I had not noticed. I certainly will now."],
  plain: ["Ha, fair. I'll listen out for it.", "You're right, it's a habit.", "I'll try to catch it next time."],
};

export const TOO_LOUD: Lines = {
  dry: ["Sorry. Indoor voice next time.", "Fair. I'll use the small voice.", "I'd say it's passion, but it's volume."],
  brisk: ["SORRY. Sorry.", "Fair. Indoor voice.", "Noted, quietly."],
  chatty: ["Ha, sorry, indoor voice next time.", "Oh no, I'll turn myself down.", "Sorry about your ears."],
  formal: ["I am sorry. I will speak more softly.", "Thank you for telling me. I will lower my voice.", "That is useful to know."],
  plain: ["Sorry, I'll tone it down.", "Good to know, I'll keep it quieter.", "Sorry about that."],
};

export const LEAVING: Lines = {
  dry: ["Fair enough. Thanks for sticking around this long.", "No hard feelings. The door's open.", "Understood. Take a snack for the road."],
  brisk: ["Fair enough. All the best.", "No hard feelings.", "Off you go, then. Door's open."],
  chatty: ["Aw, that's okay. Thank you for being here.", "No hard feelings, you know where I am.", "I'll miss you, but I get it."],
  formal: ["I understand. Thank you for being here as long as you were.", "That is quite all right. I wish you well.", "Thank you for telling me why."],
  plain: ["That's okay. Thanks for being here.", "No hard feelings.", "Fair enough, and thanks for saying why."],
};

export const NOT_FOR_THEM: Lines = {
  dry: ["Not for everyone, and that's all right.", "Fair. What would you rather see?", "Fair. Tell me what would've worked."],
  brisk: ["Fair. What would you rather see?", "Not for everyone. Fine by me.", "Noted."],
  chatty: ["That's okay, not everything's for everybody.", "Aw, fair. What would you like instead?", "Can't please everyone, but I do try."],
  formal: ["It will not be to everyone's taste, and that is quite all right.", "Thank you for your honesty. What would you prefer to see?", "I am sorry it was not for you."],
  plain: ["That's okay, it's not for everyone.", "Fair enough. What would you rather see?", "Sorry it wasn't for you."],
};

export const NOBODY_ASKED: Lines = {
  dry: ["True. I just kept talking.", "And yet here we both are.", "It's a free service."],
  brisk: ["Correct. I said it anyway.", "And yet you watched it.", "True."],
  chatty: ["Ha, that's true, I just got excited.", "You're right, I volunteered.", "And yet, here we are."],
  formal: ["That is quite true. I offered.", "Then I hope it was at least brief.", "Fair enough."],
  plain: ["True, I just thought it might help someone.", "Fair enough.", "That's true."],
};

/** Aimed at the person, not the post. One calm line, once. */
export const HOSTILE_TO_THEM: Lines = {
  dry: ["Happy to talk about the reel. Not about that.", "I'll leave that one there."],
  brisk: ["Talk about the reel or don't. Not like that.", "No thanks."],
  chatty: ["I'm happy to chat about the video, just not like that.", "I'm going to leave this one here."],
  formal: ["I am glad to discuss the video, though not in those terms.", "I shall leave this here."],
  plain: ["Happy to talk about the video, but not like that.", "I'm going to leave this here."],
};
