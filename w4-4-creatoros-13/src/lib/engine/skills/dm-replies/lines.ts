import type { Lines } from "../comment-replies/manner";

/**
 * Replies to private messages. `{hi}` greets the sender by name when they gave
 * one, `{asks}` is the list of things to find out, and `{slot}` is a gap only
 * the creator can fill. Nothing here says yes, names a price or gives a date.
 */

/* ---------------------------- Working together ------------------------- */

export const BRAND: Lines = {
  dry: [
    "{hi}, thanks for thinking of me. {gift} Before I say yes to anything: {asks}? I'd want to try it properly first, and I can't promise a love letter.",
    "{hi}, thank you. {gift} I'll need a few boring things before the fun part: {asks}? I'd only talk about it once I've tested it, so that comes first.",
    "Thanks for this. {gift} Tell me the unglamorous bits first. {asksCapital}? If it's no good I'd rather tell you than film it.",
  ],
  brisk: [
    "{hi}. Thanks for asking. {gift} Send me {asks}. If I'd use it myself, we'll talk.",
    "{hi}, thank you. {gift} I need {asks}. Then I'll tell you straight if it's for me.",
    "Thanks. Could work. {gift} First, {asks}. And I say what I think of it, good or bad.",
  ],
  chatty: [
    "{hi}, aw, thank you for thinking of me. {gift} Can you tell me {asks}? I'd want to try it myself first and say what I really think.",
    "{hi}, this is so nice, thank you. {gift} Before I get carried away, can you send me {asks}? I'd only do it if I'd use it myself.",
    "Oh thank you, that's lovely. {gift} Could you tell me {asks}? Then I'll have a proper think.",
  ],
  formal: [
    "{hello}, and thank you for thinking of me. {gift} Before I agree, could you tell me {asks}? I would want to try it myself first.",
    "{hello}. That is kind of you. {gift} I would need to know {asks} before I could answer. I only speak for things I have tried.",
    "Thank you for your message. {gift} Could you let me know {asks}? Then I can consider it properly.",
  ],
  plain: [
    "{hi}, thanks for thinking of me. {gift} Could you send me {asks}? I'd want to try it before I say yes.",
    "{hi}, thank you. {gift} Before I decide, can you tell me {asks}? I'd want to give an honest opinion of it.",
    "Thanks for your message. {gift} I'd need to know {asks} first. Then I can give you a proper answer.",
  ],
};

/** {thing}: "free account", or "samples", so nothing here can depend on there being one of it. */
export const GIFT_IS_NOT_A_FEE: Lines = {
  dry: ["I like the sound of the {thing}, but that isn't a fee."],
  brisk: ["I'd like the {thing}. That isn't a fee, though."],
  chatty: ["I love the sound of the {thing}, but I can't count that as payment."],
  formal: ["The offer of the {thing} is generous, although I could not treat that as a fee."],
  plain: ["It's kind of you to offer the {thing}, but I couldn't count that as payment."],
};

/** Another creator wants to make something. */
export const FELLOW_CREATOR: Lines = {
  dry: [
    "{hi}. I like that idea, which is suspicious. What would we make, and when were you thinking?",
    "That could be fun, or a disaster worth filming. What did you have in mind?",
    "Go on, I'm interested. Talk me through how it would work.",
  ],
  brisk: ["{hi}. Could be fun. What are we making, and when?", "I'm listening. How would it work?", "Might be up for that. Where and when?"],
  chatty: ["{hi}, ooh, this sounds fun. What were you thinking, and when?", "Oh I like this idea. How would we do it?", "Yes, tell me more. What would we film?"],
  formal: ["{hello}. What a nice idea. Could you tell me more about what you have in mind, and when?", "That sounds enjoyable. How do you imagine it working?", "Thank you for asking me. I would like to hear more before I decide."],
  plain: ["{hi}, that sounds fun. What did you have in mind, and when?", "I like the idea. How would it work?", "Tell me a bit more and I'll have a think."],
};

