import { describe, expect, it } from "vitest";
import { AI_TELLS } from "@/lib/engine/lexicons/ai-tells";
import { findTells, humanize } from "@/lib/engine/skills/humanizer";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { words } from "@/lib/engine/text";
import type { TellCategory, VoiceOverrides } from "@/lib/engine/types";
import { MAYA } from "@/lib/fixtures/maya";
import { HARD_TEXTS, TEST_VOICES } from "../fixtures/voices";

const mayaWith = (overrides?: VoiceOverrides) => cloneVoice({ creator: MAYA.creator, transcripts: MAYA.transcripts, overrides });
const maya = mayaWith();
const tomas = cloneVoice(TEST_VOICES.TOMAS.input);
const ines = cloneVoice(TEST_VOICES.INES.input);
const bex = cloneVoice(TEST_VOICES.BEX.input);

const kinds = (text: string) => findTells(text).map((flag) => flag.category);
const fix = (text: string) => humanize({ text }).after.text;
const spaced = (text: string) => ` ${words(text.toLowerCase()).join(" ")} `;

describe("findTells", () => {
  it.each<[string, TellCategory]>([
    ["Let's delve into the numbers.", "throat-clearing"],
    ["I delved into the numbers.", "buzzword"],
    ["This pan is a game-changer.", "hype"],
    ["Unlock your potential with clay.", "buzzword"],
    ["It will elevate your mornings.", "buzzword"],
    ["In today's fast-paced world, bread is slow.", "stock-phrase"],
    ["The bag is smart, simple, and stylish.", "rule-of-three"],
    ["We leveraged the list.", "buzzword"],
    ["Harness the power of beans.", "buzzword"],
    ["Supercharge your compost.", "buzzword"],
    ["A seamless checkout.", "buzzword"],
    ["It streamlines my week.", "buzzword"],
    ["It empowers parents to cook.", "buzzword"],
    ["We embarked on a renovation.", "buzzword"],
    ["Start your fitness journey now.", "buzzword"],
    ["The town is a rich tapestry of cafes.", "buzzword"],
    ["I'm new to the realm of bread.", "buzzword"],
    ["The marketing landscape shifted.", "buzzword"],
    ["The queue is a testament to their pastries.", "buzzword"],
    ["A robust shelf.", "buzzword"],
    ["Cutting-edge ovens cost £900.", "buzzword"],
    ["This will revolutionize lunch.", "hype"],
    ["Transform your mornings.", "hype"],
    ["Take your garden to the next level.", "hype"],
    ["Let's dive in!", "throat-clearing"],
    ["It's important to note that the oven runs hot.", "throat-clearing"],
    ["When it comes to rice, rinse it.", "throat-clearing"],
    ["At the end of the day, it's only paint.", "throat-clearing"],
    ["But what if I told you it took four minutes?", "stock-phrase"],
    ["It's not just a mug, it's a statement.", "contrast-pivot"],
    ["It doesn't just clean, it polishes.", "contrast-pivot"],
    ["It's not only cheap but also quick.", "contrast-pivot"],
    ["Success isn't about luck. It's about lists.", "contrast-pivot"],
    ["Whether you're a beginner or a pro, start here.", "stock-phrase"],
    ["Look no further.", "stock-phrase"],
    ["The possibilities are endless.", "stock-phrase"],
    ["Don't wait, order today.", "sign-off"],
    ["In conclusion, buy the cheaper drill.", "throat-clearing"],
    ["I hope this finds you well.", "sign-off"],
    ["Feel free to ask.", "sign-off"],
    ["The result? Fourteen jars of jam.", "throat-clearing"],
    ["🌅 Wake up\n💧 Drink water\n📖 Read", "emoji-bullets"],
    ["Big news today. 🚀", "emoji-bullets"],
  ])("catches %j as %s", (text, category) => {
    expect(kinds(text)).toContain(category);
  });

  it.each([
    "Unlock your phone and open settings.",
    "A robust test takes ten minutes.",
    "The evidence is robust.",
    "The journey took four hours, so I took a book.",
    "Our train journey was late.",
    "Navigate to settings, then privacy.",
    "Flour, water and salt. That's the whole recipe.",
    "We bake bread, cakes and pies.",
    "I felt happy, tired and hungry.",
    "Elevate your legs for ten minutes.",
    "I put the harness on the dog.",
    "You have more leverage than you think when renting.",
    "Take the stairs to the next level.",
    "Wash the brushes at the end of the day.",
    "Tell me whether you're a morning person or a night person.",
    "Don't wait for the timer, check it at 20 minutes.",
    "I paint landscapes.",
    "It isn't burnt, it's caramelised.",
    "The tool isn't bad. It just doesn't know you.",
    "Don't just stand there.",
    "I transformed my kitchen in two days.",
    "We embarked on the ferry at noon.",
    "I bought the cheap one — it broke in a week.",
    "New drop tonight ✨",
    "Let's dive into the pool.",
    "We said goodbye to our old dog.",
  ])("leaves the honest use alone: %j", (text) => {
    expect(findTells(text)).toEqual([]);
    expect(fix(text)).toBe(text);
  });

  it.each([
    'She said the word elevate and I left.',
    'My friend said "this is a game-changer" and meant it.',
    "Words I never want to read again: delve, elevate and unlock.",
    "Stop saying game-changer.",
    "Use code ELEVATE at the till.",
    "Comment UNLOCK and I'll reply with the recipe.",
    "It's all at https://unlock.example/elevate and @delve.demo #gamechanger",
    "I run Elevate Fitness in Leeds and we open at 6.",
    "Elevate Fitness opens at 6.",
    "Coffee at Unlock Café",
    'Joe wrote:\n"Ana was a game-changer.\nShe unlocked our potential."\nI framed it.',
    "\u00ABUnlock your potential\u00BB, said the poster.",
  ])("leaves words that are quoted, named or typed in: %j", (text) => {
    expect(findTells(text)).toEqual([]);
    expect(fix(text)).toBe(text);
  });

  it.each([
    "Our journey to Rome took three days.",
    "On our journey through the Alps we stopped for cheese.",
    "Map your customer journey in three steps.",
    "It was the journey of a lifetime.",
    "Add a touch of salt at the end.",
    "Get ready to leave at six.",
    "Every dog is different, so start with five minutes.",
    "Every scar tells a story, and mine is about a can opener.",
    "If you are enough of a fan, you'll know this one.",
    "Own your power tools before you own your house.",
    "Let's face it together on Friday.",
    "That's a beautiful new chapter in the book.",
    "It wasn't the pan. It wasn't the heat. It was the butter.",
    "No belt, no knee sleeves, no nonsense.",
    "You don't need a £900 mattress. You need a dark room.",
    "I'm so excited to share this cake with my sister.",
    "Your brand deserves better than template number 41.",
    "With more leverage we went into the talks at nine.",
    "I indulged in nine brownies and regret two.",
    "Pack light:\n— one jumper\n— two shirts",
  ])("knows an ordinary sentence when it sees one: %j", (text) => {
    expect(findTells(text)).toEqual([]);
  });

  it.each(["Unlock Your Potential in 5 Days", "This is a Game-Changer for me.", "- Elevate your brand today", "✨ Unlock new ideas"])("isn't fooled by capitals: %j", (text) => {
    expect(findTells(text)).not.toEqual([]);
  });

  it("finds nothing in any creator's own transcripts", () => {
    for (const transcript of MAYA.transcripts) expect(findTells(transcript.text, maya)).toEqual([]);
    for (const { input } of Object.values(TEST_VOICES)) {
      const voice = cloneVoice(input);
      for (const transcript of input.transcripts) expect(findTells(transcript.text, voice)).toEqual([]);
    }
  });

  it("allows one em dash in ninety words and no more", () => {
    const filler = "I walked to the shop and back and bought two lemons for the cake. ".repeat(8);
    expect(kinds("The pan was cheap — it lasted — I still have it.").filter((kind) => kind === "em-dash")).toHaveLength(2);
    expect(kinds(`The pan was cheap — it lasted. ${filler}I still have it — somewhere.`)).toEqual([]);
  });

  it("returns exact words, in order, never overlapping, each with a reason", () => {
    for (const text of [MAYA.roughDraft, MAYA.bio.bio, ...MAYA.competitorPosts.map((post) => post.text)]) {
      let last = 0;
      const flags = findTells(text, maya);
      expect(new Set(flags.map((flag) => flag.id)).size).toBe(flags.length);
      for (const flag of flags) {
        expect(text.slice(flag.start, flag.end)).toBe(flag.text);
        expect(flag.start).toBeGreaterThanOrEqual(last);
        expect(flag.reason).toMatch(/[.?!]$/);
        last = flag.end;
      }
    }
  });

  describe("with a creator's avoid list", () => {
    it("gives their own reason for a word they mock", () => {
      const [flag] = findTells("This planner is a game-changer.", maya);
      expect(flag).toMatchObject({ category: "avoid-list", severity: "strong", reason: expect.stringContaining("I let AI write my captions") });
      expect(findTells("This planner is a game-changer.", tomas)[0]?.category).toBe("hype");
    });

    it("catches every form of a word they added", () => {
      const voice = mayaWith({ avoidAdded: ["hustle"] });
      expect(findTells("I hustled, she hustles, we are hustling.", voice).map((flag) => flag.text)).toEqual(["hustled", "hustles", "hustling"]);
      expect(findTells("I hustled.", maya)).toEqual([]);
    });

    it("takes their word over the shared list, even for an honest use", () => {
      expect(findTells("Unlock your phone.", mayaWith({ avoidAdded: ["unlock"] }))).toHaveLength(1);
    });

    it("leaves alone a stock phrase that is really how they talk", () => {
      const talk = (rest: string) => `Let's dive in. ${rest} That's the lot.`;
      const voice = cloneVoice({
        creator: { name: "Kit", handle: "kit.demo" },
        transcripts: [talk("Three knots today."), talk("Bowline first."), talk("Now the reef knot.")].map((text, index) => ({ id: `k${index}`, title: "", text })),
      });
      expect(findTells("Let's dive in. Two knots today.")).toHaveLength(1);
      expect(findTells("Let's dive in. Two knots today.", voice)).toEqual([]);
    });
  });
});

