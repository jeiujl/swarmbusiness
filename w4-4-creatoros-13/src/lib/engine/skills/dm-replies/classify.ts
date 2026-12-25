import {
  COLLAB_CUES,
  FAN_CUES,
  GREETING_ONLY,
  LEAD_CUES,
  QUESTION_CUES,
  SUPPORT_CUES,
  type SensitiveKind,
} from "../../lexicons/inbox";
import type { DmIntent, ReplyDraft } from "../../types";
import { findSensitive, findSpam, likeliestAnswer } from "../comment-replies/classify";
import { leanOf } from "../comment-replies/lean";
import { signalsFrom, weigh, type Evidence, type Message } from "../comment-replies/message";
import { DM_HINTS } from "./hints";

export interface DmReading {
  intent: DmIntent;
  confidence: ReplyDraft<DmIntent>["confidence"];
  signals: string[];
  /** The other way it could be read, when it's close. */
  orElse: DmIntent | null;
  sensitive: SensitiveKind | null;
  /** Plain-words reasons it looks like a scam. */
  flags: string[];
}

function reading(intent: DmIntent, { score, words }: Evidence, more: Partial<DmReading> = {}): DmReading {
  return {
    intent,
    confidence: score >= 3 ? "high" : score >= 2 ? "medium" : "low",
    signals: signalsFrom(words),
    orElse: null,
    sensitive: null,
    flags: [],
    ...more,
  };
}

const NOTHING: Evidence = { score: 0, words: [] };

/** "ok", "sent", "wrong chat sorry": said, and finished. */
const FINISHED = /^(?:ok(?:ay)?|k|thanks?|thank you|cheers|no worries|great|perfect|cool|done|yes|yep|no|nope|sent|seen|lol|haha\w*)?[\s.!?\p{Extended_Pictographic}]*$/u;
const SMALL_TALK = /^(?:happy (?:new year|christmas|birthday|easter)|merry christmas|how(?:'s| is) it going|how are you(?: doing)?|are you (?:awake|around|there|up|busy)|look at this|check this|guess who|it's me|long time no speak|talk later|see you there|call me)[\s,.!?]*$/;
const WANTS_AN_OPINION = /\bis it (?:ok|okay|worth|normal|bad|better|true|too late)\b|\bdo you think (?:it's|the|that)\b|\bwhat do you think\b/;
const LOST_OR_WRONG = /\b(?:wrong (?:person|chat|number)|wasn't for you|didn't mean to|(?:did you|you) (?:get|see|read) my (?:last )?(?:message|email|dm)|sent you (?:something|an email|a message)|just checking (?:this|in))\b|^(?:just )?following up\W*$/;

/** Rules in the order that matters: safety, then unhappy customers, then money, then kindness. */
function readByRules(message: Message): DmReading {
  const { tidy } = message;
  if (message.emoji.only || !/[\p{L}\p{N}]/u.test(message.typed)) return reading("other", { score: 2, words: [] });
  const spam = findSpam(message);
  const sensitive = findSensitive(message);
  if (spam.score >= 4 || (spam.score >= 3 && !sensitive)) return reading("spam", spam, { flags: spam.flags });
  if (sensitive) return reading("sensitive", { score: 3, words: sensitive.words }, { sensitive: sensitive.kind });
  if (GREETING_ONLY.test(tidy) || FINISHED.test(tidy) || SMALL_TALK.test(tidy) || LOST_OR_WRONG.test(tidy)) return reading("other", { score: 2, words: [message.typed.slice(0, 40)] });

  if (WANTS_AN_OPINION.test(tidy)) return reading("question", weigh(message, QUESTION_CUES), { confidence: "high" });

  const found: Partial<Record<DmIntent, Evidence>> = {
    support: weigh(message, SUPPORT_CUES),
    collab: weigh(message, COLLAB_CUES),
    lead: weigh(message, LEAD_CUES),
    question: weigh(message, QUESTION_CUES),
    fan: weigh(message, FAN_CUES),
  };
  const strong = (Object.entries(found) as [DmIntent, Evidence][]).filter(([, evidence]) => evidence.score >= 3);
  const [first, second] = strong;
  if (!first) return reading("other", NOTHING);
  const isClose = second !== undefined && second[0] !== "question" && second[1].score >= first[1].score;
  // "Do you teach online?" is shaped like a question and means business, so the shape alone never settles it.
  const isSure = !isClose && first[0] !== "question";
  return reading(first[0], first[1], { confidence: isSure ? "high" : "medium", orElse: isClose ? second[0] : null });
}

const OVERRULES = 0.85;
const WORTH_CHECKING = 0.5;

/** Rules first, because they know why. Where they aren't sure, the words decide. */
export function classifyDm(message: Message): DmReading {
  const ruled = readByRules(message);
  const isSettled = ruled.intent === "spam" || ruled.intent === "sensitive" || (ruled.intent === "other" && ruled.confidence !== "low");
  if (isSettled || !/\p{L}/u.test(message.tidy)) return ruled;

  const lean = leanOf(message, DM_HINTS);
  if (lean.shares.sensitive >= (ruled.confidence === "high" ? OVERRULES : WORTH_CHECKING)) {
    return reading("sensitive", { score: 2, words: lean.words }, { sensitive: "personal", confidence: "medium" });
  }
  if (lean.intent === "spam" && lean.sure >= (ruled.confidence === "high" ? OVERRULES : 0.6)) {
    return reading("spam", { score: 2, words: lean.words }, { flags: ["Reads like a message that was sent to thousands of people"], confidence: "medium" });
  }
  if (lean.intent === ruled.intent) return { ...ruled, confidence: ruled.confidence === "medium" && lean.sure >= 0.7 ? "high" : ruled.confidence };
  if (ruled.confidence === "high" && lean.sure < OVERRULES) return ruled;
  if (ruled.confidence === "medium" && lean.sure < 0.5) return ruled;
  const isHunch = lean.intent === "spam" || lean.intent === "sensitive";
  return {
    ...reading(isHunch ? likeliestAnswer(lean.shares, ruled.intent) : lean.intent, { score: 1, words: lean.words }),
    confidence: lean.sure >= 0.7 && !isHunch ? "medium" : "low",
    orElse: isHunch ? lean.intent : (lean.next ?? (ruled.confidence === "low" ? null : ruled.intent)),
  };
}