/** Podcasts, papers, panels and talks. */
export const PRESS_AND_EVENTS: Lines = {
  dry: [
    "{hi}, I'm flattered, and a bit curious. What would you want to talk about, when is it, and how long would it take?",
    "Thanks for asking me. What do you want to know that you couldn't get from the videos? And when would it be?",
    "Possibly. Tell me the date, how long it takes and what you'd ask me.",
  ],
  brisk: ["{hi}. Might be up for that. When is it, how long, and what do you want to ask me?", "Thanks. Give me the date, the place and the questions.", "Could do. What's the angle, and when?"],
  chatty: ["{hi}, oh wow, thank you for asking me. When is it, and what would you like to talk about?", "That's so lovely of you. How long would it take, and what would you ask?", "Ooh, I might be up for that. Can you tell me a bit more, and when it is?"],
  formal: ["{hello}, and thank you for asking me. Could you tell me when it would be, how long it would take, and what you would like to cover?", "I am honoured to be asked. What did you have in mind, and when?", "Thank you. Before I answer, I would like to know the date and the questions."],
  plain: ["{hi}, thanks for asking me. When is it, how long would it take, and what would you like to cover?", "That sounds interesting. What would you want to talk about, and when?", "Thank you. Could you send me the details and I'll let you know?"],
};

/** They want to use something that already exists. */
export const WANTS_THE_FOOTAGE: Lines = {
  dry: ["{hi}, possibly. Where would it be shown, for how long, and what's the fee? I'd want a credit too.", "Thanks for asking first, plenty don't. Where would you use it, for how long, and what are you paying for it?", "It might be. Send me where it goes, how long for, and the fee, and I'll read it properly."],
  brisk: ["{hi}. Maybe. Where, how long for, and what's the fee? And I'd want a credit.", "Thanks for asking first. Tell me where it goes, how long for, and what you pay.", "Could be. Put the use, the length and the fee in writing and I'll look."],
  chatty: ["{hi}, thank you for asking first. Where would it be shown, for how long, and is there a fee? I'd want a credit as well.", "Ooh, maybe. Can you tell me where it'd go, how long for, and what you'd pay for it?", "That's exciting. Could you send me where you'd use it, for how long, and the fee?"],
  formal: ["{hello}, and thank you for asking first. Could you tell me where it would be shown, for how long, and what the licence fee is? I would also want to be credited.", "I would consider it. Please let me know how it would be used, for how long, and the fee you have in mind.", "Thank you. I would need the terms in writing before I could agree."],
  plain: ["{hi}, thanks for asking first. Where would it be shown, for how long, and what's the fee? I'd want a credit too.", "I might be open to that. Could you tell me how you'd use it, how long for, and what you'd pay?", "Could you send me the terms in writing? Then I can decide."],
};

export const WANTS_TO_REPRESENT: Lines = {
  dry: ["{hi}, thanks. What would you do that I can't do myself, and what would you take for it?", "I'm listening. Who else do you look after, what's your cut, and how does somebody leave?"],
  brisk: ["{hi}. What do you do for people, and what's your cut?", "Tell me your percentage, how long I'd be signed for, and who I can ask about you."],
  chatty: ["{hi}, thank you, that's really flattering. What would you do for me day to day, and what percentage do you take?", "Oh thank you. Could I talk to someone you already look after? And how long would I be signed for?"],
  formal: ["{hello}, and thank you. Could you tell me what you would do on my behalf, what you would charge, and how long I would be signed for?", "I am flattered. May I speak to one or two of the people you represent before we talk further?"],
  plain: ["{hi}, thank you. What would you do for me, what percentage do you take, and how long would I be signed for?", "That's kind. Could I speak to someone you already represent?"],
};

/* ---------------------------- People who want to buy ------------------- */

/** {slot}: "[whether you do consulting]". {need}: "setting up AI tools". One question back, no price, no promise. */
export const WANTS_HELP: Lines = {
  dry: ["{hi}. {need}, got it. {slot}. What's the one job you'd hand over first?", "{hi}. {slot}. What's the one job you'd hand over first?", "{slot}. What's going wrong at the moment? I'd start there.", "Thanks for asking. {slot}. What would make this worth it for you?"],
  brisk: ["{hi}. {need}. Right. {slot}. What do you need sorting first?", "{hi}. {slot}. What do you need sorting first?", "{slot}. What's the biggest headache right now?", "{slot}. Tell me what you've tried already."],
  chatty: ["{hi}, ooh, {need}. {slot}. What are you stuck on most?", "{hi}, thank you for asking. {slot}. What are you stuck on most?", "{slot}. Can you tell me a bit about what you need?", "Aw, thanks. {slot}. What would you love to get out of it?"],
  formal: ["{hello}, and thank you for asking about {need}. {slot}. Where would you like to begin?", "{hello}, and thank you for asking. {slot}. What would you most like help with?", "{slot}. Could you tell me a little about your situation?", "Thank you for thinking of me. {slot}. What have you already tried?"],
  plain: ["{hi}, thanks for asking about {need}. {slot}. What do you need help with first?", "{hi}, thanks for asking. {slot}. What do you need help with most?", "{slot}. Could you tell me a bit more about what you need?", "Thank you for asking. {slot}. What have you tried so far?"],
};

