import { NOT_A_NAME, STEP } from "../../lexicons/teardown";
import { countWords, normalize, sentences } from "../../text";
import type { CompetitorPost } from "../../types";
import { tokenize } from "../bio-auditor/phrases";
import { looksForeign } from "../bio-auditor/plain";
import { askKind } from "../retention/clauses";
import { bare, readScript } from "../retention/script";

/** A post taken apart: its lines, its list if it has one, and what it asks for at the end. */
export interface PostRead {
  post: CompetitorPost;
  /** The account, or "Post 2" when there isn't one. */
  name: string;
  /** One thought per line, as written, without the emoji at either end. */
  lines: string[];
  hook: string;
  items: string[];
  /** The list is a set of steps to follow, in order. */
  isSteps: boolean;
  asks: string[];
  /** Everything between the hook and the asks that isn't a list. */
  middle: string[];
  isEnglish: boolean;
}

const EMOJI = "[\\p{Extended_Pictographic}\\p{Emoji_Modifier}\\u{1F1E6}-\\u{1F1FF}\\uFE0F\\u200D\\u20E3]";
const EDGES = new RegExp(`^(?:${EMOJI}|\\s)+|(?:${EMOJI}|\\s)+$`, "gu");
/** On a caption an emoji does the work of a full stop: "This AI feels illegal to know 🤯 It builds…" */
const EMOJI_STOP = new RegExp(`(?:\\s*${EMOJI})+\\s+(?=[\\p{Lu}"'\\d])`, "gu");
const HASHTAGS = /(?:^|\s)#[\p{L}\p{N}_]+/gu;

const ITEM = /^(?:and )?(?:\d{1,2}[.)]|[-*\u2022\u2013]|(?:number|tip|step) (?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b[,:]?|(?:first|second|third|fourth|fifth|last)(?:ly)?,)\s*/i;

function linesOf(text: string): string[] {
  // Captions nobody punctuated get broken where a breath would go.
  const spoken = readScript(text);
  const rows = normalize(text).replace(HASHTAGS, " ").replace(EMOJI_STOP, "\n").split("\n");
  const isRunOn = !spoken.isPunctuated && rows.length < 3;
  const lines = isRunOn ? spoken.lines.map((line) => normalize(line.text)) : rows.flatMap((row) => (ITEM.test(row.trim()) ? [row] : sentences(row).map((line) => line.text)));
  return lines
    .map((line) => line.replace(EDGES, "").trim())
    .filter((line) => /[\p{L}\p{N}]/u.test(line));
}

/** "STOP scrolling." is a tap on the shoulder. The line after it is the hook, so the two go together. */
const TAP_ON_THE_SHOULDER = /^(?:stop(?: scrolling)?|wait|listen|look|pov|psa|okay|ok|so|hot take|unpopular opinion|storytime|attention|hey|hi)\b[^.!?:]{0,18}[.!?:]*$/i;

function hookOf(lines: readonly string[]): string {
  const [first = "", second] = lines;
  const isOnlyALead = countWords(first) <= 2 || TAP_ON_THE_SHOULDER.test(first);
  return second && isOnlyALead && !ITEM.test(second) ? `${first} ${second}` : first;
}

const ASKS_FOR_IT = /^(?:comment|dm|message|save|share|follow|tag|like|link in|tap|click|sign up|download|grab|book|tell me|let me know|drop|send this)\b|\b(?:in|on|at) (?:my |the )?(?:bio|profile)\b/i;

const isAsk = (line: string) => ASKS_FOR_IT.test(line) || askKind(line) !== null;
/** "Which one are you using?" at the end wants an answer. "Ready?" doesn't. */
const isRealQuestion = (line: string) => /\?["')]*$/.test(line) && countWords(line) >= 3 && !/^(?:ready|want|interested|sound|right)\b/i.test(line);

export function readPost(post: CompetitorPost, at: number): PostRead {
  const numbered = linesOf(post.text);
  const hook = hookOf(numbered);
  const rest = numbered.slice(hook === numbered[0] ? 1 : 2);
  const listed = rest.filter((line) => ITEM.test(line));
  const isList = listed.length >= 2;
  const asks = rest.filter((line, index) => !(isList && ITEM.test(line)) && (isAsk(line) || (index === rest.length - 1 && isRealQuestion(line))));
  return {
    post,
    name: post.account.trim().replace(/^@/, "") || `Post ${at + 1}`,
    lines: numbered.map((line) => (isList ? line.replace(ITEM, "") : line)),
    hook,
    items: isList ? listed.map((line) => line.replace(ITEM, "")) : [],
    isSteps: listed.filter((line) => /^step\b/i.test(line)).length >= 3,
    asks,
    middle: rest.filter((line) => !asks.includes(line) && !(isList && ITEM.test(line))),
    isEnglish: !looksForeign(tokenize(post.text)),
  };
}

/** "The one that writes your emails" and "this handles my invoices" never say what they are. */
export const hidesItems = ({ items }: PostRead) => items.filter((item) => /^(?:the one|this|that|it|these)\b/i.test(item)).length >= Math.max(2, items.length / 2);

/** The first line a pattern fits, as written. */
export const firstWith = ({ lines }: PostRead, pattern: RegExp) => lines.find((line) => pattern.test(line)) ?? null;

/* ---------------------------- What's it about, and does it say so ------ */

/** Names in the middle of a line: Canva, CapCut, Trader Joe's. Shouted words don't count. */
export function namesIn({ lines }: PostRead): string[] {
  return lines.flatMap((line) =>
    Array.from(line.matchAll(/[\p{Ll}\d,:;"'] (["']?)([\p{L}][\p{L}\d'.]*)/gu), (match) => match[2]!)
      .filter((word) => (/^\p{Lu}[\p{Ll}\d']+/u.test(word) || /^\p{L}\p{Ll}+\p{Lu}/u.test(word) || /^\p{Lu}+\p{Ll}+\p{Lu}*/u.test(word)) && !NOT_A_NAME.test(word)),
  );
}

export const countSteps = ({ lines, items, isSteps }: PostRead) => {
  if (isSteps) return items.length;
  const steps = lines.filter((line) => STEP.test(line)).length;
  const orders = items.filter((item) => /^(?:add|open|put|take|go|click|write|cut|mix|bake|hold|keep|turn|set|start|stop|use|make|pick|find|send|ask|check|remove|drink|eat|walk|stand|lie|sit|breathe|repeat|heat|fry|stir|pour|cover|leave)\b/i.test(item)).length;
  return Math.max(steps >= 3 ? steps : 0, orders >= 3 ? orders : 0);
};

export const saysItsFirstPerson = ({ lines }: PostRead) => lines.filter((line) => /^(?:so |and |then |but |when )?(?:i|we|my)\b/.test(bare(line)) && /\b(?:was|were|did|went|got|had|made|said|told|left|quit|started|lost|gave|took|found|built|came|bought|sold|spent|\p{L}+ed)\b/u.test(bare(line))).length;
