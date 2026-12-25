import { readPhrase } from "../../brief";
import { countWords, decapitalize, findSlots } from "../../text";
import type { CtaGoal } from "../../types";
import type { Offer } from "./write";

const HANDING_OVER = /^(?:i'll|i will|i can|we'll|we can) (?:send|give|get|share|make|build)(?: you| them| over)? /i;
const GETTING = /^(?:to )?(?:get|grab|download|receive|access|get access to|claim|join|sign up (?:for|to)) (?=\S)/i;
const HAS_OWNER = /^(?:my|our|the|a|an|your|this|these|those|some|one|two|three|\d|free \d|half|[$\u00A3\u20AC])/i;
/** Things there's only ever one kind of, so "my coaching" would sound odd. */
const NO_ARTICLE = /(?:ing|advice|help|support|info|information|access|news|merch|feedback)$/i;

/** Reads "free prompt checklist", "Book a call" or "I'll send you my template" into something that fits in a sentence. */
export function readOffer(raw: string | undefined, goal: CtaGoal): Offer {
  const said = (raw ?? "").replace(/\s+/g, " ").trim().replace(/[.!]+$/, "");
  if (!said || !/[\p{L}\p{N}]/u.test(said)) {
    return { text: goal === "lead" ? "[the thing you send them]" : "[the thing behind your link]", isPlural: false, isAction: false };
  }
  if (findSlots(said).length > 0) return { text: said, isPlural: false, isAction: false };
  const bareOffer = said.replace(HANDING_OVER, "").replace(GETTING, "");
  const phrase = readPhrase(bareOffer);
  if (phrase.shape === "order" && countWords(bareOffer) >= 2) return { text: decapitalize(bareOffer), isPlural: false, isAction: true };
  const thing = decapitalize(bareOffer);
  const isOwned = HAS_OWNER.test(thing) || phrase.plural || NO_ARTICLE.test(thing) || /^\p{Lu}/u.test(thing);
  return { text: isOwned ? thing : `my ${thing}`, isPlural: phrase.plural, isAction: false };
}
