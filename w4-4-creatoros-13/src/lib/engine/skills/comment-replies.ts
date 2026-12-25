import { readSpeaker } from "../brief/speaker";
import { draftId } from "../text";
import type { CommentInput, CommentIntent, CommentReport, ReplyAdvice, ReplyDraft } from "../types";
import { chooseReplies, type Choice } from "./comment-replies/choose";
import { classifyComment, type CommentReading } from "./comment-replies/classify";
import { mannerOf } from "./comment-replies/manner";
import { readMessage } from "./comment-replies/message";
import { adviceIn, gistOf, readReel } from "./comment-replies/reel";
import { planReply, type Plan } from "./comment-replies/write";
import { findTells } from "./humanizer";

/**
 * One draft per comment, in the order they came in. Each comment is sorted by
 * what the person wants, answered with something they said or something from the
 * reel, and worded the way this creator talks. What only the creator knows
 * stays a [gap]. Nothing here can post a reply.
 */
export function draftCommentReplies({ voice, comments, post, variant = 0 }: CommentInput): CommentReport {
  const manner = mannerOf(voice);
  const speaker = readSpeaker(voice);
  const reel = readReel(post);
  const advice = (reel && adviceIn(reel)[0]) ?? null;
  const gist = reel && gistOf(reel);

  const read = comments.map((comment) => {
    const message = readMessage(comment.text);
    const reading = classifyComment(message, voice.creator.handle);
    const situation = { message, reading, author: comment.author, reel, source: "reel" as const, manner, speaker, advice, gist };
    return { comment, reading, plan: planReply(situation, voice.creator.handle) };
  });
  const choices = chooseReplies(
    read.map(({ plan }) => plan.pool),
    variant,
    (text) => findTells(text, voice).length === 0,
  );

  const drafts = read.map(({ comment, reading, plan }, index) => toDraft(comment.id, reading, plan, choices[index] ?? null));
  const counts: Partial<Record<CommentIntent, number>> = {};
  for (const { intent } of drafts) counts[intent] = (counts[intent] ?? 0) + 1;
  return { drafts, counts };
}

function adviceFor({ pool, advice }: Plan): ReplyAdvice {
  return advice ?? (pool ? "reply" : "leave");
}

function toDraft(sourceId: string, reading: CommentReading, plan: Plan, choice: Choice | null): ReplyDraft<CommentIntent> {
  const reply = choice?.reply ?? "";
  return {
    id: draftId(`comment:${sourceId}`, reply),
    sourceId,
    intent: reading.intent,
    confidence: reading.confidence,
    advice: adviceFor(plan),
    reply,
    alternates: plan.onlyOne ? [] : (choice?.alternates ?? []),
    signals: reading.signals,
    note: plan.note,
  };
}
