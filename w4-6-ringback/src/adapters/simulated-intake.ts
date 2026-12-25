import { matchKeywords } from "@/lib/keywords";
import { optOutWord } from "./phone-number";
import type { IntakeFacts, IntakeMove, IntakeRequest, IntakeTurn, SlotChoice } from "./types";

const HAD_ENOUGH =
  /\b(?:stop|quit) (?:text|messag|contact)ing\b|\bdon.?t (?:text|message|contact) (?:me|us|this)\b|\btake me off\b/i;
const WRONG_NUMBER = /\bwrong (?:number|person)\b/i;
const WANTS_A_PERSON =
  /\b(?:real|actual|live) (?:person|human)\b|\b(?:talk|speak) (?:to|with) (?:some(?:one|body)|a (?:person|human|manager|plumber|tech)|the (?:owner|manager|boss))\b|\b(?:ro)?bot\b/i;
const FED_UP = /\b(?:ridiculous|unacceptable|terrible|furious|refund|(?:second|third) time)\b/i;
const ASKS_THE_PRICE = /\b(?:how much|price|pricing|cost|quote|estimate|ballpark)\b/i;
const IN_A_HURRY =
  /\b(?:asap|urgent|right away|(?:need|come|someone|somebody)\b[^.?!]*\b(?:today|tonight))\b/i;

/**
 * Stands in for the AI by rule: Settings' questions in order, then times, then a booking. It gets
 * through a plain conversation and always answers the same way, which is all a test needs.
 */
export function proposeTurn(request: IntakeRequest): IntakeTurn {
  const heard = lastText(request, "caller");
  const learned = learn(request, heard);
  return {
    learned,
    urgency: IN_A_HURRY.test(heard) ? "same_day" : null,
    move: nextMove(request, learned, heard),
  };
}

function lastText({ thread }: IntakeRequest, from: "ringback" | "caller"): string {
  return thread.findLast((line) => line.from === from)?.text ?? "";
}

function learn(request: IntakeRequest, heard: string): Partial<IntakeFacts> {
  const { known, questions, issues } = request;
  const learned: Partial<IntakeFacts> = {};

  const said = lastText(request, "ringback");
  const asked = questions.find(({ text }) => text !== "" && said.includes(text));
  const answer = heard.trim();
  if (asked && answer) {
    learned.answers = { [asked.id]: answer.charAt(0).toUpperCase() + answer.slice(1) };
    // "42 fairholt cres, east york"
    const town = asked.id === "address" ? answer.split(",")[1]?.trim() : "";
    if (town) learned.area = town;
  }

  const name = /\b(?:my name is|this is) (\p{Lu}\p{L}+)/u.exec(heard)?.[1];
  if (known.firstName === null && name) learned.firstName = name;

  if (known.issueId === null) {
    // The issue whose name shares the most words with what the caller typed.
    const shared = (label: string) => matchKeywords(heard, label.split(" ")).length;
    const [best] = [...issues].sort((a, b) => shared(b.label) - shared(a.label));
    if (best && shared(best.label) > 0) learned.issueId = best.id;
  }
  return learned;
}

function nextMove(
  request: IntakeRequest,
  learned: Partial<IntakeFacts>,
  heard: string,
): IntakeMove {
  const { known, questions, slots, ownerName, priceRange } = request;
  if (optOutWord(heard) === "stop" || HAD_ENOUGH.test(heard)) {
    return { do: "close", result: "opted_out", text: null };
  }
  if (WRONG_NUMBER.test(heard)) {
    return { do: "close", result: "wrong_number", text: "No trouble at all. Take care." };
  }
  if (FED_UP.test(heard)) {
    const text = `I’m sorry about this. ${ownerName} will call you personally.`;
    return { do: "hand_over", trigger: "angry_caller", text };
  }
  if (WANTS_A_PERSON.test(heard)) {
    const text = `Of course. ${ownerName} will call you at this number.`;
    return { do: "hand_over", trigger: "asks_for_person", text };
  }
  if (priceRange !== null && ASKS_THE_PRICE.test(heard)) {
    const text = `That usually runs ${priceRange}. ${ownerName} confirms the exact price before any work starts.`;
    return { do: "quote", text };
  }

  if (slots.length > 0) {
    const offered = slots.some((slot) => lastText(request, "ringback").includes(slot.label));
    const picked = offered ? pickSlot(heard, slots) : null;
    return picked
      ? { do: "book", slotId: picked.id }
      : { do: "say", text: `I can have someone there at ${spoken(slots)}. Which works?` };
  }

  const answers = { ...known.answers, ...learned.answers };
  const next = questions.find((question) => !Object.hasOwn(answers, question.id));
  return next ? { do: "say", text: next.text } : { do: "find_slots" };
}

/** "8:30 PM or 9:15 PM tonight". The day is said once when it is the same. */
function spoken(slots: readonly SlotChoice[]): string {
  const [time, day] = splitLabel(slots.at(-1)?.label ?? "");
  const earlier = slots.slice(0, -1).map(({ label }) => {
    const [ownTime, ownDay] = splitLabel(label);
    return ownDay === day ? ownTime : label;
  });
  return [...earlier, `${time}${day}`].join(" or ");
}

/** "8:30 PM tonight" into "8:30 PM" and " tonight". */
function splitLabel(label: string): [string, string] {
  const time = /^\S+ [AP]M/.exec(label)?.[0] ?? label;
  return [time, label.slice(time.length)];
}

/** "8:30 please", "830", "8 works", "the later one". */
function pickSlot(heard: string, slots: readonly SlotChoice[]): SlotChoice | null {
  const named = slots.filter(({ label }) => {
    const [, hour, minute] = /^(\d+):(\d+)/.exec(label) ?? [];
    const onTheHour = minute === "00" ? `|\\b${hour}\\b(?!:)` : "";
    return new RegExp(`\\b${hour}:?${minute}\\b${onTheHour}`).test(heard);
  });
  if (named.length === 1) return named[0] ?? null;
  if (/\b(?:first|earlier|earliest|sooner|either)\b/i.test(heard)) return slots[0] ?? null;
  if (/\b(?:second|later|latest)\b/i.test(heard)) return slots.at(-1) ?? null;
  return null;
}
