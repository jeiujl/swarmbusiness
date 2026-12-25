import { readSpeaker } from "../../brief/speaker";
import { HAS_A_PRICE, WENT_WRONG } from "../../lexicons/teardown";
import { hash, unstop } from "../../text";
import type { TeardownGap, VoiceFact, VoiceProfile } from "../../types";
import { belongTogether } from "../bio-auditor/lanes";
import { findPhrases, tokenize } from "../bio-auditor/phrases";
import { TOPIC_INDEX } from "../bio-auditor/subject";
import { quote } from "../bio-auditor/tally";
import { figuresOf } from "../retention/script";
import { asksSomething, commonThing, hidesName, isTested, namesIt, promisesBig, saysPrice, saysWho, saysWhoNot, showsHow, wentWrong } from "./features";
import type { PostRead } from "./read";

/* ---------------------------- What this creator already has ------------ */

/** The parts of a profile that can fill a gap, each ready to quote. */
interface Material {
  /** "Fact or hype?" */
  verdict: string | null;
  /** "If you run a small business" */
  callout: string | null;
  /** "people who run a small business" */
  audience: string | null;
  /** "Here's what we're doing" */
  method: string | null;
  /** "Tell me what you'd throw on the tray." */
  question: string | null;
  /** The line where they said something went wrong. */
  snag: string | null;
  proof: string | null;
  /** Something they've put a price on, when `proof` isn't already using it. */
  price: string | null;
}

const TROUBLE = /\b(?:\d+ more|walked off|nothing happened|invented|burnt|burned|broke|died|dying|toast for|ruined|failed|wrong)\b/i;