describe("the word list", () => {
  it("has breadth, and says why for every entry", () => {
    expect(AI_TELLS.length).toBeGreaterThanOrEqual(90);
    expect(new Set(AI_TELLS.map((tell) => tell.id)).size).toBe(AI_TELLS.length);
    for (const tell of AI_TELLS) {
      expect(tell.reason).toMatch(/[.?!"]$/);
      expect(Object.keys(tell.forms).length).toBeGreaterThan(0);
      for (const form of Object.keys(tell.forms)) expect(form).toBe(form.toLowerCase());
    }
  });

  it("never replaces one tell with another", () => {
    for (const tell of AI_TELLS) {
      for (const to of Object.values(tell.forms)) if (to) expect(findTells(to), to).toEqual([]);
    }
  });
});

describe("Maya's rough draft", () => {
  const report = humanize({ text: MAYA.roughDraft, voice: maya });
  const after = report.after.text;

  it("keeps the real story", () => {
    for (const fact of ["AI planner", "made-up bakery", "30 posts", "one click", "11 of them", "the same tip in a different hat", "review each post"]) expect(after).toContain(fact);
  });

  it("loses the padding", () => {
    expect(after).not.toMatch(/fast-paced|overwhelming|told you|game|creativity|delve|elevate|scalable|important to note|authenticity|wait|embark|journey|—|🚀/i);
    expect(report.after.words).toBeLessThan(45);
    expect(report.naturalness).toEqual({ before: 5, after: 100 });
  });

  it("reads as whole sentences and not as a text with holes", () => {
    expect(after).toBe(
      "This AI planner saves time. I gave it a made-up bakery and got 30 posts in one click. 11 of them were the same tip in a different hat. You should still review each post.",
    );
  });

  it("doesn't sprinkle in her catchphrases", () => {
    for (const phrase of maya.phrases) expect(after).not.toContain(phrase.text);
  });

  it("asks for the fact the claim is missing", () => {
    expect(report.needsYou).toEqual([expect.stringContaining('"saves time"')]);
  });

  it("says what each phrase became", () => {
    const became = Object.fromEntries(report.before.flags.map((flag) => [flag.text, flag.replacement]));
    expect(became["doesn't just save time"]).toBe("saves time");
    expect(became["a game-changer"]).toBeNull();
    expect(became["Let's delve into"]).toBeNull();
    expect(report.summary).toBe(`18 phrases changed, ${report.before.words - report.after.words} words cut.`);
  });
});

/** Before, and the edit a careful person would sign. */
const EDITS: readonly (readonly [string, string, string])[] = [
  [
    "a LinkedIn post",
    "I'm thrilled to announce that I've joined Northwind as Head of Product! 🚀\n\nThis journey has been nothing short of transformative. In today's ever-evolving landscape, leadership isn't just about managing people — it's about empowering them to unlock their full potential.\n\nI'm humbled and honored to work alongside such a talented team.",
    "I've joined Northwind as Head of Product!\n\nI'm happy to work alongside such a talented team.",
  ],
  [
    "a product caption",
    "Meet the Oslo mug: a seamless blend of style, comfort, and functionality. Crafted from robust stoneware, it holds 350ml and survives the dishwasher. Elevate your morning coffee ritual and take your kitchen to the next level. Whether you're a coffee connoisseur or a casual sipper, this mug is a game-changer. £18, ships Tuesday.",
    "Meet the Oslo mug. Crafted from solid stoneware, it holds 350ml and survives the dishwasher. £18, ships Tuesday.",
  ],
  [
    "an email",
    "Hi Priya,\n\nI hope this email finds you well. I wanted to reach out regarding the photos from Saturday. It's important to note that the files expire on 14 March, so please don't hesitate to download them before then.\n\nBest,\nDan",
    "Hi Priya,\n\nI wanted to reach out regarding the photos from Saturday. The files expire on 14 March, so please download them before then.\n\nBest,\nDan",
  ],
  [
    "a bio",
    "Passionate about helping busy mums unlock their potential | On a mission to empower 1,000 women | DM me to start your journey",
    "Passionate about helping busy mums | Trying to help 1,000 women | DM me to start",
  ],
  [
    "a list with emoji bullets",
    "Here's my morning:\n\n🌅 Wake up at 6\n💧 Drink a glass of water\n📖 Read ten pages\n\nDon't wait — start today!",
    "Here's my morning:\n\nWake up at 6\nDrink a glass of water\nRead ten pages",
  ],
  [
    "a chat window left in",
    "Certainly! Here's a caption for your post:\n\nSunday reset. Sheets washed, fridge cleared, phone in a drawer until 4.\n\nLet me know if you'd like me to make any changes!",
    "Sunday reset. Sheets washed, fridge cleared, phone in a drawer until 4.",
  ],
  [
    "a pivot with a fact behind it",
    "This knife doesn't just slice onions — it dices them in four seconds. It's not just sharp, it's the sharpest one I tested out of 12.",
    "This knife slices onions, and it dices them in four seconds. It's the sharpest one I tested out of 12.",
  ],
  [
    "news dressed up as a question",
    "What if I told you that you could cook rice in the oven? No pan, no stirring. 25 minutes at 200.",
    "You can cook rice in the oven. No pan, no stirring. 25 minutes at 200.",
  ],
  [
    "a verdict that hides the name",
    "This app is a game-changer. It seamlessly integrates with your calendar. I use it to book 14 calls a week.",
    "This app works with your calendar. I use it to book 14 calls a week.",
  ],
  [
    "a course",
    "Ready to take your photography to the next level? 8 weeks, 12 people, live on Thursdays. Don't miss out!",
    "Ready to improve your photography? 8 weeks, 12 people, live on Thursdays.",
  ],
  [
    "dashes everywhere",
    "My sister — the one who hates cooking — made this twice last week. She used frozen peas — not fresh. It took her 15 minutes — including the washing up.",
    "My sister, the one who hates cooking, made this twice last week. She used frozen peas, not fresh. It took her 15 minutes, including the washing up.",
  ],
  [
    "a fact inside the opener",
    "In a world where 80% of posts get no replies, mine got 40.",
    "80% of posts get no replies. Mine got 40.",
  ],
  [
    "somebody else's journey",
    "Writing a book is a journey. It took me 4 years, 11 drafts and one very patient sister.",
    "Writing a book takes time. It took me 4 years, 11 drafts and one very patient sister.",
  ],
  [
    "a numbered list, which can't lose a line",
    "3 ways to elevate your brand:\n\n1. Unlock your creativity\n2. Post one photo of your actual desk\n3. Leverage email",
    "3 ways to improve your brand:\n\n1. Have better ideas\n2. Post one photo of your actual desk\n3. Use email",
  ],
  [
    "shouting",
    "THIS IS A GAME-CHANGER. I CUT MY MEAL PREP FROM 3 HOURS TO 50 MINUTES.",
    "I CUT MY MEAL PREP FROM 3 HOURS TO 50 MINUTES.",
  ],
  [
    "someone who never uses capitals",
    "in today's fast-paced world, it's hard to slow down. i started walking to work in march. it's been a game-changer",
    "it's hard to slow down. i started walking to work in march.",
  ],
  [
    "stacked hype",
    "This is the most mind-blowing, jaw-dropping, life-changing banana bread. 3 bananas, 1 bowl, 50 minutes at 170.",
    "This is the best banana bread. 3 bananas, 1 bowl, 50 minutes at 170.",
  ],
  [
    "platitudes",
    "✨ Embrace the journey, trust the process, and watch the magic happen! ✨ Every step forward is a step toward growth. 💪 What's one small win you're celebrating today? 👇 #Growth",
    "What's one small win you're celebrating today? 👇 #Growth",
  ],
  [
    "a sale, without losing its first line to an emoji",
    "Our biggest sale of the year is HERE! 🎉 Don't miss this incredible opportunity to elevate your wardrobe. 30% off everything until Sunday. Use code ELEVATE30.",
    "Our biggest sale of the year is HERE! 🎉 30% off everything until Sunday. Use code ELEVATE30.",
  ],
  [
    "a class sold as a journey",
    "Join me for a transformative 6-week journey into mindfulness, movement, and self-discovery. Tuesdays, 6pm, St Mark's Hall. £48.",
    "Join me for 6 weeks of mindfulness, movement, and self-discovery. Tuesdays, 6pm, St Mark's Hall. £48.",
  ],
  [
    "a business that isn't about the numbers",
    "I had a vision: to revolutionize the way people think about socks. Today, we've sold over 12,000 pairs. But it's not about the numbers. It's about the stories behind them. A nurse in Hull wears the lemon ones on every night shift.",
    "I had a vision: to change the way people think about socks. Today, we've sold over 12,000 pairs. A nurse in Hull wears the lemon ones on every night shift.",
  ],
  [
    "a promise with real things behind it",
    "This guide has you covered: from choosing a primer to sanding the edges. Trust the process, measure twice and cut once. If you're worried about grouting round a bath, look no further. I've done 9.",
    "From choosing a primer to sanding the edges. Measure twice and cut once. Worried about grouting round a bath? I've done 9.",
  ],
  [
    "a job ad, where the pace is part of the job",
    "We're looking for a passionate, driven, and innovative baker. If you thrive in a fast-paced environment, we'd love to hear from you. £28,000, four days a week.",
    "We're looking for a driven baker. If you thrive in a fast-paced environment, we'd love to hear from you. £28,000, four days a week.",
  ],
  [
    "a review with nothing in it but feelings",
    "There's something truly magical about curling up with a story that transports you to another world. This month, I read 4 books, and each one left an indelible mark on my heart. My favourite? \"The Salt Path\". It's a poignant testament to the resilience of the human spirit, and I couldn't put it down.",
    "I love curling up with a story that takes you somewhere else. This month, I read 4 books, and each one stayed with me. My favourite? \"The Salt Path\". It says a lot about how tough people are, and I couldn't put it down.",
  ],
  [
    "what is true of everybody, and keeps who is speaking",
    "At Fern & Fell, we understand that every love story is unique. That's why we take the time to get to know you, capturing the moments that matter most. 2027 dates are now open.",
    "At Fern & Fell, we take the time to get to know you, capturing the best bits. 2027 dates are now open.",
  ],
  [
    "a pep talk around a true story",
    "Fast forward to today: I run a shop with 4 staff, and I've helped 340 women do the same. The secret? It wasn't luck. It wasn't talent. It was mindset. If you're ready to step into your power and create a life you love, my programme is for you. Doors close Friday.",
    "Today I run a shop with 4 staff, and I've helped 340 women do the same. If you're ready to trust yourself and change things, my programme is for you. Doors close Friday.",
  ],
  [
    "a run-up along with the line it announced",
    "Motherhood is a beautiful, messy, and exhausting journey. But remember: you can't pour from an empty cup. Today, I invite you to take 5 minutes just for you.",
    "Motherhood is beautiful, messy, and exhausting. Today, take 5 minutes just for you.",
  ],
  [
    "a sentence that kept walking",
    "Planning lessons can take hours, but it doesn't have to. This template cuts the whole process to 20 minutes, allowing you to focus on what truly matters: your students.",
    "Planning lessons can take hours. This template cuts the whole process to 20 minutes, so you can focus on your students.",
  ],
  [
    "an announcement of an announcement, emoji and all",
    "We're so excited to finally share this with you!! 🎉🎉🎉\n\n12 pieces. 100% linen. We poured our hearts into every stitch.",
    "12 pieces. 100% linen. We worked hard on every stitch.",
  ],
  [
    "a brochure down to the place",
    "Tucked away in the hills of northern Portugal, Ponte de Lima is a picturesque town. It's the perfect escape from the hustle and bustle of everyday life. The market dates back to 1125.",
    "In the hills of northern Portugal, Ponte de Lima is a pretty town. It's a good break from the rush. The market dates back to 1125.",
  ],
  [
    "a thank-you letter from an egg",
    "Oil the pan and your eggs will thank you. It takes 4 minutes.",
    "Oil the pan. It takes 4 minutes.",
  ],
  [
    "two claims out of not only and also",
    "This pan isn't only light, it's also cheap. £9, and it has lasted 6 years.",
    "This pan is light, and it's also cheap. £9, and it has lasted 6 years.",
  ],
  [
    "a dash used as a bullet",
    "Pack light:\n— one jumper\n— two shirts\n— no umbrella",
    "Pack light:\n— one jumper\n— two shirts\n— no umbrella",
  ],
];

describe("humanize", () => {
  it.each(EDITS)("edits %s", (_, before, after) => {
    expect(fix(before)).toBe(after);
  });

  it.each([
    ["Join me on my fitness journey.", "Join me while I work on my fitness."],
    ["I began my running journey in 2019.", "I started running in 2019."],
    ["She's on a weight loss journey and she's lost 9kg.", "She's working on her weight loss and she's lost 9kg."],
    ["Where are you on your skincare journey?", "Where are you with your skincare?"],
    ["This is my sobriety journey. Day 41.", "This is my sobriety story. Day 41."],
    ["I'm on a journey to lose 10kg by June.", "I'm trying to lose 10kg by June."],
    ["Follow me on my journey to 100 loaves.", "Follow me on my way to 100 loaves."],
    ["Our journey to becoming parents took 4 years.", "Becoming parents took 4 years."],
    ["My journey began in a tiny flat in 2019.", "I started in a tiny flat in 2019."],
    ["Your journey to better skin starts with water. I drink 2 litres.", "Better skin starts with water. I drink 2 litres."],
  ])("says what the journey was about: %j", (before, after) => {
    expect(fix(before)).toBe(after);
  });

  it.each([
    ["When it comes to sourdough, patience beats every gadget.", "With sourdough, patience beats every gadget."],
    ["When it comes to choosing a primer, cheap is fine.", "When you're choosing a primer, cheap is fine."],
    ["When it comes to choosing paint, I'm hopeless.", "When I'm choosing paint, I'm hopeless."],
    ["I'm hopeless when it comes to choosing paint.", "I'm hopeless at choosing paint."],
    ["We leveraged three old posts into a guide.", "We turned three old posts into a guide."],
    ["I'm here to empower women to negotiate their pay.", "I'm here to help women negotiate their pay."],
    ["She felt empowered to ask for more.", "She felt able to ask for more."],
    ["This cardigan is a testament to 60 hours of knitting.", "This cardigan took 60 hours of knitting."],
    ["This mug is a testament to how stubborn I am.", "This mug shows how stubborn I am."],
    ["Elevate your morning coffee with a pinch of salt.", "Try a pinch of salt for your morning coffee."],
    ["Elevate your brand with this free template.", "Try this free template."],
    ["Batch cooking was the game-changer that gave me my Sundays back.", "Batch cooking was the thing that gave me my Sundays back."],
    ["Let's dive into the fascinating world of bees.", "Let's talk about bees."],
    ["I'm so excited to share this recipe with you.", "Here's this recipe."],
    ["We're thrilled to share our 2027 dates with you all!", "Here are our 2027 dates!"],
    ["The result? 40 orders.", "The result: 40 orders."],
  ])("picks words that fit the sentence: %j", (before, after) => {
    expect(fix(before)).toBe(after);
  });

  it("leaves a text with no tells exactly as it was", () => {
    const text = "I tried the copper tape. I tried the beer. The torch is the only thing that worked,  so now I go out at ten o'clock.\r\n\r\nEleven slugs last night.";
    for (const voice of [undefined, maya, ines]) {
      const report = humanize({ text, voice });
      expect(report.after).toEqual({ text, words: report.before.words, changes: [] });
      expect(report.before.flags).toEqual([]);
      expect(report.naturalness).toEqual({ before: 100, after: 100 });
      expect(report.summary).toMatch(/nothing was changed/);
    }
  });

  it("leaves a gap to fill when there was nothing but tells", () => {
    const report = humanize({
      text: "In today's fast-paced world, it's more important than ever to unlock your full potential. Embark on a transformative journey and elevate your life to new heights. The possibilities are endless. So what are you waiting for? 🚀✨",
    });
    expect(report.after.text).toMatch(/^\[[a-z][^\]]+\]$/);
    expect(report.needsYou).toHaveLength(1);
    expect(report.before.flags.every((flag) => flag.replacement === null)).toBe(true);
  });

  it("matches contractions to the voice", () => {
    const text = "It's important to note that you're not alone. I do not know anyone who has done it. We've met 12 people who are trying.";
    expect(humanize({ text, voice: ines }).after.text).toBe("You are not alone. I do not know anyone who has done it. We have met 12 people who are trying.");
    expect(humanize({ text, voice: maya }).after.text).toBe("You're not alone. I don't know anyone who has done it. We've met 12 people who are trying.");
    expect(fix(text)).toBe("You're not alone. I do not know anyone who has done it. We've met 12 people who are trying.");
  });

  it("keeps the thought when only a word is banned", () => {
    const voice = mayaWith({ avoidAdded: ["hustle", "foodie", "literally", "use"] });
    const report = humanize({ text: "My sister is still hustling. I literally cried. Every foodie in Leeds was there. We leverage our freezer.", voice });
    expect(report.after.text).toBe("My sister is still working. I cried. Every [another word] in Leeds was there. We make the most of our freezer.");
    expect(report.needsYou).toEqual([expect.stringContaining('"foodie"')]);
  });

  it("asks where a borrowed statistic came from", () => {
    const report = humanize({ text: "Did you know that 80% of consumers research online before buying? I redo my shop photos every January." });
    expect(report.after.text).toBe("80% of consumers research online before buying. I redo my shop photos every January.");
    expect(report.needsYou).toEqual([expect.stringContaining('"80% of consumers"')]);
  });

  it("scores the way the skill does it by hand", () => {
    expect(humanize({ text: "Let's dive in. I made 12 loaves on Tuesday." }).naturalness).toEqual({ before: 92, after: 100 });
    expect(humanize({ text: "Moreover, I made 12 loaves on Tuesday." }).naturalness).toEqual({ before: 96, after: 100 });
    const even = "I bought six green apples today. I washed them in the sink. I cut them on the board. I put them in the pan. I ate them with my hands.";
    expect(humanize({ text: even }).naturalness.after).toBe(90);
    expect(humanize({ text: even }).needsYou).toEqual([expect.stringContaining("same length")]);
  });
});

/** Everything a rewrite has to get right, whatever it was given. */
const PASSAGES = [...EDITS.map(([, before]) => before), MAYA.roughDraft, MAYA.roughScript, MAYA.bio.bio, ...MAYA.competitorPosts.map((post) => post.text)];
const VOICES = { none: undefined, maya, tomas, ines, bex, picky: mayaWith({ avoidAdded: ["use", "smooth", "improve", "big help"] }) };

describe.each(Object.entries(VOICES))("every rewrite in the %s voice", (_, voice) => {
  it("has no tells left, and a second pass changes nothing", () => {
    for (const text of PASSAGES) {
      const { after } = humanize({ text, voice });
      expect(findTells(after.text, voice), after.text).toEqual([]);
      expect(humanize({ text: after.text, voice }).after.text).toBe(after.text);
    }
  });

  it("keeps every number, name, tag, link and quote", () => {
    const facts = (text: string) => text.match(/https?:\/\/\S+[\w/]|[@#][\w.]*\w|£?\d[\d.,:]*\d|£?\d|"[^"\n]+"/g) ?? [];
    for (const text of PASSAGES) expect(facts(humanize({ text, voice }).after.text)).toEqual(facts(text));
  });

  it("points every change at the new text, and everything else is the original", () => {
    for (const text of PASSAGES) {
      const { before, after } = humanize({ text, voice });
      const ids = new Set(before.flags.map((flag) => flag.id));
      let kept = "";
      let last = 0;
      for (const { start, end, flagIds } of after.changes) {
        expect(start).toBeGreaterThanOrEqual(last);
        expect(end).toBeGreaterThan(start);
        expect(end).toBeLessThanOrEqual(after.text.length);
        expect(after.text.slice(start, end).trim()).toBe(after.text.slice(start, end));
        expect(flagIds.length === 0 || flagIds.some((id) => ids.has(id))).toBe(true);
        kept += `${after.text.slice(last, start)} `;
        last = end;
      }
      kept += after.text.slice(last);
      const original = words(text.toLowerCase());
      let at = 0;
      for (const word of words(kept.toLowerCase())) {
        at = original.indexOf(word, at) + 1;
        expect(at, `"${word}" was added without being marked`).toBeGreaterThan(0);
      }
    }
  });

  it("shows where each replaced phrase ended up", () => {
    for (const text of PASSAGES) {
      const { before, after } = humanize({ text, voice });
      for (const flag of before.flags) if (flag.replacement) expect(spaced(after.text)).toContain(spaced(flag.replacement).trim());
    }
  });
});

describe("anything people paste", () => {
  it.each(Object.entries(HARD_TEXTS))("survives %s", (_, text) => {
    const started = performance.now();
    const report = humanize({ text, voice: maya });
    expect(performance.now() - started).toBeLessThan(400);
    expect(report.before.text).toBe(text);
    expect(findTells(report.after.text, maya)).toEqual([]);
    expect(humanize({ text: report.after.text, voice: maya }).after.text).toBe(report.after.text);
  });

  it("stays quick on a long text full of tells", () => {
    const started = performance.now();
    const { after } = humanize({ text: `${MAYA.roughDraft} `.repeat(50), voice: maya });
    expect(performance.now() - started).toBeLessThan(1500);
    expect(findTells(after.text, maya)).toEqual([]);
  });

  it("gives the same answer every time", () => {
    expect(humanize({ text: MAYA.roughDraft, voice: maya })).toEqual(humanize({ text: MAYA.roughDraft, voice: maya }));
  });
});
