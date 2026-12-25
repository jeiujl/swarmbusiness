import {
  BAD_DAY,
  BOOKMARKING,
  COMPLAINTS,
  FOND_OF,
  HAS_SOMETHING_TO_SELL,
  HOSTILE,
  HOSTILE_BUT_FOND,
  JOKE_CUES,
  LANGUAGES,
  NOT_A_QUESTION,
  NOT_SPAM,
  PRAISE_CUES,
  PUSHBACK_CUES,
  QUESTION_CUES,
  REQUEST_CUES,
  RHETORICAL_COMPLAINT,
  RHETORICAL_DISAGREEMENT,
  RHETORICAL_PRAISE,
  SELF_HARM_ABROAD,
  SCRIPTS,
  SENSITIVE,
  SENSITIVE_FIGURE_OF_SPEECH,
  SPAM_ABROAD,
  SPAM_CUES,
  STORY_CUES,
  type ComplaintKind,
  type SensitiveKind,
} from "../../lexicons/inbox";
import type { CommentIntent, ReplyDraft } from "../../types";
import { COMMENT_HINTS } from "./hints";
import { leanOf } from "./lean";
import { blank, quoteMatch, signalsFrom, weigh, type Evidence, type Message } from "./message";

export interface CommentReading {
  intent: CommentIntent;
  confidence: ReplyDraft<CommentIntent>["confidence"];
  signals: string[];
  /** What else is in there: praise before a complaint, a question after a story. */
  also: CommentIntent[];
  /** The other way it could be read, when it's close. */
  orElse: CommentIntent | null;
  sensitive: SensitiveKind | null;
  complaint: ComplaintKind | null;
  hostile: boolean;
  /** Plain-words reasons it looks like spam. */
  flags: string[];
}

const NOTHING: Evidence = { score: 0, words: [] };
/** Sure that there is nothing to answer, which isn't the same as not knowing. */
const NO_REPLY_NEEDED: Partial<CommentReading> = { confidence: "medium" };

/** Reasons to be careful, shared with the DM drafter. */
export function findSensitive(message: Message): { kind: SensitiveKind; words: string[] } | null {
  if (SELF_HARM_ABROAD.test(message.typed)) return { kind: "self-harm", words: [message.typed.slice(0, 60)] };
  const plain = message.tidy.replace(SENSITIVE_FIGURE_OF_SPEECH, blank);
  for (const { kind, pattern } of SENSITIVE) {
    const match = pattern.exec(plain);
    if (match) return { kind, words: [quoteMatch(message, match)] };
  }
  return null;
}

export interface SpamReading {
  score: number;
  words: string[];
  flags: string[];
}

export function findSpam(message: Message): SpamReading {
  const found: SpamReading = { score: SPAM_ABROAD.test(message.typed) ? 3 : 0, words: [], flags: [] };
  for (const { weight, all, flag } of SPAM_CUES) {
    const matches = all.map((pattern) => pattern.exec(message.tidy));
    if (matches.includes(null)) continue;
    found.score += weight;
    found.words.push(quoteMatch(message, matches[0]!));
    found.flags.push(flag);
  }
  if (NOT_SPAM.test(message.tidy)) found.score -= 3;
  return found;
}

function findComplaint(message: Message): { kind: ComplaintKind; evidence: Evidence } | null {
  const text = message.tidy.replace(FOND_OF, blank);
  for (const { kind, weight, pattern } of COMPLAINTS) {
    const match = pattern.exec(text);
    if (match) return { kind, evidence: { score: weight, words: [quoteMatch(message, match)] } };
  }
  return null;
}

function reading(intent: CommentIntent, evidence: Evidence, more: Partial<CommentReading> = {}): CommentReading {
  const { score, words } = evidence;
  return {
    intent,
    confidence: score >= 3 ? "high" : score >= 2 ? "medium" : "low",
    signals: signalsFrom(words),
    also: [],
    orElse: null,
    sensitive: null,
    complaint: null,
    hostile: false,
    flags: [],
    ...more,
  };
}

