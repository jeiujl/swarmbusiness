import { figuresIn } from "../../brief/place";
import { BIG_PROMISE, FEAR, FOR_SOMEBODY, PRICE, SCARCITY, SECRET, TESTED, WENT_WRONG } from "../../lexicons/teardown";
import { SELLING } from "../../lexicons/cta";
import type { HookFormulaId, PostFormatId } from "../../rubrics";
import { askKind } from "../retention/clauses";
import { keysOf } from "../retention/script";
import { isGated, isTested, promisesBig } from "./features";
import { listOf } from "../bio-auditor/tally";
import { countSteps, hidesItems, saysItsFirstPerson, type PostRead } from "./read";

/** Which kind of post it is. When the whole point is the ask, the ask decides. */
export function formatOf(post: PostRead, formula: string): PostFormatId {
  const kinds = post.asks.map(askKind);
  const isTrade = post.asks.some((ask) => /^(?:comment|dm|message)\b/i.test(ask));
  if (isGated(post) && isTrade) return "comment-bait";
  if (countSteps(post) > 0) return "tutorial";
  if (post.items.length >= 3 || formula === "list") return "listicle";
  if (isTested(post)) return "demo";
  if (saysItsFirstPerson(post) >= 3) return "story";
  if (formula === "contrarian") return "hot-take";
  const sells = keysOf(post.post.text).some((key) => SELLING.has(key));
  if (sells || (promisesBig(post) && kinds.some((kind) => kind === "link" || kind === "follow" || kind === "save"))) return "promo";
  return "talking-head";
}

const OPENINGS: Readonly<Record<HookFormulaId, string>> = {
  "claim-on-trial": "Opens on a claim",
  "number-result": "Opens on a number",
  "costly-mistake": "Opens on a mistake",
  contrarian: "Opens by writing something off",
  "direct-question": "Opens with a question",
  callout: "Opens by calling somebody out",
  "story-drop": "Opens on something they did",
  list: "Opens on a count",
  secret: "Opens by talking it up",
  command: "Opens with an order",
};

const BEATS: readonly (readonly [RegExp, string])[] = [
  [TESTED, "Shows a test"],
  [WENT_WRONG, "Says what went wrong"],
  [FEAR, "Makes you worry"],
  [SCARCITY, "Hurries you"],
  [BIG_PROMISE, "Makes a big promise"],
  [FOR_SOMEBODY, "Says who it's for"],
  [PRICE, "Says what it costs"],
];

const KINDS: readonly (readonly [RegExp, string])[] = [
  [/\bsave\b/i, "save"],
  [/\b(?:share|send this)\b/i, "share"],
  [/\b(?:follow|subscribe)\b/i, "follow"],
  [/\b(?:like|double tap)\b/i, "like"],
];

function askStep(ask: string, post: PostRead): string {
  const isTrade = isGated(post) !== null;
  if (/^(?:comment|dm|message)\b/i.test(ask) && isTrade) return `Trades the answer for a ${/^comment/i.test(ask) ? "comment" : "message"}`;
  const kind = askKind(ask);
  if (/\?["')]*$/.test(ask) || kind === "comment") return "Asks the viewer a question";
  if (kind === "link" || /\bbio\b/i.test(ask)) return "Sends you to a link";
  if (kind === "message") return "Asks for a message";
  const wants = KINDS.filter(([pattern]) => pattern.test(ask)).map(([, name]) => `a ${name}`);
  return wants.length > 0 ? `Asks for ${listOf(wants)}` : "Asks for something";
}

const MOST_STEPS = 6;

/** The shape of the post in plain steps, top to bottom. */
export function structureOf(post: PostRead, formula: string): string[] {
  if (post.lines.length === 0) return [];
  const counted = formula === "list" ? figuresIn(post.hook)[0]?.text : undefined;
  const isSecret = post.isEnglish && SECRET.test(post.hook);
  const opening = isSecret ? "Opens on a secret" : counted ? `Opens on "${counted}"` : (OPENINGS[formula as HookFormulaId] ?? "Opens on a claim");
  const steps = countSteps(post);
  const listed = post.items.length === 0 ? [] : [steps > 0 ? `Walks through ${post.items.length} steps` : `Lists ${post.items.length} things${hidesItems(post) ? " without naming one" : ""}`];
  const beats = post.lines.slice(1).flatMap((line) => {
    const isAsk = post.asks.includes(line);
    const beat = BEATS.find(([pattern, name]) => pattern.test(line) && (!isAsk || name === "Hurries you" || name === "Makes you worry"))?.[1];
    return beat && (isAsk || post.middle.includes(line)) ? [beat] : [];
  });
  const story = saysItsFirstPerson(post) >= 3 ? ["Tells what happened"] : [];
  const asks = post.asks.length > 0 ? post.asks.map((ask) => askStep(ask, post)) : ["Stops without asking for anything"];
  return [...new Set([opening, ...listed, ...story, ...beats, ...asks])].slice(0, MOST_STEPS);
}
