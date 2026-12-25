import { isVerb } from "../../brief/verbs";
import { fold } from "../../text";
import type { Deck, Draft } from "./deck";

/**
 * Why somebody swipes from one slide to the next. The reason is always
 * something they haven't had yet, so it depends on what the next slide is about.
 */
type Next = Exclude<Draft["about"], "cover">;

const TOWARDS: Record<Next, readonly string[]> = {
  record: ["They've read a big claim and want to know who's making it.", "They'd like to know why they should believe you.", "Anybody could be saying this. The next slide says who."],
  claim: ["They want to know if they've been doing it wrong too.", "They've heard it said a hundred times, so they want to see what you make of it.", "They're wondering if you mean the thing they've always believed."],
  test: ["A promise like that makes people want to see it tried.", "They want to know how you checked.", "Nobody takes a claim on trust, so they go looking for the test."],
  method: ["They've heard that it works and not how.", "They don't know how yet, and now they want to.", "They want the steps."],
  found: ["They know what you did and not how it went.", "They're waiting for the result.", "It's an open question until they see what happened."],
  stakes: ["So far it's your story. The next slide makes it theirs.", "They've seen what happened and not why it should bother them.", "They're wondering what it has to do with them."],
  verdict: ["They've made up their own mind and want to check it against yours.", "They've seen both sides and want you to call it.", "They want a straight answer."],
  step: ["They can see the problem and want to know what to do about it.", "They know what went wrong. They want the fix.", "Knowing what's wrong isn't much use without the next slide."],
  gap: ["The list isn't finished.", "That's part of the answer, and they can tell there's more.", "They've done this bit. What now?", "It's a list, and people like to see the end of one.", "They want to know what comes after that.", "One more thing they hadn't thought of.", "They're counting along by now."],
  recap: ["The next slide has it all in one place, so it's the one they'll screenshot.", "They want the whole thing on one slide to keep.", "They won't remember all that, and the next slide does it for them."],
  ask: ["They've got what they came for, and there's one line left."],
};

const PROMISED = ["They know there's a catch and not what was promised.", "They can't judge it until they've seen the promise.", "They want to know what it was supposed to do."];
const REST_OF_THE_ADVICE = ["That's half of the advice.", "One thing to do, and they can see it's not the only one.", "They've got the first part and want the rest."];
const AFTER_THE_METHOD = ["They've got the method and not the part people get wrong.", "They know what to do. The next slide is what makes it work.", "It looks easy so far, so they're waiting for the catch."];
const HOW_IT_WENT = ["They've followed every step and want to see how it turned out.", "They won't try it until they've seen the result.", "They want proof before they go to the trouble."];

const ENDS: readonly (readonly [RegExp, readonly string[]])[] = [
  [/\b(?:save|keep)\b/i, ["They've got the list. The last slide says when they'll need it.", "They want to know what to do with it.", "It's a lot to remember, and the last slide has the answer to that."]],
  [/\b(?:send|share)\b/i, ["By now they've thought of somebody who needs this.", "They've got somebody in mind, and the last slide says so.", "They want to know what to do with it."]],
  [/./, ["They've had the whole thing, and now they've got an opinion.", "They'd do one bit differently and want to say so.", "They've got an answer of their own ready."]],
];

/** The cover has its own pull, from the way the hook is put. */
function fromCover({ headline }: Draft, next: Draft, { m }: Deck): string | null {
  // "Plants you can't kill" isn't an argument. "You don't need an oven" is.
  if (/\bnot\b|\b(?:don't|doesn't|isn't|aren't|won't)\b|^(?:\S+\. )?stop\b|\bnever\b/i.test(headline)) return "Half of them disagree already, and they'll swipe to argue.";
  if (/\?/.test(headline) && next.about !== "claim") return "It's a question, and nothing on this slide answers it.";
  if (/\d/.test(headline) && next.about === "record") return "They've read the number and want to know who's counting.";
  if (next.about === "gap") return "It promises an answer and hasn't given one yet.";
  // "Rent increase letters" is what it's about, not something to do.
  const isOrder = !/\?/.test(headline) && isVerb((headline.split(" ")[0] ?? "").toLowerCase(), "base") && !fold(m.topic.text).startsWith(fold(headline));
  if (isOrder) return "It tells them what to do and not why they'd bother.";
  return next.about === "method" ? "It says what happened and leaves out how." : null;
}

function reasonsFor(draft: Draft, next: Draft, { m }: Deck): readonly string[] {
  if (next.about === "claim" && m.isProduct) return PROMISED;
  if (next.about === "step" && draft.about === "step") return REST_OF_THE_ADVICE;
  if (next.about === "step" && draft.about === "method") return AFTER_THE_METHOD;
  if (next.about === "found" && (draft.about === "step" || draft.about === "method")) return HOW_IT_WENT;
  if (next.about === "ask") return ENDS.find(([test]) => test.test(next.headline))![1];
  return TOWARDS[next.about as Next];
}

/** One reason a slide and an empty one at the end. Never the same reason twice. */
export function swipeReasons(drafts: readonly Draft[], deck: Deck): string[] {
  const { take } = deck;
  const used = new Set<string>();
  return drafts.map((draft, index) => {
    const next = drafts[index + 1];
    if (!next) return "";
    const reasons = reasonsFor(draft, next, deck);
    const turned = [...reasons.slice(take), ...reasons.slice(0, take)];
    const options = [draft.about === "cover" ? fromCover(draft, next, deck) : null, ...turned, ...TOWARDS[next.about as Next]];
    const reason = options.find((text): text is string => !!text && !used.has(text)) ?? turned[0]!;
    used.add(reason);
    return reason;
  });
}