function readForeign(message: Message): CommentReading | null {
  if (!message.language) return null;
  const cues = LANGUAGES.find((item) => item.name === message.language);
  const lower = message.typed.toLowerCase();
  const thanks = (cues ?? SCRIPTS.find((item) => item.name === message.language))?.thanks.exec(lower);
  const question = cues ? cues.question.exec(lower) : /[?\u061F\uFF1F]/.exec(lower);
  if (question && !thanks) return reading("question", { score: 2, words: [message.typed.slice(question.index, question.index + question[0].length)] }, { confidence: "low" });
  if (thanks) return reading("praise", { score: 2, words: [message.typed.slice(thanks.index, thanks.index + thanks[0].length)] }, { confidence: "medium" });
  if (message.emoji.warm) return reading("praise", { score: 1, words: [] });
  return reading("other", NOTHING);
}

function readEmoji(message: Message): CommentReading {
  const words = [message.typed.slice(0, 12).trim()];
  if (message.emoji.laughing) return reading("joke", { score: 2, words });
  if (message.emoji.warm) return reading("praise", { score: 3, words });
  return reading("other", { score: 1, words });
}

/** "lol ok", "sure", "k". Nothing to answer. */
const FILLER = /^(?:(?:lol|haha+|ha|hm+|oh|ah|and|so|late|early)[ ,.]*)*(?:ok|okay|k|sure|whatever|right|cool cool|fine|meh|same|first|second|third|fourth|fifth|\d+(?:st|nd|rd|th)|here|present|to this|to the party|gang)?[.!? ]*$/;

/**
 * "Can you do one on money when you're self employed?" asks for a post, not for
 * an answer. The sentence is set aside, and whatever is left has to be a real
 * question to win.
 */
function questionBeyondRequest(message: Message): number {
  const strongest = REQUEST_CUES.filter(([weight]) => weight >= 3)
    .map(([, pattern]) => pattern.exec(message.tidy))
    .find((match) => match !== null);
  if (!strongest) return Infinity;
  const start = Math.max(0, ...[". ", "! ", "? ", "\n"].map((mark) => message.tidy.lastIndexOf(mark, strongest.index) + 1));
  const before = message.tidy.slice(start, strongest.index);
  if (/\b(?:how|what|which|when|where|who|why)\b/.test(before)) return Infinity;
  const length = message.tidy.slice(start).search(/[.!?](?:\s|$)|\n/);
  const end = length === -1 ? message.tidy.length : start + length + 1;
  const rest = message.tidy.slice(0, start) + blank(message.tidy.slice(start, end)) + message.tidy.slice(end);
  return weigh({ ...message, tidy: rest }, QUESTION_CUES).score;
}

/** How sure the words have to be before they overrule a rule that is sure of itself. */
const OVERRULES = 0.9;
/** And before they outweigh one that isn't. */
const OUTWEIGHS = 0.6;
/** Missing one of these costs more than checking one too many. */
const WORTH_CHECKING = 0.4;
/** "My umbrella and I have separated." */
const MIGHT_BE_A_JOKE = 0.12;
/** Calling something spam throws it away, so a hunch needs something for sale as well. */
const LIKELY_SPAM = 0.45;
const SURELY_SPAM = 0.8;

function readsLikeAnAdvert(message: Message, lean: { intent: CommentIntent; sure: number }): boolean {
  const sells = message.handles.length > 0 || HAS_SOMETHING_TO_SELL.test(message.tidy);
  return lean.intent === "spam" && lean.sure >= (sells ? LIKELY_SPAM : SURELY_SPAM);
}

/**
 * Rules first, because they know why. Where no rule is sure, the words decide,
 * and anything that might be somebody in trouble is handed to a person.
 */
