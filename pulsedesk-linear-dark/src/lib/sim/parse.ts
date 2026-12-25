/**
 * Reads what a customer wrote and decides what a good office manager would do with
 * it: book a visit, get a person, or say no politely.
 *
 * Rules only, no network and no model, so it answers in under a millisecond and can
 * show exactly which words it went by. When nothing fits it says so and asks. It
 * never makes something up.
 */

import type { Urgency, VerticalId } from "@/lib/types";
import { TRADES } from "./trades";
import {
  ASKS_FOR_OWNER,
  ASKS_PRICE,
  CRISIS,
  JOB_SEEKER,
  MAY_BE_HURT,
  OPT_OUT,
  QUICK_QUESTIONS,
  TRICK,
  VENDOR,
  WRONG_NUMBER,
} from "./understand/everyone";
import { detectLanguage } from "./understand/language";
import { findAll, findFirst } from "./understand/match";
import { findName } from "./understand/people";
import { type Place, findPlace } from "./understand/places";
import { type Respell, speller } from "./understand/spelling";
import { type PlainText, type Span, readText } from "./understand/text";
import type { Detail, Fact, TimeWish, Topic, Trade, Understanding } from "./understand/types";
import { NO_RUSH, URGENT, findWish } from "./understand/wishes";

/** Danger comes before everything, even before somebody who wants no more texts. */
function inOrder(trade: Trade): Topic[] {
  return [
    ...trade.topics.filter((topic) => topic.danger),
    ...CRISIS,
    OPT_OUT,
    WRONG_NUMBER,
    TRICK,
    VENDOR,
    JOB_SEEKER,
    ...trade.topics.filter((topic) => !topic.danger),
    ...QUICK_QUESTIONS,
  ];
}

/** Every word some rule looks for. Whoever types one of these spelled it right. */
function wordsInRules(trade: Trade): string[] {
  const topics = [...inOrder(trade), MAY_BE_HURT];
  const rules = [
    ...topics.flatMap(({ when, and = [], unless = [] }) => [...when, ...and, ...unless]),
    ...Object.values(trade.details).flatMap(({ find }) => find.map(({ when }) => when)),
  ];
  return rules.flatMap((rule) =>
    [...rule.matchAll(/([a-z]{4,})(\??)/g)].flatMap(([, word, isLastLetterOptional]) =>
      isLastLetterOptional ? [word, word.slice(0, -1)] : [word],
    ),
  );
}

const spellers = new Map<VerticalId, Respell>();

function spellerFor(id: VerticalId): Respell {
  const existing = spellers.get(id);
  if (existing) return existing;
  const respell = speller(TRADES[id].vocabulary, wordsInRules(TRADES[id]));
  spellers.set(id, respell);
  return respell;
}

/** All the words that make this topic fit, or nothing when it does not. */
function evidenceFor(topic: Topic, text: PlainText): Span[] | undefined {
  if (!findFirst(text, topic.when)) return undefined;
  if (topic.and && !findFirst(text, topic.and)) return undefined;
  if (topic.unless && findFirst(text, topic.unless)) return undefined;
  return [...topic.when, ...(topic.and ?? [])].flatMap(
    (rule) => findFirst(text, [rule])?.span ?? [],
  );
}

function chooseTopic(
  text: PlainText,
  trade: Trade,
  place: Place | undefined,
): { topic: Topic; spans: Span[] } {
  for (const topic of inOrder(trade)) {
    const spans = evidenceFor(topic, text);
    if (!spans) continue;
    if (topic.outcome === "booked") {
      const alarm = trade.isAboutInjuries ? undefined : evidenceFor(MAY_BE_HURT, text);
      if (alarm) return { topic: MAY_BE_HURT, spans: alarm };
      if (place?.isOutside) break;
    }
    return { topic, spans };
  }
  return place?.isOutside
    ? { topic: trade.tooFar, spans: [place.span] }
    : { topic: trade.unclear, spans: [] };
}