/** The field a text keeps coming back to. */
function mainField(text: string): string | null {
  const counts = new Map<string, number>();
  for (const { group } of findPhrases(text, tokenize(text), TOPIC_INDEX)) counts.set(group, (counts.get(group) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** A stock cube proves nothing about a website builder, so facts only help when the posts are in the creator's own field. */
function isTheirField({ niche }: VoiceProfile, posts: readonly PostRead[]): boolean {
  const theirs = mainField([niche.label, ...niche.keywords].join(", "));
  const seen = mainField(posts.map(({ post }) => post.text).join("\n"));
  return !theirs || !seen || belongTogether(theirs, seen);
}

function readMaterial(voice: VoiceProfile | undefined, posts: readonly PostRead[]): Material {
  const none: Material = { verdict: null, callout: null, audience: null, method: null, question: null, snag: null, proof: null, price: null };
  if (!voice) return none;
  const speaker = readSpeaker(voice);
  const facts = isTheirField(voice, posts) ? voice.facts : [];
  const used = new Set<VoiceFact>();
  const take = (test: (item: VoiceFact) => boolean): VoiceFact | null => {
    const found = facts.find((item) => !used.has(item) && test(item)) ?? null;
    if (found) used.add(found);
    return found;
  };
  const confession = facts.length > 0 ? voice.habits.find((habit) => habit.id === "confession")?.example : undefined;
  const isTrouble = (text: string) => TROUBLE.test(text) || WENT_WRONG.test(text);
  const snag = take((item) => TROUBLE.test(item.text))?.quote ?? (confession && isTrouble(confession) ? confession : null);
  const priced = take((item) => /\b(?:pounds|dollars|euros)\b|[\u00A3$\u20AC]/.test(item.text));
  const proof = take((item) => item.kind === "count") ?? take((item) => item.kind === "credential" && /year/.test(item.text)) ?? take((item) => item.kind === "result");
  return {
    verdict: speaker.eitherOr?.text ?? null,
    callout: speaker.callout && speaker.callout.charAt(0).toUpperCase() + speaker.callout.slice(1),
    audience: voice.niche.audience,
    method: speaker.method && speaker.method.follows === "nothing" ? speaker.method.text : null,
    question: voice.phrases.find((phrase) => phrase.role === "closer" && /^(?:tell|show|send) me\b/i.test(phrase.text))?.example ?? null,
    snag: snag && unstop(snag),
    proof: proof?.text ?? null,
    price: priced?.text ?? null,
  };
}

/* ---------------------------- Counting what's missing ------------------ */

/** "None of the 4 names the tool", "Only 1 of 4 says who it's for". */
function lack(posts: number, doing: number, does: string, doVerb: string): string {
  if (doing > 0) return `Only ${doing} of ${posts} ${doing === 1 ? does : doVerb}.`;
  if (posts === 1) return `This post doesn't ${doVerb}.`;
  return posts === 2 ? `Neither post ${does}.` : `None of the ${posts} ${does}.`;
}

interface Candidate {
  id: string;
  title: string;
  evidence: string;
  idea: string;
  /** How much this creator already has to fill it with. */
  strength: number;
}

type Find = (posts: readonly PostRead[], mine: Material) => Candidate | null;

const count = (posts: readonly PostRead[], spot: (post: PostRead) => string | null) => posts.filter((post) => spot(post) !== null).length;
/** Missing means nobody does it, or one post out of a good handful. */
const isMissing = (doing: number, posts: number) => doing === 0 || (doing === 1 && posts >= 4);

const wrong: Find = (posts, { snag, method }) => {
  const doing = count(posts, wentWrong);
  if (!isMissing(doing, posts.length)) return null;
  return {
    id: "wrong",
    title: "Say what went wrong",
    evidence: lack(posts.length, doing, "says a single thing that went wrong", "say a single thing that went wrong"),
    idea: snag
      ? `Open on the part that didn't work. You've already got the line: "${snag}."`
      : `Open on [something that went wrong when you did it], then say what you'd do instead${method ? `. "${method}" is your way in` : ""}.`,
    strength: snag ? 3 : 1,
  };
};

const names: Find = (posts, { verdict }) => {
  const doing = count(posts, namesIt);
  const thing = commonThing(posts);
  if (thing === "one" || !isMissing(doing, posts.length) || count(posts, hidesName) < posts.length / 2) return null;
  return {
    id: "name",
    title: `Say which ${thing}`,
    evidence: lack(posts.length, doing, `says which ${thing} it's talking about`, `say which ${thing} it's talking about`),
    idea: verdict ? `Say the name in the first line and put it on screen. Then ask it "${verdict}"` : "Say the name in the first line and put it on screen. Nobody should have to comment to find out.",
    strength: verdict ? 3 : 2,
  };
};

/** The promise worth testing: one against the clock if there is one, or at least one with a number. */
const boldest = (promises: readonly string[]) =>
  promises.find((line) => /\b\d+ (?:seconds?|minutes?|mins|hours?|days?|weeks?)\b/i.test(line)) ?? promises.find((line) => figuresOf(line).length > 0) ?? promises[0]!;

/** Nobody should try a weight-loss claim on themselves because a content tool said so. */
const ABOUT_A_BODY = /\b(?:fat|weight|detox|cures?|heals?|pain|skin|sleep|anxiety|hormones?|supplements?|diet|fasting|gut|kg|lbs|immune|blood|acne|wrinkles?)\b/i;

const tests: Find = (posts, { proof }) => {
  const doing = count(posts, isTested);
  const made = posts.flatMap((post) => promisesBig(post) ?? []);
  const promises = made.length;
  if (promises === 0 || !isMissing(doing, posts.length)) return null;
  const bold = boldest(made);
  const promise = quote(unstop(bold).replace(/"/g, "'"), 80);
  const check = ABOUT_A_BODY.test(bold) ? "look up what's known about it, and say [what you found, and where]" : "try it on camera, and show [what happened when you tried it]";
  return {
    id: "test",
    title: "Show the test",
    evidence: `${promises} of ${posts.length} ${promises === 1 ? "makes" : "make"} a big promise. ${doing === 0 ? "None" : "Only 1"} shows it being checked.`,
    idea: proof
      ? `Take ${promise} and check it on camera. "${proof}" is more proof than any of them offers.`
      : `Take ${promise}, ${check}.`,
    strength: proof ? 3 : 1,
  };
};

const who: Find = (posts, { callout, audience }) => {
  const doing = count(posts, saysWho);
  if (!isMissing(doing, posts.length)) return null;
  return {
    id: "who",
    title: "Say who it's for",
    evidence: lack(posts.length, doing, "says who it's for", "say who it's for"),
    idea: callout ? `Start with "${callout}" and make the rest for them and nobody else.` : `Make one for ${audience ?? "[the person you had in mind]"} and nobody else, and say so in the first line.`,
    strength: callout || audience ? 3 : 0,
  };
};

const whoNot: Find = (posts, { audience }) => {
  const doing = count(posts, saysWhoNot);
  if (!isMissing(doing, posts.length)) return null;
  return {
    id: "who-not",
    title: "Say who should skip it",
    evidence: lack(posts.length, doing, "says who shouldn't bother", "say who shouldn't bother"),
    idea: audience ? `Make the one that talks somebody out of it. You speak to ${audience}, so say when it isn't worth their time.` : "Make the one that talks somebody out of it, and say what they should do instead.",
    strength: audience ? 1 : 0,
  };
};

const price: Find = (posts, { price: priced }) => {
  const doing = count(posts, saysPrice);
  const isForSale = posts.filter((post) => post.lines.some((line) => HAS_A_PRICE.test(line))).length > posts.length / 2;
  if (!isForSale || doing > 0) return null;
  return {
    id: "price",
    title: "Say what it costs",
    evidence: lack(posts.length, doing, "says what it costs", "say what it costs"),
    idea: priced ? `Put the price in the first line. You've done it before: "${priced}".` : "Put the price in the first line, and say whether you'd pay it again.",
    strength: priced ? 4 : 1,
  };
};

const how: Find = (posts, { method }) => {
  const doing = count(posts, showsHow);
  if (!isMissing(doing, posts.length)) return null;
  return {
    id: "how",
    title: "Show it being done",
    evidence: lack(posts.length, doing, "shows how it's done", "show how it's done"),
    idea: method ? `Do one on camera, start to finish. You've got the line for it: "${method}".` : "Do one on camera, start to finish, with the boring bit left in.",
    strength: method ? 2 : 0,
  };
};

const question: Find = (posts, { question: asked }) => {
  const doing = count(posts, asksSomething);
  const asking = posts.filter((post) => post.asks.length > 0).length;
  if (asking === 0 || !isMissing(doing, posts.length)) return null;
  return {
    id: "question",
    title: "Ask them something",
    evidence: `${asking} of ${posts.length} ${asking === 1 ? "ends" : "end"} by asking for something. ${doing === 0 ? "None" : "Only 1"} asks the viewer a question.`,
    idea: asked ? `End on a question you'd like answered. You already do: "${asked}"` : "End on a question you'd like the answer to.",
    strength: asked ? 2 : 0,
  };
};

const MOST = 3;

/** What nobody in the set does, best stocked first: a gap is only worth having if this creator can fill it. */
export function findGaps(posts: readonly PostRead[], voice?: VoiceProfile): TeardownGap[] {
  const readable = posts.filter((post) => post.isEnglish && post.lines.length > 0);
  if (readable.length === 0) return [];
  const mine = readMaterial(voice, readable);
  return [wrong, tests, names, who, price, how, question, whoNot]
    .flatMap((find) => find(readable, mine) ?? [])
    .sort((a, b) => b.strength - a.strength)
    .slice(0, readable.length === 1 ? 2 : MOST)
    .map(({ id, title, evidence, idea }, at) => ({
      id: `gap:${id}:${hash(idea)}`,
      title,
      evidence: readable.length === 1 && at === 0 ? `${evidence} One post isn't a pattern, so paste two or three more.` : evidence,
      idea,
    }));
}
