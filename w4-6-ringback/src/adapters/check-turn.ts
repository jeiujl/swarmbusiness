import type { IntakeRequest, IntakeTurn } from "./types";

/** Longer than this and nobody reads it with water on the floor. */
const LONGEST_TEXT = 320;

const PRICE = /\$\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?(?=\s?(?:dollars|bucks)\b)/gi;
const CLOCK_TIME = /\b(\d{1,2})(?::(\d{2}))?\s?(?:([ap])\.?m\b|o.?clock\b)|\b(\d{1,2}):(\d{2})\b/gi;

/**
 * The last look at a turn before anybody acts on it. An AI that writes its own texts can make up a
 * price, promise an evening nobody works, or be talked into either by the caller, so everything it may
 * promise has to be in the request. Returns the first problem in plain words, or null.
 *
 * It recognises prices and clock times. "First thing tomorrow" gets past it, so an AI also has to be
 * told to leave days to the calendar.
 */
export function checkTurn(request: IntakeRequest, { learned, move }: IntakeTurn): string | null {
  const { issues, questions, slots, priceRange } = request;
  if (learned.issueId && !issues.some((issue) => issue.id === learned.issueId)) {
    return `"${learned.issueId}" is not in the catalogue.`;
  }
  const stray = Object.keys(learned.answers ?? {}).find(
    (id) => !questions.some((question) => question.id === id),
  );
  if (stray !== undefined) return `Nobody asked "${stray}".`;

  if (move.do === "find_slots") return null;
  if (move.do === "book") {
    return slots.some((slot) => slot.id === move.slotId) ? null : "That time was never offered.";
  }
  if (move.do === "quote" && priceRange === null) return "There is no price to give.";
  return move.text === null ? null : checkText(move.text, request);
}

function checkText(text: string, request: IntakeRequest): string | null {
  if (text.trim() === "") return "The text is empty.";
  // An owner may ask a long question. The limit is for everything around it.
  const added = request.questions.reduce((rest, question) => rest.replace(question.text, ""), text);
  if (added.length > LONGEST_TEXT) return "The text is too long.";
  if (/[{}]/.test(text)) return "The text still has a blank to fill in.";

  // Settings and RingBack's earlier texts may be repeated. What only the caller named may not: "yes,
  // 5:00 works" is a promise nobody has checked.
  const ours = [
    ...request.questions.map((question) => question.text),
    ...request.thread.filter((line) => line.from === "ringback").map((line) => line.text),
  ];
  const prices = [request.priceRange ?? "", ...ours].flatMap(pricesIn);
  const price = pricesIn(text).find((amount) => !prices.includes(amount));
  if (price) return `Nobody gave it the price ${price}.`;

  const times = [...request.slots.map((slot) => slot.label), ...ours].flatMap(timesIn);
  const time = timesIn(text).find(
    (told) => !times.some((known) => known.startsWith(told) || told.startsWith(known)),
  );
  return time ? `Nobody gave it the time ${time}.` : null;
}

/** "$1500" for "$1,500", "$ 1500" and "1,500 dollars". */
const pricesIn = (text: string) =>
  Array.from(text.matchAll(PRICE), ([amount]) => `$${amount.replace(/[$\s,]/g, "")}`);

/** "8:30", or "8:30 PM" when the half of the day is given. "8pm" reads as "8:00 PM". */
const timesIn = (text: string) =>
  Array.from(
    text
      .replace(/\bnoon\b/gi, "12 PM")
      .replace(/\bmidnight\b/gi, "12 AM")
      .matchAll(CLOCK_TIME),
    ([, hour, minute = "00", half, bareHour, bareMinute]) => {
      if (hour === undefined) return `${Number(bareHour)}:${bareMinute}`;
      return `${Number(hour)}:${minute}${half ? ` ${half.toUpperCase()}M` : ""}`;
    },
  );