export function classifyComment(message: Message, creatorHandle: string): CommentReading {
  const ruled = readByRules(message, creatorHandle);
  const nothingToAnswer = ruled.intent === "other" && ruled.confidence !== "low";
  const settled = /^(?:spam|sensitive|tag)$/.test(ruled.intent) || nothingToAnswer || message.language !== null || message.emoji.only;
  if (settled || !/\p{L}/u.test(message.tidy)) return ruled;

  const lean = leanOf(message, COMMENT_HINTS);
  const longEnough = message.tidy.split(" ").length > 3;
  if (longEnough && lean.shares.sensitive >= (ruled.confidence === "high" ? OVERRULES : WORTH_CHECKING)) {
    return reading("sensitive", { score: 2, words: lean.words }, { sensitive: "personal", confidence: "medium", orElse: lean.shares.joke >= MIGHT_BE_A_JOKE ? "joke" : null });
  }
  if (ruled.confidence !== "high" && readsLikeAnAdvert(message, lean)) {
    return reading("spam", { score: 2, words: lean.words }, { flags: ["Reads like an advert"], confidence: "medium" });
  }
  if (lean.intent === ruled.intent) return { ...ruled, confidence: ruled.confidence === "low" && lean.sure >= 0.6 ? "medium" : ruled.confidence };
  if (ruled.confidence === "high" && lean.sure < OVERRULES) return ruled;
  if (ruled.confidence === "medium" && lean.sure < OUTWEIGHS) return ruled;
  const isHunch = lean.intent === "spam" || lean.intent === "sensitive";
  const intent = isHunch ? likeliestAnswer(lean.shares, ruled.intent) : lean.intent;
  return {
    ...reading(intent, { score: 1, words: lean.words }),
    confidence: lean.sure >= 0.7 && !isHunch ? "medium" : "low",
    orElse: isHunch ? lean.intent : (lean.next ?? (ruled.confidence === "low" ? null : ruled.intent)),
    also: ruled.also,
    complaint: intent === "criticism" ? (ruled.complaint ?? "general") : null,
  };
}

/** For a hunch that it's spam or trouble: the likeliest thing it could be instead. The hunch still goes in the note. */
export function likeliestAnswer<Intent extends string>(shares: Readonly<Partial<Record<Intent, number>>>, ruled: Intent): Intent {
  if (ruled !== "other") return ruled;
  const [best] = (Object.entries(shares) as [Intent, number][]).filter(([intent]) => intent !== "spam" && intent !== "sensitive").sort((a, b) => b[1] - a[1]);
  return best?.[0] ?? ruled;
}

