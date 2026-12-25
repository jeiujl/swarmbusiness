import { fold } from "../../text";
import type { About, Deck, Draft } from "./deck";
import { gapSlides } from "./gaps";
import { claimSlide, foundSlides, isMethod, methodSlide, recordSlide, stakesSlide, stepSlides, storyOf, tellsStory, testSlide, verdictSlide } from "./points";

/** Picks the slides that go between the cover and the recap, and puts them in an order worth swiping through. */

/** What survives when there's no room, by take. The result and the advice always come first. */
const KEEPS: readonly (readonly About[])[] = [
  ["found", "method", "step", "record", "claim", "stakes", "verdict", "test"],
  ["found", "method", "step", "claim", "verdict", "test", "stakes", "record"],
  ["found", "method", "step", "stakes", "claim", "test", "record", "verdict"],
];

/** Something they tested: say who's talking, what was promised, then what happened. */
const TEST_ORDER: readonly (readonly About[])[] = [
  ["record", "claim", "test", "found", "gap", "verdict", "stakes", "step"],
  ["claim", "test", "record", "found", "gap", "verdict", "stakes", "step"],
  ["stakes", "claim", "test", "record", "found", "gap", "verdict", "step"],
];

/** Something to make or do: the result can go first, last, or straight after the steps. */
const METHOD_ORDER: readonly (readonly About[])[] = [
  ["found", "record", "claim", "stakes", "method", "step", "gap", "verdict"],
  ["claim", "stakes", "record", "method", "step", "gap", "found", "verdict"],
  ["record", "claim", "method", "step", "gap", "found", "stakes", "verdict"],
];

export interface Middle {
  drafts: Draft[];
  /** How many of them the brief couldn't fill. */
  gaps: number;
  /** Real points there was no room for. */
  leftOut: About[];
}

function realSlides(deck: Deck, splitSteps: boolean, splitFound: boolean): Draft[] {
  const single = [recordSlide(deck), claimSlide(deck), testSlide(deck), methodSlide(deck), stakesSlide(deck), verdictSlide(deck)];
  const all = [...single.filter((draft): draft is Draft => draft !== null), ...foundSlides(deck, splitFound), ...stepSlides(deck, splitSteps)];
  return all.some((draft) => tellsStory(draft, deck)) ? all.filter((draft) => draft.about !== "test" && draft.about !== "method") : all;
}

/** Somebody who typed the same thing in two boxes still only wants it on one slide. */
function withoutRepeats(drafts: readonly Draft[], cover: string): Draft[] {
  const seen = new Set([fold(cover)]);
  return drafts.filter(({ headline }) => {
    const key = fold(headline);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function middleSlides(deck: Deck, cover: string, room: number): Middle {
  const keeps = KEEPS[deck.take]!;
  const order = (isMethod(deck) ? METHOD_ORDER : TEST_ORDER)[deck.take]!;
  const ranked = (splitSteps: boolean, splitFound: boolean) =>
    withoutRepeats([...realSlides(deck, splitSteps, splitFound)].sort((a, b) => keeps.indexOf(a.about) - keeps.indexOf(b.about)), cover);
  const ways = [ranked(false, false), ranked(true, false), ranked(true, true)];
  const real = ways.find((drafts) => drafts.length >= room) ?? ways.at(-1)!;
  const kept = real.slice(0, room);
  const gaps = gapSlides(deck).slice(0, room - kept.length);
  const drafts = [...kept, ...gaps].sort((a, b) => order.indexOf(a.about) - order.indexOf(b.about));
  return {
    drafts: leadIntoTest(startFirst(onlyOneProof(drafts)), deck),
    gaps: gaps.length,
    leftOut: [...new Set(real.slice(room).map((draft) => draft.about))],
  };
}

/** With no slide for the test, the claim leads into it: "That's what it says. So I ran it for a made-up bakery." */
function leadIntoTest(drafts: readonly Draft[], deck: Deck): Draft[] {
  const { m, opening } = deck;
  const story = storyOf(deck);
  const isTold = opening.told.did || drafts.some((draft) => draft.about === "test" || draft.about === "method" || tellsStory(draft, deck));
  if (isTold || !story || !m.isProduct) return [...drafts];
  return drafts.map((draft) => (draft.about === "claim" && draft.body.startsWith("That's what it says.") ? { ...draft, body: `That's what it says. So ${m.inside(story)}.` } : draft));
}

/** One slide is there to be believed. A second is just another point. */
function onlyOneProof(drafts: readonly Draft[]): Draft[] {
  const first = drafts.findIndex((draft) => draft.role === "proof");
  return drafts.map((draft, index) => (draft.role === "proof" && index !== first ? { ...draft, role: "value" } : draft));
}

/** "Start it breast side down" goes in front of what happens after the start. */
function startFirst(drafts: readonly Draft[]): Draft[] {
  const method = drafts.findIndex((draft) => draft.about === "method");
  const start = drafts.findIndex((draft) => draft.about === "step" && draft.keep?.length === 1 && isStart(draft.headline));
  if (method === -1 || start < method) return [...drafts];
  const moved = drafts.filter((_, index) => index !== start);
  return [...moved.slice(0, method), drafts[start]!, ...moved.slice(method)];
}

export const isStart = (line: string) => /^(?:start|first|before)\b/i.test(line);