function readDetail(text: PlainText, key: string, detail: Detail): Fact | undefined {
  const found = detail.find.flatMap(({ when, value, ok, isUrgent }) =>
    (detail.all ? findAll(text, when) : [findFirst(text, [when])])
      .filter((match) => match !== undefined)
      .map((match) => ({
        value: typeof value === "string" ? value : value(match.groups),
        ok: ok ?? true,
        isUrgent,
        span: match.span,
      })),
  );
  const used = detail.all ? found : found.slice(0, 1);
  if (used.length === 0) return undefined;
  const values = [...new Set(used.map((match) => match.value))];
  return {
    key,
    label: detail.label,
    value: values.join(", "),
    ok: used.every((match) => match.ok),
    ...(used.some((match) => match.isUrgent) && { isUrgent: true }),
    spans: used.map((match) => match.span),
  };
}

const URGENCY_WORDS: Record<Urgency, string> = {
  now: "Now",
  this_week: "This week",
  flexible: "No rush",
};

function readUrgency(
  text: PlainText,
  topic: Topic,
  wish: TimeWish | undefined,
  details: readonly Fact[],
): { urgency: Urgency; spans: readonly Span[] } {
  const usual = topic.urgency ?? "this_week";
  if (topic.outcome === "declined") return { urgency: usual, spans: [] };
  // "Not an emergency" has the word emergency in it, so patience is read first.
  const patience = topic.danger ? undefined : findFirst(text, NO_RUSH);
  if (patience) {
    return { urgency: usual === "now" ? "this_week" : "flexible", spans: [patience.span] };
  }
  const hurry = findFirst(text, URGENT);
  if (hurry) return { urgency: "now", spans: [hurry.span] };
  const pressing = details.find(({ isUrgent }) => isUrgent);
  if (pressing) return { urgency: "now", spans: pressing.spans };
  if (wish?.inDays !== undefined) return { urgency: "now", spans: [] };
  const isDated = wish?.beforeWeekday !== undefined;
  return { urgency: isDated && usual === "flexible" ? "this_week" : usual, spans: [] };
}

/** `city` is the business's own, which may have been changed to the prospect's for the call. */
export function understand(message: string, verticalId: VerticalId, city: string): Understanding {
  const trade = TRADES[verticalId];
  const text = readText(message, spellerFor(verticalId));
  const language = detectLanguage(message);
  const place = findPlace(text, trade.area, city);
  const { topic: found, spans } = chooseTopic(text, trade, place);
  const isForOwner = !found.danger && findFirst(text, ASKS_FOR_OWNER) !== undefined;
  const topic = isForOwner ? { ...found, person: undefined } : found;
  const person = findName(message);
  const wish = findWish(text, trade.storyTimes);
  const details = Object.entries(trade.details).flatMap(
    ([key, detail]) => readDetail(text, key, detail) ?? [],
  );
  const { urgency, spans: urgencySpans } = readUrgency(text, topic, wish, details);

  const facts: Fact[] = [
    { key: "need", label: "Needs", value: topic.need, ok: topic.outcome !== "declined", spans },
  ];
  if (topic.outcome !== "declined") {
    facts.push({
      key: "urgency",
      label: "How soon",
      value: URGENCY_WORDS[urgency],
      ok: true,
      spans: urgencySpans,
    });
  }
  if (place) {
    facts.push({
      key: "place",
      label: "Where",
      value: place.name,
      ok: !place.isOutside,
      spans: [place.span],
    });
  }
  if (wish) facts.push({ key: "time", label: "Best time", value: wish.label, ok: true, spans: wish.spans });
  if (language === "es") {
    facts.push({ key: "language", label: "Language", value: "Spanish", ok: true, spans: [] });
  }
  facts.push(...details);
  if (person) {
    facts.push({ key: "name", label: "Name", value: person.name, ok: true, spans: [person.span] });
  }

  return {
    text: message,
    language,
    topic,
    outcome: topic.outcome,
    urgency,
    facts,
    name: person?.name,
    city: place && !place.isRoad && !/^\d/.test(place.name) ? place.name : undefined,
    road: place?.isRoad && place.name,
    wish,
    asksPrice: findFirst(text, ASKS_PRICE) !== undefined,
  };
}