/** Somebody weighing it up, with nothing in the message to say what for. */
export const WANTS_TO_KNOW_MORE: Lines = {
  dry: ["{hi}. {slot}. What are you hoping to get out of it?", "{slot}. What made you think of it?", "Thanks for asking. {slot}. Anything else I can clear up?"],
  brisk: ["{hi}. {slot}. What are you after?", "{slot}. What do you want out of it?", "Right. {slot}. Anything else?"],
  chatty: ["{hi}, thank you for asking. {slot}. What are you hoping for?", "{slot}. What made you think of it?", "Aw, thanks. {slot}. Is there anything else you'd like to know?"],
  formal: ["{hello}, and thank you for asking. {slot}. What are you hoping for?", "{slot}. May I ask what made you think of it?", "Thank you for thinking of me. {slot}. Is there anything else you would like to know?"],
  plain: ["{hi}, thanks for asking. {slot}. What are you hoping to get out of it?", "{slot}. What made you think of it?", "Thank you for asking. {slot}. Is there anything else you'd like to know?"],
};

export const WANTS_A_PRICE: Lines = {
  dry: ["{hi}. {slot}. What are you hoping to get out of it?", "{slot}. That's the honest number, not the opening offer. What do you need it for?", "Depends what you need, so tell me that first. As a guide, {slot}."],
  brisk: ["{hi}. {slot}. What do you need?", "{slot}. When's it for?", "As a guide, {slot}. What are you after exactly?"],
  chatty: ["{hi}, so, {slot}. What were you thinking of?", "{slot}. Does that work for you? And what's it for?", "As a rough guide, {slot}. Tell me a bit more and I can be exact."],
  formal: ["{hello}. {slot}. What would you like from it?", "As a guide, {slot}. If you tell me a little more, I can be precise.", "Thank you for asking. {slot}. When would you need it?"],
  plain: ["{hi}. {slot}. What do you need it for?", "As a guide, {slot}. Could you tell me a bit more?", "Thanks for asking. {slot}. When would you need it?"],
};

/** Logos, portraits, cakes. */
export const WANTS_SOMETHING_MADE: Lines = {
  dry: ["{hi}. {slot}. When do you need it by?", "{slot}. Send me one you love and one you can't stand.", "Thanks for asking. {slot}. What did you have in mind?"],
  brisk: ["{hi}. {slot}. When's it for?", "{slot}. Send me something you like the look of.", "Right. {slot}. What's the deadline?"],
  chatty: ["{hi}, ooh, I like the sound of this. {slot}. When would you need it?", "{slot}. What did you have in mind?", "Thank you for asking me. {slot}. Is it a present?"],
  formal: ["{hello}, and thank you for asking. {slot}. When would you need it?", "{slot}. What did you have in mind?", "How kind of you to think of me. {slot}. Is there a style you like?"],
  plain: ["{hi}, thanks for asking. {slot}. When do you need it by?", "{slot}. What did you have in mind?", "Thank you. {slot}. Is there an example you like?"],
};

/** Courses, classes, a waiting list. */
export const WANTS_A_PLACE: Lines = {
  dry: ["{hi}. {slot}. Have you done anything like it before?", "{slot}. Just you, or are you bringing backup?", "Good to hear. {slot}. What would make it worth your time?"],
  brisk: ["{hi}. {slot}. Just you?", "{slot}. Done one before?", "Good. {slot}. What do you want to walk away with?"],
  chatty: ["{hi}, I'm so glad you want to come. {slot}. Is it just you?", "{slot}. Have you done one before?", "Oh lovely. {slot}. What are you hoping to learn?"],
  formal: ["{hello}, and thank you for your interest. {slot}. Have you done anything similar before?", "{slot}. Would it be only you?", "I am glad you asked. {slot}. What do you hope to take from it?"],
  plain: ["{hi}, thanks for asking. {slot}. Have you done one before?", "{slot}. Is it just for you?", "Good to hear. {slot}. What are you hoping to learn?"],
};

