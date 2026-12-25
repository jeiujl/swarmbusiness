import type { ContentBrief, VoiceInput } from "@/lib/engine/types";

/**
 * Creators who sound nothing like Maya, for testing. If a phrase of hers turns
 * up in one of these voices, or everyone starts sounding the same, the engine
 * has learned the demo and not the job. All fictional.
 */
export interface TestVoice {
  input: VoiceInput;
  brief: ContentBrief;
}

/** Brisk, bossy, funny. Orders and fragments. Clear opener, turn and closer. */
export const TOMAS: TestVoice = {
  input: {
    creator: { name: "Tomas Reed", handle: "tomas.cooks.demo" },
    transcripts: [
      {
        id: "tomas-1",
        title: "Stop boiling gnocchi",
        text: "Listen. You do not need to boil gnocchi. I know what the packet says. The packet is wrong. Here's what we're doing. One tray. Gnocchi, cherry tomatoes, a whole bulb of garlic, more oil than you're comfortable with. Twenty five minutes at two hundred. That's it. The outside goes crispy, the tomatoes burst, and you've made a sauce without trying. I've got three kids and about forty minutes before somebody melts down, so if it needs two pans, I'm not making it. Grate some parmesan over it. Done. That's dinner. Tell me what you'd throw on the tray.",
      },
      {
        id: "tomas-2",
        title: "The four pound curry",
        text: "Listen. This curry costs four pounds and feeds five of us. I counted. Here's what we're doing. Onion, garlic, ginger, two tins of chickpeas, one tin of coconut milk. The trick is you fry the spices before anything wet goes in. One minute. Don't walk off. I walked off once and we had toast for dinner. If you're feeding a family on a budget, make double, because it's better on Wednesday than it is on Tuesday. Rice on the side. Done. That's dinner. Tell me what you'd throw in.",
      },
      {
        id: "tomas-3",
        title: "Free stock",
        text: "Listen. Stop throwing away your onion skins. I'm serious. Here's what we're doing. Get a freezer bag. Every time you cook, the ends go in the bag. Carrot tops, celery, onion skins, that sad bit of leek. When the bag's full, cover it with water and leave it on low for an hour. That's stock. Free stock. I haven't bought a stock cube since March. My eldest calls it bin soup, and he's had three bowls of it. If you're feeding a family, this is the easiest tenner you'll save all month. That's dinner sorted. Tell me what goes in your bag.",
      },
    ],
  },
  brief: {
    topic: "a whole roast chicken in the air fryer",
    claim: "you need an oven for a proper roast",
    did: "I put a whole chicken in the air fryer upside down for half an hour, then flipped it",
    found: "crispy skin all over, and it was done in fifty minutes",
    stakes: "nobody has two hours on a Tuesday",
    takeaway: "Start it breast side down and let it rest for ten minutes",
  },
};

/** Formal, warm, long sentences, no contractions, no catchphrases. */
export const INES: TestVoice = {
  input: {
    creator: { name: "Dr Ines Vale", handle: "ines.sleeps.demo" },
    transcripts: [
      {
        id: "ines-1",
        title: "You may not have insomnia",
        text: "Many of my patients arrive convinced that they have insomnia, when what they have is a very normal night that they have learned to worry about. It is entirely ordinary to wake two or three times before morning. What I would encourage you to do is to stop looking at the clock, because the arithmetic you do at three in the morning has never helped anyone sleep. In fourteen years of practice I have yet to meet a person who calmed down by working out how few hours were left. Turn the clock to the wall. Be patient with yourself. If you have been sleeping badly for more than three months, please do speak to your doctor, because there is good treatment available and you do not have to manage it alone.",
      },
      {
        id: "ines-2",
        title: "Can you catch up on sleep?",
        text: "I am often asked whether it is possible to catch up on sleep at the weekend. The honest answer is that it helps a little, and that it also makes Sunday night considerably harder. What I would encourage you to do is to keep your waking time within an hour of the usual one, even on a Saturday, and to take a short nap in the early afternoon if you need it. A body clock that took months to drift will not return in two nights. Be patient with yourself. You are not failing at sleep. You are recovering from a long period of not having enough of it.",
      },
      {
        id: "ines-3",
        title: "The glass of wine",
        text: "There is a widespread belief that a glass of wine helps you to sleep, and I understand why, because it does help you to fall asleep. What it takes away is the second half of the night. You will wake at four in the morning, rather warm and rather anxious, and you will not connect it to the wine. What I would encourage you to do is to try two weeks without it and to write down how you feel at ten in the morning, which tells you far more than how you feel at seven. Be patient with yourself. The first few nights are often worse before they are better.",
      },
    ],
  },
  brief: {
    topic: "whether melatonin gummies help you sleep",
    claim: "a stronger gummy works better",
    stakes: "taking more can leave you groggy the next morning",
  },
};

