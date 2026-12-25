import type { Lines } from "../manner";

/** Replies to kind words, by what the kind words were about. */

/** {praised}: "the lighting", "the onion skin tip". */
export const PRAISED_THING: Lines = {
  dry: [
    "Somebody noticed {praised}. My work here is done.",
    "I'll pass that on to {praised}.",
    "Between us, {praised} did most of the work.",
    "{praised}? I'll take it.",
  ],
  brisk: [
    "{praised}. Finally, someone noticed.",
    "Good eye. I was hoping someone would mention {praised}.",
    "Right? I'm keeping {praised}.",
  ],
  chatty: [
    "Aw, you noticed {praised}. That's made me smile.",
    "Okay, I'm telling {praised} you said that.",
    "Oh I'm so happy you like {praised}.",
  ],
  formal: [
    "Thank you. I am so glad you noticed {praised}.",
    "How kind of you to mention {praised}.",
    "It is lovely to hear that {praised} stood out to you.",
  ],
  plain: [
    "Thank you. I'm glad you noticed {praised}.",
    "That's kind. I'm glad {praised} came across.",
    "You noticed {praised}. That's really good to hear.",
  ],
};

/** {times}: "four times". */
export const WATCHED_AGAIN: Lines = {
  dry: ["{times}. You know it better than I do now.", "{times}? Somebody should have stopped you.", "You watched it {times}. I'm flattered and slightly worried."],
  brisk: ["{times}. You could teach it now.", "{times}? Right, your turn.", "You've done {times}. That's homework finished."],
  chatty: ["{times}?! You must know all the words by now.", "You watched it {times}, that's so lovely.", "Okay, {times} deserves a prize."],
  formal: ["{times} is very generous of you. Thank you.", "I am touched that you came back to it {times}.", "Thank you. I hope it was worth watching {times}."],
  plain: ["{times}? That's kind, thank you.", "You watched it {times}. That's lovely to hear.", "Thank you for coming back to it {times}."],
};

/** {sharedWith}: "your whole team". */
export const PASSED_ON: Lines = {
  dry: ["Tell {sharedWith} hello from me.", "Tell {sharedWith} I said sorry in advance.", "Good. Blame me if {sharedWith} complain."],
  brisk: ["Good. Get {sharedWith} on it too.", "Tell {sharedWith} hello. Then get them to try it.", "That's how it should work. Hello to {sharedWith}."],
  chatty: ["Aw, say hi to {sharedWith} from me.", "Oh I love that. Big hello to {sharedWith}.", "That's so nice of you. Tell me what {sharedWith} said."],
  formal: ["Thank you for passing it on. I hope {sharedWith} will find it useful.", "That is kind of you. Please say hello to {sharedWith}.", "How thoughtful. I would be glad to hear what {sharedWith} made of it."],
  plain: ["Thank you for passing it on. Tell {sharedWith} I said hi.", "That's kind. I hope {sharedWith} will like it.", "I'd love to know what {sharedWith} thought."],
};

export const SAVED_IT: Lines = {
  dry: ["Good. You'll want it {moment}.", "Saved is good. Used is better.", "It'll be in there with all the others. Good luck to it."],
  brisk: ["Don't just save it. Do it.", "Good. You'll want it {moment}.", "Saving it doesn't count. Go on."],
  chatty: ["Yes. Just don't let it get lost in there.", "Good, you'll want it {moment}.", "Love that. Come back and tell me if you used it."],
  formal: ["I am glad it is worth keeping.", "I hope it is there when you need it.", "Thank you. I hope you find a use for it."],
  plain: ["Good, I hope it comes in handy.", "Glad it's one to keep.", "I hope it helps when you need it."],
};

export const FOLLOWED: Lines = {
  dry: ["Welcome. It's mostly this.", "Good to have you. Low expectations, please.", "Hello, new person. Sit anywhere."],
  brisk: ["Welcome in. Shoes off.", "Good to have you. Sit anywhere.", "Hello. There's plenty to catch up on."],
  chatty: ["Aw hello, so glad you're here.", "Welcome. Get comfy.", "Oh hi, come in, come in."],
  formal: ["Welcome. It is lovely to have you here.", "Thank you for joining us. Do ask if anything is unclear.", "Hello, and welcome."],
  plain: ["Welcome, good to have you here.", "Hello, glad you found this.", "Good to have you along."],
};

/** "Best account on here by miles." */
export const TOP_OF_THE_LIST: Lines = {
  dry: ["You've got good taste or a lot of free time. Thank you either way.", "I'm having that printed on a mug.", "Say that again, slower."],
  brisk: ["Flattery works. Keep going.", "Correct. Thank you.", "I'll take that. Tell the others."],
  chatty: ["Stop it, that's so kind.", "Okay, I'm framing this one.", "You've made me grin at my phone."],
  formal: ["That is a very generous thing to say. Thank you.", "I am touched. Thank you for taking the time to write that.", "You are kind to say so, and I do not take it lightly."],
  plain: ["That's really kind of you, thank you.", "That's lovely to read. Thank you.", "What a nice thing to say."],
};