/** A chair, a table, an hour of somebody's day. */
export const WANTS_A_SLOT: Lines = {
  dry: ["{hi}. {slot}. When were you thinking?", "{slot}. What did you have in mind?", "Thanks for asking. {slot}. Have you been before?"],
  brisk: ["{hi}. {slot}. Which day?", "{slot}. What are you after?", "Right. {slot}. Been before?"],
  chatty: ["{hi}, thank you for asking. {slot}. When would suit you?", "{slot}. What are you thinking of?", "Ooh, lovely. {slot}. Is it for something special?"],
  formal: ["{hello}, and thank you for asking. {slot}. When would suit you best?", "{slot}. What did you have in mind?", "Thank you for thinking of me. {slot}. Have you been before?"],
  plain: ["{hi}, thanks for asking. {slot}. When would suit you?", "{slot}. What did you have in mind?", "Thank you. {slot}. Have you been before?"],
};

/** Weddings, talks, parties. */
export const WANTS_A_DATE: Lines = {
  dry: ["{hi}. {slot}. How many people, roughly?", "{slot}. Where is it, and how many of you?", "Thanks for asking me. {slot}. What does a good day look like for you?"],
  brisk: ["{hi}. {slot}. How many people?", "{slot}. Where is it?", "Good. {slot}. What do you need from me on the day?"],
  chatty: ["{hi}, how exciting. {slot}. How many people will there be?", "Oh lovely. {slot}. Where is it happening?", "Thank you for asking me. {slot}. Tell me about the day?"],
  formal: ["{hello}, and how lovely. {slot}. How many people are you expecting?", "Thank you for asking me. {slot}. Where will it be held?", "{slot}. Could you tell me a little about the day?"],
  plain: ["{hi}, thank you for asking. {slot}. How many people are you expecting?", "{slot}. Where is it?", "That sounds lovely. {slot}. Can you tell me a bit more about the day?"],
};

/** Prints, presets, mugs. */
export const WANTS_TO_BUY: Lines = {
  dry: ["{hi}. {slot}. Which one were you after?", "{slot}. I'd like it noted that you have good taste.", "Thank you. {slot}. Is it for you, or somebody lucky?"],
  brisk: ["{hi}. {slot}. Which one?", "{slot}. Tell me which one and where you are.", "Good choice. {slot}."],
  chatty: ["{hi}, thank you. {slot}. Which one caught your eye?", "{slot}. Is it a present or for you?", "Aw, I'm so glad you like them. {slot}."],
  formal: ["{hello}, and thank you. {slot}. Which one did you have in mind?", "{slot}. Is it a gift?", "How kind of you to ask. {slot}."],
  plain: ["{hi}, thanks for asking. {slot}. Which one were you after?", "{slot}. Is it for you or a present?", "Thank you. {slot}."],
};

/* ---------------------------- Something went wrong --------------------- */

/** Sorry once, then what happens next. {ref}: "order 4471". */
export const CANNOT_GET_IN: Lines = {
  dry: ["Sorry, that's annoying when you've already paid. I'll check it from this end. Which email did you use?", "That shouldn't happen, sorry. What does it say when you try? {slot}."],
  brisk: ["Sorry about that. Which email did you use? I'll look it up.", "That's a pain, sorry. Tell me what it says on the screen and I'll look at it from here."],
  chatty: ["Oh no, sorry about that. Which email did you use? I'll have a look from here.", "Ah, that's so annoying, sorry. What happens when you click it? I'll look at it with you."],
  formal: ["I am sorry about that. Could you tell me which email address you used? I will look into it from here.", "That must be frustrating, and I am sorry. What do you see when you try to open it?"],
  plain: ["I'm sorry about that. Which email did you use? I'll look into it from here.", "Sorry, that's frustrating. What does it say when you try? I'll check it."],
};

