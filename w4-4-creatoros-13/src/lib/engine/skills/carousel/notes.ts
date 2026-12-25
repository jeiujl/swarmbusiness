import { spellNumber } from "../../brief";
import { findSlots } from "../../text";
import type { Middle } from "./arrange";
import type { About, Deck, Draft } from "./deck";
import { promisedCount } from "./points";

/** What to know before designing it. Short, and only what's true of this plan. */

const NAMES: Partial<Record<About, string>> = {
  record: "why they should believe you",
  claim: "what people believe",
  test: "how you tried it",
  stakes: "why it matters to them",
  verdict: "your verdict",
  found: "part of what happened",
  step: "part of the advice",
};

const list = (items: readonly string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

const SMALLEST = 5;

/** "5 plants you can't kill" with four plants in it is worse than no number. */
function aboutPromise(deck: Deck, total: number): string | null {
  const count = promisedCount(deck);
  const needed = count === null ? 0 : count + 3;
  if (count === null || needed <= total) return null;
  return needed <= 10
    ? `Your topic promises ${count}, and ${total} slides can't hold them all. Ask for ${needed}, or lower the number.`
    : `Your topic promises ${count}, which is more than a carousel can hold. Pick your best few and lower the number.`;
}

function aboutGaps({ m }: Deck, gaps: number, total: number): string | null {
  if (m.topic.shape === "empty") {
    const advice = total > SMALLEST ? ` Fewer slides would be stronger, so start with ${SMALLEST}.` : "";
    return `There's no topic in your brief yet, so these slides are questions for you.${advice}`;
  }
  if (gaps === 0) return null;
  const asked = gaps === 1 ? "one of them asks" : `${spellNumber(String(gaps))} of them ask`;
  const fewer = Math.max(SMALLEST, total - gaps);
  const advice = fewer < total ? `If nothing comes to mind, ${fewer} slides would be stronger.` : "Add it to your brief and the slide fills itself in.";
  return `Your brief is thin for ${total} slides: ${asked} for something only you know. ${advice}`;
}

export function writeNotes(deck: Deck, slides: readonly Draft[], { gaps, leftOut }: Middle, caption: string): string[] {
  const total = slides.length;
  const elsewhere = slides.filter((draft) => draft.about !== "gap" && draft.about !== "recap").flatMap((draft) => findSlots(`${draft.headline} ${draft.body}`));
  const open = [...new Set(elsewhere.map((slot) => slot.token))];
  const inCaption = deck.m.risk !== null && caption.includes(deck.m.risk);
  const missed = leftOut
    .filter((about) => about !== "stakes" || !inCaption)
    .map((about) => NAMES[about]).filter((name): name is string => !!name);
  return [
    aboutPromise(deck, total) ?? aboutGaps(deck, gaps, total),
    deck.m.topic.shape !== "empty" && open.length > 0 && `Fill in ${list(open)} before you design it.`,
    missed.length > 0 && total < 10 && `There was no room for ${list(missed)}. Add a slide if you want it in.`,
    deck.m.topic.shape === "loose" && "I couldn't make a sentence out of your topic. A few plain English words work best.",
    "Make it 1080 by 1350 and keep the words away from the edges. The profile grid crops the cover.",
  ].filter((note): note is string => !!note);
}