function readByRules(message: Message, creatorHandle: string): CommentReading {
  if (!/[\p{L}\p{N}]/u.test(message.typed) && !message.emoji.only) return reading("other", NOTHING);

  const spam = findSpam(message);
  const sensitive = findSensitive(message);
  if (spam.score >= 4 || (spam.score >= 3 && !sensitive)) return reading("spam", spam, { flags: spam.flags });
  if (sensitive) return reading("sensitive", { score: 3, words: sensitive.words }, { sensitive: sensitive.kind });

  const friends = message.handles.filter((handle) => handle.toLowerCase() !== creatorHandle.toLowerCase());
  if (friends.length === 0 && /[\p{L}\p{N}]/u.test(message.typed) && FILLER.test(message.tidy)) return reading("other", NOTHING, NO_REPLY_NEEDED);
  if (friends.length === 0 && BOOKMARKING.test(message.tidy)) return reading("other", NOTHING, NO_REPLY_NEEDED);
  if (message.emoji.only && friends.length === 0) return readEmoji(message);
  const foreign = readForeign(message);
  if (foreign) return foreign;

  const hostile = HOSTILE.exec(message.tidy);
  if (hostile && !HOSTILE_BUT_FOND.test(message.tidy) && !message.emoji.laughing) {
    return reading("criticism", { score: 3, words: [quoteMatch(message, hostile)] }, { hostile: true, complaint: "general" });
  }

  const praise = weigh(message, PRAISE_CUES);
  const joke = weigh(message, JOKE_CUES);
  const story = weigh(message, STORY_CUES);
  const pushback = weigh(message, PUSHBACK_CUES);
  const request = weigh(message, REQUEST_CUES);
  const question = weigh(message, QUESTION_CUES);
  const complaint = findComplaint(message);
  let criticism = complaint?.evidence ?? NOTHING;

  if (message.emoji.warm) praise.score += 2;
  if (message.emoji.laughing) joke.score += 2;
  if (message.emoji.crying && joke.score > 0) joke.score += 1;
  if (message.quoted && (message.emoji.laughing || message.emoji.crying)) joke.score += 2;

  if (NOT_A_QUESTION.test(message.tidy)) question.score = 0;
  question.score = Math.min(question.score, questionBeyondRequest(message));
  const compliment = RHETORICAL_PRAISE.exec(message.tidy);
  if (compliment) {
    praise.score += 4;
    praise.words.unshift(quoteMatch(message, compliment));
    question.score = 0;
  }
  const grumble = RHETORICAL_COMPLAINT.exec(message.tidy);
  if (grumble) {
    criticism = { score: 4, words: [quoteMatch(message, grumble), ...criticism.words] };
    question.score = 0;
  }

  const argues = RHETORICAL_DISAGREEMENT.exec(message.tidy);
  if (argues) {
    pushback.score += 4;
    pushback.words.unshift(quoteMatch(message, argues));
    question.score = 0;
  }

  if (friends.length > 0 && complaint?.kind !== "honesty" && !namesInPassing(message, friends)) {
    return reading("tag", { score: 3, words: [`@${friends[0]!}`] });
  }

  const scores: Record<string, Evidence> = { praise, joke, story, pushback, request, question, criticism };
  const strong = (name: string, least = 3) => scores[name]!.score >= least;
  const also = (chosen: CommentIntent) =>
    (Object.keys(scores) as CommentIntent[]).filter((name) => name !== chosen && scores[name]!.score >= 2);
  const choose = (intent: CommentIntent, more: Partial<CommentReading> = {}) => {
    const evidence = scores[intent]!;
    const rivals = also(intent).filter((name) => scores[name]!.score >= evidence.score);
    const confidence = evidence.score >= 3 && rivals.length === 0 ? "high" : evidence.score >= 2 ? "medium" : "low";
    return reading(intent, evidence, { also: also(intent), confidence, ...more });
  };

  // "Why is the lid on, we can't see anything" is a complaint with a question mark.
  const aboutTheMaking = complaint !== null && /^(?:pace|sound|screen|length)$/.test(complaint.kind);
  if (strong("criticism") && (aboutTheMaking || grumble || !strong("question") || criticism.score >= question.score)) {
    return choose("criticism", { complaint: complaint?.kind ?? "general" });
  }
  if (strong("pushback") && pushback.score >= request.score) return choose("pushback");
  if (strong("request") && request.score >= question.score - 2) return choose("request");
  if (strong("question", 2)) return choose("question");
  if (strong("pushback", 2) && pushback.score >= story.score) return choose("pushback");
  if (strong("request", 2) && request.score > praise.score) return choose("request");
  const tellsMoreThanItPraises = story.score > praise.score || (strong("story") && story.score >= praise.score) || BAD_DAY.test(message.tidy);
  if (strong("story", 2) && story.score >= joke.score && tellsMoreThanItPraises) return choose("story");
  if (strong("joke", 2) && joke.score >= praise.score) return choose("joke");
  if (strong("praise", 1)) return choose("praise");
  if (strong("story", 1)) return choose("story");
  if (strong("joke", 1)) return choose("joke");
  return reading("other", NOTHING);
}

/** "You nicked this from @harry" talks about Harry. "@harry this is you" talks to him. */
function namesInPassing(message: Message, friends: readonly string[]): boolean {
  return friends.some((handle) => new RegExp(`\\b(?:from|by|like|than|with|via|see|seen|at|on|and|to be) @${handle.replace(/\./g, "\\.")}\\b`, "i").test(message.typed));
}
