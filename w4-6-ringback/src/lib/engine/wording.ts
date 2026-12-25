import { nextOpening, opensOn } from "../hours";
import { at, dayOf, formatSlot, weekday } from "../time";
import type { LocalIso, Shop, ShopSettings } from "../types";
import { fillTokens, type TokenValues } from "./tokens";

/** Used when an owner has emptied the greeting. An empty first text would lose the caller for good. */
const PLAIN_GREETING = "{shop} here, sorry we missed your call. What’s going on?";
const OPT_OUT = "Reply STOP to opt out.";
/** Fits both "opens at …" and "closed until …" for a shop with no office hours. */
const NO_OPENING = "a later date";

export function closeSentence(text: string): string {
  const trimmed = text.trim();
  return /[.!?…]["”’)]*$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/**
 * "Dave was alerted at 7:42 PM: emergency call, job worth $650." The sheet has room for short notes, but
 * a summary is read aloud, so there the notes run on in one sentence. `names` keep their capital.
 */
export function oneSentence(
  lead: string,
  notes: readonly string[],
  names: readonly string[],
): string {
  const running = notes
    .map((note) => note.trim().replace(/\.$/, ""))
    .filter(Boolean)
    .map((note) => {
      const named = names.some((name) => name.trim() !== "" && note.startsWith(name.trim()));
      // So does "AC is out", and so does "I smell gas".
      const common = /^(?:A\b|\p{Lu}\p{Ll})/u.test(note);
      return common && !named ? note.charAt(0).toLowerCase() + note.slice(1) : note;
    });
  return closeSentence(running.length > 0 ? `${lead}: ${running.join(", ")}` : lead);
}

/** “burst”, or “burst” and “flooding” */
export function quoted(words: readonly string[]): string {
  const marked = words.map((word) => `“${word}”`);
  const last = marked.pop() ?? "";
  return marked.length > 0 ? `${marked.join(", ")} and ${last}` : last;
}

/** Each word once, in the spelling it first turned up in. */
export function unique(words: readonly string[]): string[] {
  const seen = new Set<string>();
  return words.filter((word) => {
    const key = word.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** What {shop}, {owner} and {opens} stand for at a given moment. */
export function shopTokens(
  shop: Shop,
  settings: Pick<ShopSettings, "hours" | "escalation">,
  now: LocalIso,
): TokenValues {
  const today = settings.hours[weekday(dayOf(now)) as 0 | 1 | 2 | 3 | 4 | 5 | 6];
  const opening =
    nextOpening(now, settings.hours) ??
    // Open right now, so the next opening is the one after today's close.
    (opensOn(today) ? nextOpening(at(dayOf(now), today.to), settings.hours) : null);
  return {
    shop: shop.name,
    owner: settings.escalation.ownerName.trim() || "the owner",
    opens: opening ? formatSlot(opening, now) : NO_OPENING,
  };
}

/** The text a missed caller gets first: a greeting from Settings, always with a way to opt out. */
export function firstText(
  greeting: string,
  shop: Shop,
  settings: Pick<ShopSettings, "hours" | "escalation">,
  now: LocalIso,
): string {
  const text = fillTokens(greeting.trim() || PLAIN_GREETING, shopTokens(shop, settings, now));
  return offersStop(text) ? text : `${closeSentence(text)} ${OPT_OUT}`;
}

/** "Reply STOP…" in any wording. "We can stop by tonight" does not count. */
function offersStop(text: string): boolean {
  return /\bSTOP\b/.test(text) || /\b(?:reply|text|send)(?: us)? ["“‘']?stop\b/i.test(text);
}

/** Whether a shop drives to an area, however the owner typed it: "Ajax, ON" covers "Ajax". */
export function servesArea(serviceAreas: readonly string[], area: string): boolean {
  const wanted = placeKey(area);
  return serviceAreas.some((candidate) => placeKey(candidate) === wanted);
}

function placeKey(area: string): string {
  const [place = ""] = area.split(",");
  return place
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^the /, "");
}

/** Whether a text spells an address out, in whatever case the caller typed it. */
export function mentions(text: string, address: string): boolean {
  const flat = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");
  const wanted = flat(address).trim();
  return wanted !== "" && ` ${flat(text)} `.includes(` ${wanted} `);
}