export const FULL_MARKS: Lines = {
  dry: ["Full marks? I'd have settled for a pass.", "No notes is my favourite note.", "I'd like that in writing. Oh, wait."],
  brisk: ["Full marks. I'll allow it.", "No notes? Good. I wasn't taking any.", "Top marks. Put it on the fridge."],
  chatty: ["Full marks? That's going on the fridge.", "Ha, can I get that signed?", "Okay, that's my favourite score."],
  formal: ["Full marks are rare. Thank you.", "You are a generous marker. Thank you.", "I shall try to deserve that."],
  plain: ["Full marks? Thank you.", "That's generous, thank you.", "I'll take that. Thank you."],
};

/** "How is this free", "why are you so good at this". */
export const TOO_GOOD: Lines = {
  dry: ["No idea. I'm as surprised as you are.", "Shh. Someone will hear you.", "I'll take that and leave before you change your mind."],
  brisk: ["Don't question it.", "Keep your voice down.", "I'll take that. Next."],
  chatty: ["Ha, no idea, but thank you.", "Aw, stop it. Actually, don't.", "You're going to make me blush on the internet."],
  formal: ["That is very kind. I have no good answer for you.", "You are generous to say so. Thank you.", "I am not sure how to answer that, except with thank you."],
  plain: ["That's very kind, thank you.", "Ha, thank you. I'm not sure myself.", "What a nice thing to ask."],
};

/** {cheered}: "your commute". */
export const CHEERED_THEM: Lines = {
  dry: ["Then {cheered} owes me one.", "Glad I caught you at the right moment.", "Good. That's all I was aiming for."],
  brisk: ["Good. That's what it's there for.", "That's {cheered} sorted, then.", "Right time, right place. Good."],
  chatty: ["Aw, and now you've made mine.", "Oh I love that. I hope the rest of {cheered} is as good.", "I'm so glad it found you when it did."],
  formal: ["I am glad it came at the right moment.", "How lovely. I hope the rest of {cheered} goes as well.", "Thank you for telling me. I am glad it helped."],
  plain: ["Glad it came at the right time.", "That's good to hear. I hope {cheered} stays that way.", "I'm happy it helped."],
};

/** "This is so helpful, thank you." {advice} is a line of the creator's own from the reel. */
export const HELPED_THEM: Lines = {
  dry: ["Good. Now the hard part: {adviceLower}", "Useful is all I'm after.", "Good. That's one of us sorted.", "Glad it helped. I'll try not to let it go to my head."],
  brisk: ["Good. Now go and do it.", "That's the idea. {advice}", "Glad to hear it. Report back.", "Good. Off you go, then."],
  chatty: ["Oh good, that's all I want from these.", "Yay. Tell me how it goes.", "I'm so glad. Honestly, {adviceLower}", "That's so nice to know. Shout if you get stuck."],
  formal: ["I am so pleased it was useful to you.", "Thank you for telling me. {signOff}", "That is good to hear. I hope it makes things a little easier.", "I am glad. Do let me know how you get on."],
  plain: ["Glad it helped.", "Good to know it was useful, thank you.", "I'm glad. Let me know how you get on.", "That's good to hear. {advice}"],
};

/** {emoji}: "Three fires". */
export const EMOJI_ONLY: Lines = {
  dry: ["{emoji}. I'll try to stay humble.", "I'll take that as a yes.", "{emoji}? I'd have settled for one.", "High praise. I speak a little emoji."],
  brisk: ["{emoji}. I'll take them.", "Loud and clear.", "That's a yes, then."],
  chatty: ["Right back at you.", "{emoji}! I'm keeping them.", "Aw, thank you."],
  formal: ["That is very kind. Thank you.", "Thank you for that.", "I shall take that as a yes."],
  plain: ["Thank you, that's kind.", "I'll take that as a yes, thank you.", "Thanks for that."],
};

/** {word}: "Genius". */
export const ONE_BIG_WORD: Lines = {
  dry: ["{word} is a strong word. Keep using it.", 'I\'d have settled for "fine".', "{word}. I'll be unbearable all day."],
  brisk: ["{word}. I'll take it.", "{word}? Say it louder.", "Careful, I'll start believing you."],
  chatty: ["{word}?! Okay, I'm having a good day now.", 'I\'ll be thinking about "{wordLower}" all day.', "Ha, thank you, that's so nice."],
  formal: ["That is very generous of you. Thank you.", "You are kind to say so.", "What a lovely word to choose. Thank you."],
  plain: ["That's kind of you, thank you.", "{word}? Thank you.", "What a nice thing to hear."],
};

/** {quality}: "soothing". */
export const CALLED_IT: Lines = {
  dry: ["{quality} is a nice thing to be called.", "{quality}? I'll put that on the business card."],
  brisk: ["{quality}. That'll do nicely.", "{quality}? Good. That was the plan."],
  chatty: ["Aw, {quality}! That's so nice.", "{quality} is the nicest thing you could've said."],
  formal: ["I am glad you found it {quality}.", "What a kind word to choose. Thank you."],
  plain: ["I'm glad you found it {quality}.", "{quality} is good to hear, thank you."],
};

