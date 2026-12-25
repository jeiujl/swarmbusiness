import { readSpeaker } from "../brief/speaker";
import { draftId } from "../text";
import type { DmDraft, DmInput, DmIntent, DmReport } from "../types";
import { chooseReplies } from "./comment-replies/choose";
import { mannerOf } from "./comment-replies/manner";
import { readMessage } from "./comment-replies/message";
import { classifyDm } from "./dm-replies/classify";
import { planDm, quotesFrom } from "./dm-replies/write";
import { findTells } from "./humanizer";

/**
 * One draft per message, in the order they came in. Offers get questions, not a
 * yes. Customers get one apology and a next step. Scams get no reply and the
 * reasons why. A message is only ever read: whatever it tells software to do is
 * just more text. Nothing here can send anything.
 */
export function draftDmReplies({ voice, messages, variant = 0 }: DmInput): DmReport {
  const manner = mannerOf(voice);
  const speaker = readSpeaker(voice);
  const quotes = quotesFrom(voice);

  const read = messages.map((item) => {
    const message = readMessage(item.text);
    const reading = classifyDm(message);
    return { item, reading, plan: planDm({ message, reading, from: item.from, quotes, manner, speaker }) };
  });
  const choices = chooseReplies(
    read.map(({ plan }) => plan.pool),
    variant,
    (text) => findTells(text, voice).length === 0,
  );

  const drafts = read.map(({ item, reading, plan }, index): DmDraft => {
    const choice = choices[index];
    const reply = choice?.reply ?? "";
    return {
      id: draftId(`dm:${item.id}`, reply),
      sourceId: item.id,
      intent: reading.intent,
      confidence: reading.confidence,
      advice: plan.advice ?? (plan.pool ? "reply" : "leave"),
      reply,
      alternates: plan.onlyOne ? [] : (choice?.alternates ?? []),
      signals: reading.signals,
      note: plan.note,
      redFlags: plan.redFlags,
      checklist: plan.checklist,
    };
  });
  const counts: Partial<Record<DmIntent, number>> = {};
  for (const { intent } of drafts) counts[intent] = (counts[intent] ?? 0) + 1;
  return { drafts, counts };
}