/** They're sitting in the waiting room as they type. */
export const WAITING_RIGHT_NOW: Lines = {
  dry: ["Sorry, I've just seen this. {slot}.", "That's a grim place to be left, sorry. {slot}."],
  brisk: ["Just seen this, sorry. {slot}.", "Sorry. {slot}. Tell me if that works."],
  chatty: ["Oh no, I've only just seen this, sorry. {slot}.", "I'm so sorry, that's horrible, sitting there waiting. {slot}."],
  formal: ["I am sorry, I have only now seen this. {slot}.", "I apologise for leaving you waiting. {slot}. Please tell me if that works."],
  plain: ["I'm so sorry, I've only just seen this. {slot}.", "Sorry you were left waiting. {slot}. Let me know if that works."],
};

export const HAS_NOT_ARRIVED: Lines = {
  dry: ["Sorry, that's too long to be left wondering. I'll find out where it is. What name is the order under?", "It should have been with you by now, sorry. {slot}. What address did you give?"],
  brisk: ["Sorry, that's not good enough. What name's it under? I'll chase it.", "That should've been with you by now. Sorry. {slot}."],
  chatty: ["Oh no, I'm so sorry, you must've given up on it. What name is the order under? I'll chase it.", "That's far too long, sorry. {slot}."],
  formal: ["I am sorry you have been left waiting. Which name is the order under? I will find out where it is.", "It ought to have reached you by now, and I apologise. {slot}."],
  plain: ["I'm sorry it's taking so long. What name is the order under? I'll find out where it is.", "It should have arrived by now, sorry. {slot}."],
};

/** Nothing has gone wrong. They need another day. */
export const WANTS_ANOTHER_DAY: Lines = {
  dry: ["Of course, life does that. {slot}. Which works for you?", "Thanks for telling me early. {slot}."],
  brisk: ["Fine by me. {slot}. Which suits you?", "Thanks for saying. {slot}."],
  chatty: ["Of course, don't worry about it. {slot}. Do any of those work?", "Thank you for letting me know. {slot}. I hope everything's okay."],
  formal: ["Of course. {slot}. Would one of those suit you?", "Thank you for letting me know. {slot}. I hope all is well."],
  plain: ["Of course, thanks for letting me know. {slot}. Does one of those work?", "That's okay. {slot}. I hope everything's all right."],
};

export const WAS_CHARGED_WRONG: Lines = {
  dry: ["Sorry, nobody should pay for the same thing twice. I'll look at {ref} first. {slot}.", "That's not right, and I'm sorry. Can you send me the date and the amount? {slot}."],
  brisk: ["Sorry, that's wrong. I'll look at {ref} first. {slot}.", "That shouldn't have happened. Sorry. Send me the date and the amount and I'll check it."],
  chatty: ["Oh no, I'm so sorry, that's the last thing you need. I'll look at {ref} first. {slot}.", "Ah, that's not right, sorry. Can you tell me the date and the amount? I'll check."],
  formal: ["I am sorry, that should not have happened. I will look at {ref} first. {slot}.", "Please accept my apologies. Could you tell me the date and the amount, so that I can check?"],
  plain: ["I'm sorry, that shouldn't have happened. I'll look at {ref} first. {slot}.", "Sorry about that. Could you send me the date and the amount so I can check?"],
};

export const CAME_BROKEN: Lines = {
  dry: ["Sorry, that's a rotten thing to open. Can you send me a photo? {slot}.", "That's not how it's meant to turn up, sorry. {slot}. A photo would help."],
  brisk: ["Sorry. That's not right. Send me a photo. {slot}.", "That's annoying, sorry. {slot}."],
  chatty: ["Oh no, I'm so sorry, that's so disappointing. Could you send me a photo? {slot}.", "Ah, sorry, that's not what you paid for. {slot}."],
  formal: ["I am sorry it reached you like that. Would you send me a photograph? {slot}.", "That must have been disappointing, and I am sorry. {slot}."],
  plain: ["I'm so sorry it turned up like that. Could you send me a photo? {slot}.", "That's not right, sorry. {slot}."],
};

