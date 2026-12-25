import type { Setting } from "../reel-scriptwriter/setting";
import { subjectOf, type About, type Deck, type Draft } from "./deck";

/**
 * What to put behind or beside the words. All of it can be made with a phone
 * and a basic design app: a photo, a screenshot, an arrow, a big number.
 * "{it}" is whatever the carousel is about.
 */
type Shown = Exclude<About, "gap" | "ask">;

const ANYWHERE: Record<Shown, readonly string[]> = {
  cover: ["Your face, close, looking straight at them", "The words alone, big, on one plain colour", "A photo of {it}, close, with the words across the top"],
  record: ["The number on its own, as big as the slide allows", "An old photo of you doing the job", "A handwritten tally, the last mark in another colour"],
  claim: ["The promise in quote marks, with a question mark drawn over it", "The words as a speech bubble with nobody attached", "The promise in small type, a lot of empty space around it"],
  test: ["A photo of the test while it's running", "Your notes from that day, slightly crumpled", "The setup from above, everything in shot"],
  method: ["Three photos in a row: start, middle, end", "Straight down over your hands", "One photo with the steps numbered on it"],
  found: ["The result, close, in daylight", "Before and after, same angle, side by side", "The result with one part circled in marker"],
  stakes: ["The words alone on a plain background", "Your face, closer than on slide one, not smiling", "The last three words underlined in marker"],
  verdict: ["Two columns, one word at the top of each", "A coin, half in shadow", "One big tick and one big cross"],
  step: ["Your hands doing it, one arrow on the part that matters", "The step written by hand on a card", "Wrong way on the left, right way on the right"],
  recap: ["A checklist with empty tick boxes, one line each", "A sticky note, one line per step", "The photos from the slides before as small squares, a tick box by each"],
};

const PLACES: Partial<Record<Setting, Partial<Record<Shown, readonly string[]>>>> = {
  screen: {
    cover: ["Your face with {it} open on the laptop behind you", "Screenshot of {it}, blurred, words on top", "{it} on your phone, held up to the camera"],
    claim: ["The button from its homepage, drawn as big as the slide", "Screenshot of the line where it says so, highlighted", "The promise in quote marks, with a question mark drawn over it"],
    test: ["What you typed in, as a screenshot", "The loading screen, cropped tight", "Your notes next to the keyboard"],
    found: ["Screenshot of what came out, the worst line circled", "Three screenshots side by side, the same words highlighted in each", "One screenshot, everything blurred except the part you mean"],
    step: ["A line crossed out in marker, the better one written above it", "Screenshot with one arrow pointing at the thing to click", "Your hands on the keyboard, a pen beside them"],
  },
  kitchen: {
    cover: ["{it}, straight down, filling the frame", "{it} held up in front of your face", "The first cut, steam and all"],
    method: ["Straight down over the worktop, hands in shot", "The tin or tray before it goes in", "Three photos in a row: raw, halfway, done"],
    found: ["{it} next to the timer", "The best corner of it, as close as your phone will focus", "An empty plate"],
    stakes: ["The kitchen clock, nothing else", "A messy worktop with the words over it", "Everyone at the table, waiting"],
    step: ["Your hands doing it, one arrow on the part that matters", "Close up of the one step people skip", "Wrong way on the left, right way on the right"],
  },
  garden: {
    cover: ["{it} from above, filling the frame", "You crouched next to it, muddy hands", "The whole space, so they can see how small it is"],
    method: ["Straight down, hands in the soil", "Three photos in a row: day one, halfway, now", "Everything laid out on newspaper"],
    found: ["What you grew, laid out on newspaper", "One of them in your palm, for size", "The same corner, before and after"],
    step: ["Your hands doing it, one arrow on the part that matters", "Close on the leaves, the sign circled", "Wrong way on the left, right way on the right"],
  },
  bench: {
    cover: ["{it}, before you touched it", "{it}, finished, in window light", "Your hands and the tools, from above"],
    found: ["Before and after, same angle, side by side", "The finished edge, close, in daylight", "The bill on the table next to it"],
  },
  mirror: {
    cover: ["Your face in window light, no filter", "{it} held next to your cheek", "Half done, half not, straight at the camera"],
    found: ["Left side and right side, same light", "Close up in daylight, no filter", "Before and after, same angle, side by side"],
  },
  moving: {
    cover: ["You, mid-move, whole body in frame", "Your shoes at the start line", "You, out of breath, close"],
    method: ["Three photos of the move: start, middle, end", "Side on, whole body, one arrow for the direction", "Straight down at your feet or hands"],
    found: ["The number on your watch or the bar, close", "First try next to the last one", "You, sitting down after, in the same place you started"],
    step: ["Side on, with a line drawn along your back", "Wrong way on the left, right way on the right", "One arrow on the part of the body that matters"],
  },
};

function pictureOfAsk(headline: string): string {
  if (/\b(?:save|keep)\b/i.test(headline)) return "An arrow drawn down towards the save button";
  if (/\b(?:send|share)\b/i.test(headline)) return "A paper plane drawn in marker, flying off the right edge";
  return "An empty speech bubble, big enough to write in";
}

/** One picture a slide, never the same one twice. */
export function addPictures(drafts: readonly Draft[], { m, setting, take }: Deck): (Draft & { picture: string })[] {
  const subject = subjectOf(m);
  const named = subject && m.inside(subject).replace(/^whole /i, "");
  // "The roast chicken", but "IKEA shelves" and "potatoes in a bag" as they are.
  const it = !named ? "the thing itself" : m.name && !/^\p{Lu}\p{Ll}+$/u.test(named) ? `the ${named}` : named;
  const used = new Set<string>();
  return drafts.map((draft) => {
    const options =
      draft.about === "gap" ? [] : draft.about === "ask" ? [pictureOfAsk(draft.headline)] : [...(PLACES[setting]?.[draft.about] ?? []), ...ANYWHERE[draft.about]];
    const turned = [...options.slice(take), ...options.slice(0, take)];
    const picture = [draft.picture, ...turned].find((text): text is string => !!text && !used.has(text)) ?? "The words alone, big, on one plain colour";
    used.add(picture);
    const said = picture.replaceAll("{it}", it);
    return { ...draft, picture: said.charAt(0).toUpperCase() + said.slice(1) };
  });
}