export const KIND_WORDS: Lines = {
  dry: ["You're very kind. I'll try to deserve it.", "I'll take that and run.", "That's going in the good folder."],
  brisk: ["That'll keep me going.", "You're alright, you.", "Good. Stick around."],
  chatty: ["Aw, thank you for saying that.", "You're so kind.", "That's really cheered me up.", "Oh, this is lovely to read.", "Ah, stop it, you'll make me blush."],
  formal: ["Thank you. That is kind of you to say.", "I am grateful you took the time to tell me.", "It is a pleasure to hear that.", "How kind. You have made my day.", "Comments like yours are why I carry on with these.", "You are very generous."],
  plain: ["Thank you, that's good to hear.", "Thanks for saying so.", "That's kind of you.", "Good to know it's landing.", "You've made my day."],
};

/** For the reel that gets thirty people typing "love this". Every line opens differently. */
export const MORE_KIND_WORDS: Lines = {
  dry: [
    "Careful. I'll get ideas.",
    "Nice of you. Suspicious, but nice.",
    "This is going straight to my head.",
    "Noted, framed, hung in the hallway.",
    "My inner critic would like a word with you.",
    "You didn't have to say that. Glad you did.",
    "Well, that's my ego fed for the week.",
    "Compliments make me nervous. Keep going.",
    "Right, I can retire now.",
    "Print that and sign it, please.",
    "Good. I was about to get modest.",
    "Is this about me? Checking. It is.",
    "Keep this up and I'll expect it.",
    "Who raised you so well?",
    "Accepted, with the usual awkwardness.",
  ],
  brisk: [
    "Made me smile, that.",
    "Glad you're here.",
    "Cheers. Now have a go yourself.",
    "Right answer.",
    "Keep them coming.",
    "Lovely. Tell a mate.",
    "Can't argue with that.",
    "Stop it. Go on, then, carry on.",
    "You've got good taste.",
    "Happy with that.",
    "Nice one.",
    "See you on the next one.",
    "Ta very much.",
    "Now tell me which bit you're trying first.",
    "Couldn't have put it better.",
  ],
  chatty: [
    "Screenshotting this for a rainy day.",
    "I'm grinning at my phone now.",
    "Eek, thank you!",
    "Can I keep this one forever?",
    "Well now I've gone all warm.",
    "How lovely are you?",
    "Bless you for that.",
    "This has made my whole week.",
    "My face hurts from smiling at this.",
    "Such a kind thing to say.",
    "Sending some of that right back to you.",
    "Now I want to make ten more.",
    "You absolute star.",
    "Ooh, that's put a spring in my step.",
    "Honestly, you lot are the best bit of doing this.",
  ],
  formal: [
    "Your comment has made me smile.",
    "What a pleasant thing to read.",
    "Such generous words. Thank you.",
    "I could not ask for a nicer comment.",
    "Good of you to say so.",
    "This was a lovely thing to come back to.",
    "My thanks for taking a moment to write.",
    "Always good to know that it reached someone.",
    "Words like that are a great encouragement.",
    "Reading that was a real pleasure.",
    "If only every comment were this kind.",
    "Please accept my thanks.",
    "Then I shall carry on.",
    "One does not tire of hearing that.",
    "A comment worth keeping. Thank you.",
    "Very kind, thank you.",
    "There is no better reason to carry on.",
    "With thanks, and a smile.",
    "So glad to hear it.",
    "Let me return the compliment. You are a lovely audience.",
    "Nothing pleases me more than hearing that.",
  ],
  plain: [
    "So glad you liked it.",
    "I really appreciate that.",
    "This made me smile.",
    "Always nice to hear.",
    "What a lovely comment.",
    "Happy to hear it.",
    "It's good to have you here.",
    "Really pleased you enjoyed it.",
    "Very kind of you.",
    "I'll keep them coming, then.",
    "Lovely to hear, thank you.",
    "Comments like this keep me going.",
    "Glad you stopped by.",
    "Nice of you to say.",
    "Ha, thank you.",
    "Great to have you watching.",
    "Cheers, that's nice of you.",
    "You're kind, thank you.",
    "Appreciate you saying that.",
    "Good to hear from you.",
  ],
};

/** For praise in a language the replies aren't written in. {thanks}: "Gracias". */
export const KIND_WORDS_ABROAD: Lines = {
  dry: ["{thanks}. Glad it travelled.", "{thanks}. That needed no translating.", "Thank you, and {thanksLower}."],
  brisk: ["{thanks}. Glad you're here.", "Got that. {thanks}.", "Thank you. {thanks}."],
  chatty: ["{thanks}! I'm so glad you liked it.", "Aw, {thanksLower}, that's so nice.", "Thank you, or {thanksLower}, or both."],
  formal: ["{thanks}. It is kind of you to write.", "{thanks}. I am glad it reached you.", "Thank you. That is very kind."],
  plain: ["{thanks}. I'm glad you liked it.", "{thanks}, that's kind.", "Thank you, that's good to hear."],
};