export const WANTS_MONEY_BACK: Lines = {
  dry: ["Sorry it wasn't right. {slot}. What were you hoping it would do?", "Fair enough, and sorry. {slot}. Which email did you buy it with?"],
  brisk: ["Sorry it didn't work out. {slot}. Which email did you use?", "Fair enough. {slot}. What was missing?"],
  chatty: ["Oh I'm sorry it wasn't what you hoped. {slot}. Which email did you use?", "That's okay, and I'm sorry. {slot}. What would've made it better?"],
  formal: ["I am sorry it was not what you had hoped for. {slot}. Which email address did you use?", "I understand, and I am sorry. {slot}. May I ask what was missing?"],
  plain: ["I'm sorry it wasn't right for you. {slot}. Which email did you use?", "That's fair, and I'm sorry. {slot}. What was missing?"],
};

export const REFUND_IS_LATE: Lines = {
  dry: ["Sorry, that's longer than anyone should wait for their own money. {slot}. I'll check where it's got to.", "It should be back with you by now, sorry. {slot}. Which name is it under?"],
  brisk: ["Sorry, that's too long. {slot}. I'll chase it.", "Should've landed by now. Sorry. {slot}."],
  chatty: ["Oh no, I'm sorry it's taking so long. {slot}. I'll find out where it is.", "Ah, that's not okay, sorry. {slot}."],
  formal: ["I am sorry it has taken this long. {slot}. I will find out where it is.", "It ought to have reached you by now, and I apologise. {slot}."],
  plain: ["I'm sorry it's taking so long. {slot}. I'll check where it is.", "It should be with you by now, sorry. {slot}."],
};

export const WANTS_OUT: Lines = {
  dry: ["No hard feelings. {slot}.", "Of course. {slot}. What would've made you stay?"],
  brisk: ["No problem. {slot}.", "Done being a member? Fair. {slot}."],
  chatty: ["Of course, no hard feelings. {slot}.", "Aw, okay. {slot}. Thank you for being here."],
  formal: ["Of course. {slot}. Thank you for giving it a try.", "Certainly. {slot}."],
  plain: ["Of course. {slot}.", "No problem at all. {slot}. Thanks for giving it a go."],
};

export const NEEDS_FIXING: Lines = {
  dry: ["Sorry about that. {slot}. What name or email did you use, so I can find you?", "That's not good enough, sorry. Tell me what happened and I'll look into it. {slot}."],
  brisk: ["Sorry about that. {slot}. What name's it under?", "Not good enough. Sorry. {slot}."],
  chatty: ["Oh no, I'm sorry. {slot}. What name or email did you use?", "Ah, that's not okay, sorry. {slot}."],
  formal: ["I am sorry about that. {slot}. Which name or email address did you use?", "I apologise. {slot}. Thank you for telling me."],
  plain: ["I'm sorry about that. {slot}. What name or email did you use?", "Sorry, that shouldn't have happened. {slot}."],
};

/* ---------------------------- Kind messages ---------------------------- */

/** They said not to bother replying. */
export const SAID_NO_NEED_TO_REPLY: Lines = {
  dry: ["You said no need to reply. I'm replying anyway. Thank you.", "Too late, I've read it twice. Thank you."],
  brisk: ["Tough. I'm replying. Thank you.", "Read it. Kept it. Thank you."],
  chatty: ["I know you said no need, but thank you, that's so kind.", "I'm replying anyway because that's really made me smile."],
  formal: ["You were kind to say I need not reply, but I wanted to thank you.", "I could not leave that unanswered. Thank you."],
  plain: ["I know you said no need, but thank you. That's really kind.", "I wanted to reply anyway. Thank you."],
};

/** {relative}: "your nan". */
export const MADE_SOMEONE_LAUGH: Lines = {
  dry: ["Tell {relative} I'm honoured.", "{relative} sounds like a tough crowd. I'll take it.", "High praise, if it's from {relative}."],
  brisk: ["Tell {relative} hello from me.", "{relative} has good taste.", "Tell {relative} there's more where that came from."],
  chatty: ["Aw, please say hi to {relative} from me.", "Oh that's so lovely. Give {relative} a hug from me.", "I love that so much. {relative} sounds great."],
  formal: ["Please give {relative} my very best.", "How lovely. I am so glad {relative} enjoyed it.", "Thank you for telling me about {relative}. That made me smile."],
  plain: ["That's lovely. Please say hello to {relative} from me.", "I'm so glad {relative} liked it.", "Thank you for telling me about {relative}."],
};