/** Auto-captions: no punctuation, no capitals, filler everywhere. */
export const BEX: TestVoice = {
  input: {
    creator: { name: "Bex", handle: "bex.grows.demo" },
    transcripts: [
      {
        id: "bex-1",
        title: "tomatoes splitting",
        text: "so everyone keeps asking me why their tomatoes are splitting and it's water it's always water like you forget for four days and then you drown them and the skin just goes nope so what i do is i water every other morning before work with a cup of tea in the other hand and i have not had a split tomato since june and i'm on a balcony i have like six pots so if i can do it you can do it",
      },
      {
        id: "bex-2",
        title: "basil keeps dying",
        text: "ok so your supermarket basil is not dying because you're bad at plants it's dying because there are like twenty plants in that one pot fighting each other so what i do is i split it into four pots and i give them a week to be dramatic and then they just go for it i got basil until october from one two pound pot on a balcony if you're a beginner start with this one it is so forgiving",
      },
      {
        id: "bex-3",
        title: "slugs",
        text: "so the slugs found the balcony i don't know how i am on the third floor they are so committed so what i do is i go out at night with a torch and i just move them i know i know but i tried the copper tape and i tried the beer and honestly the torch is the only thing that worked if you're a beginner do not buy anything yet just go outside at ten o'clock and look",
      },
    ],
  },
  brief: { topic: "growing potatoes in a bag on a balcony" },
};

/** One short transcript: not enough to be confident about anything. */
export const THIN: TestVoice = {
  input: {
    creator: { name: "", handle: "" },
    transcripts: [{ id: "thin-1", title: "", text: "Three things I check before I list a house. Roof, boiler, damp." }],
  },
  brief: { topic: "" },
};

export const TEST_VOICES = { TOMAS, INES, BEX, THIN };

/** Input that breaks careless code. Every skill has to take all of it without throwing. */
export const HARD_TEXTS: Record<string, string> = {
  empty: "",
  spaces: "   \n\n\t  ",
  oneWord: "hi",
  emojiOnly: "🔥🔥🔥 😂 👩‍💻",
  punctuationOnly: "?!... -- ,,, !!!",
  shouting: "STOP SCROLLING THIS IS THE ONLY VIDEO YOU NEED TODAY!!!!!!",
  noPunctuation: "so i was thinking about how nobody ever tells you this but the first draft is always bad and that is fine",
  spanish: "Bueno, hoy les cuento tres errores que cometí cuando abrí mi panadería. El primero me costó mucho dinero.",
  arabic: "مرحبا، اليوم سأخبركم عن ثلاثة أخطاء ارتكبتها.",
  japanese: "今日は三つの間違いについて話します。最初の間違いは高くつきました。",
  html: '<script>alert("x")</script><img src=x onerror=alert(1)> & "quotes" <b>bold</b>',
  markdown: "# Heading\n- one\n- two\n[link](javascript:alert(1)) `code` | a | b |",
  brackets: "[ ] [tool name] [[nested]] ] [ [",
  regexy: "Cost is $1,000 (or more?) *really* a+b=c ^start end$ \\d+ .* [a-z]",
  zeroWidth: "he\u200Bllo\u00A0wor\uFEFFld \u2028 line",
  longWord: "a".repeat(3000),
  long: "This is a normal sentence about baking bread at home. ".repeat(900),
};