/** They were having a hard time, and it helped. */
export const HELPED_THROUGH_IT: Lines = {
  dry: ["I'm glad they were some use. I hope it's easier now.", "Thank you for telling me. I hope the worst of it's behind you.", "That's the best reason I've heard for making them. Look after yourself."],
  brisk: ["I'm glad it helped. You did the hard part.", "Thank you for telling me. I hope things are better now.", "That means more than you'd think. Look after yourself."],
  chatty: ["Oh, I'm so glad they were there for you. I hope things feel a bit lighter now.", "Thank you for telling me that. I'm really glad you got through it.", "That's got me right in the heart. I hope you're doing okay now."],
  formal: ["Thank you for telling me. I am so glad they were a comfort, and I hope things are gentler now.", "I am touched that you wrote. I hope the hardest part is behind you.", "That is a kind thing to tell someone. Please look after yourself."],
  plain: ["Thank you for telling me. I'm so glad they helped, and I hope things are easier now.", "I'm really glad you got through it.", "That's so kind of you to say. I hope you're doing okay."],
};

/** {news}: "You got the house". */
export const TOLD_GOOD_NEWS: Lines = {
  dry: ["{news}. That was you, not me, but I'll take the thank you.", "{news}? I'm telling everyone.", "{news}. That's my favourite message this week."],
  brisk: ["{news}. Good. That was all you.", "{news}? Brilliant. Enjoy it.", "{news}. That's what I like to hear."],
  chatty: ["{news}! I'm so happy for you, thank you for telling me.", "Oh, {newsLower}. That's made me so happy.", "{news}, and you came back to tell me. I love that."],
  formal: ["{news}. I am delighted for you, and thank you for telling me.", "How wonderful. {news}. You should be very proud.", "Thank you for telling me. {news}, and that was your doing, not mine."],
  plain: ["{news}. I'm really happy for you. Thank you for telling me.", "That's lovely news. {news}, and that was all you.", "Thank you for coming back to tell me. {news}."],
};

export const KIND_MESSAGE: Lines = {
  dry: ["Thank you. I'll be reading this one again on a bad day.", "That's a very nice thing to find in here. Thank you.", "I don't know what to say, which is rare. Thank you."],
  brisk: ["Thank you. That's a good one to get.", "You've made my day. Off you go now, make someone else's.", "Thank you. I mean that."],
  chatty: ["Aw, thank you, that's so lovely to read.", "This has really made me smile, thank you.", "You're so kind for writing that."],
  formal: ["Thank you. It was kind of you to write, and it means a good deal.", "What a lovely message to receive. Thank you.", "I am grateful you took the time to tell me."],
  plain: ["Thank you, that's really kind of you.", "That's lovely to read. Thank you for writing.", "Thank you. I'm so glad you told me."],
};

/* ---------------------------- Not clear yet ---------------------------- */

export const ASKS_WHAT_THEY_NEED: Lines = {
  dry: ["Hello. What can I do for you?", "Hi. You have my attention. What's up?", "Hello. Ask away, I don't bite."],
  brisk: ["Hi. What do you need?", "Hello. Go on.", "I'm here. What's up?"],
  chatty: ["Hiya, how can I help?", "Hi! What's on your mind?", "Hello you, what's up?"],
  formal: ["Hello. How can I help?", "Hello, and thank you for writing. What can I do for you?", "Good to hear from you. What would you like to ask?"],
  plain: ["Hi, how can I help?", "Hello. What can I do for you?", "Hi there. What did you want to ask?"],
};

export const LOOKS_FOR_IT: Lines = {
  dry: ["Let me look. What was it about?", "If it's gone missing, tell me again here."],
  brisk: ["Remind me. What was it about?", "Send it again here and I'll read it."],
  chatty: ["Ooh, let me look. What was it about?", "Sorry if I missed it. What did it say?"],
  formal: ["Let me look for it. What was it about?", "Forgive me if I missed it. Would you tell me again here?"],
  plain: ["Let me have a look. What was it about?", "Sorry if I missed it. Could you tell me again here?"],
};

export const WRONG_PERSON: Lines = {
  dry: ["No harm done. I hope the right person gets it.", "That's all right. I enjoyed the suspense."],
  brisk: ["No problem.", "Easily done."],
  chatty: ["Haha, no worries at all.", "That's okay, it happens."],
  formal: ["Not at all. It is easily done.", "That is quite all right."],
  plain: ["No problem at all.", "That's okay, easily done."],
};
