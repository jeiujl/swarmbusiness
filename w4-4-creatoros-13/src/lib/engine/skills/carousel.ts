import { readMaterial } from "../brief/material";
import { capitalize, clamp, draftId } from "../text";
import type { CarouselInput, CarouselPlan, CarouselSlide, ContentBrief } from "../types";
import { inVoice } from "../voice-kit";
import { middleSlides } from "./carousel/arrange";
import { hookFor, writeCover } from "./carousel/cover";
import { bare, hasGap, type Deck, type Draft } from "./carousel/deck";
import { askSlide, recapSlide, writeCaption } from "./carousel/ending";
import { writeNotes } from "./carousel/notes";
import { addPictures } from "./carousel/pictures";
import { swipeReasons } from "./carousel/swipes";
import { openReel } from "./reel-scriptwriter/opening";
import { isTheirSubject, settingFor } from "./reel-scriptwriter/setting";

const FEWEST = 5;
const MOST = 10;
const USUAL = 7;
const WAYS_TO_TELL_IT = 3;
const LONGEST_BOX = 1200;

/** A whole transcript pasted into one box of the brief. Slides only need the start of it. */
function shortened(brief: ContentBrief): ContentBrief {
  const cut = (text?: string) => text && text.slice(0, LONGEST_BOX);
  const { topic, claim, did, found, stakes, takeaway } = brief;
  return { topic: topic.slice(0, LONGEST_BOX), claim: cut(claim), did: cut(did), found: cut(found), stakes: cut(stakes), takeaway: cut(takeaway) };
}

/** Plans a carousel slide by slide from the brief, with a gap wherever the brief stops. */
export function planCarousel(input: CarouselInput): CarouselPlan {
  const { voice, variant = 0 } = input;
  const brief = shortened(input.brief);
  const total = Number.isFinite(input.slides) ? clamp(Math.round(input.slides), FEWEST, MOST) : USUAL;
  const m = readMaterial(brief, voice);
  const hook = hookFor({ ...input, brief });
  const deck: Deck = {
    m,
    opening: openReel({ voice, brief, hook, variant, seconds: 30 }, m),
    take: ((variant % WAYS_TO_TELL_IT) + WAYS_TO_TELL_IT) % WAYS_TO_TELL_IT,
    setting: settingFor(brief, voice),
    ownSubject: isTheirSubject(brief, voice),
    typed: brief,
  };

  const cover: Draft = { about: "cover", role: "hook", ...writeCover(hook, m) };
  // Five slides only have room for three points, and repeating three points is a wasted slide.
  const wantsRecap = total > FEWEST;
  const full = middleSlides(deck, cover.headline, total - 2);
  const short = middleSlides(deck, cover.headline, total - 3);
  const recap = wantsRecap ? recapSlide(deck, short.drafts) : null;
  const middle = recap ? short : full;
  const drafts = [cover, ...middle.drafts, ...(recap ? [recap] : []), askSlide(deck)];

  const reasons = swipeReasons(drafts, deck);
  const slides = addPictures(drafts, deck).map(({ about, role, headline: written, body, picture }, index): CarouselSlide => {
    // The hook stays exactly as it was picked. The rest is said the way they'd say it.
    const headline = about === "cover" ? written : bare(inVoice(written, voice));
    return { id: draftId(`slide-${index + 1}`, `${headline} ${body}`), number: index + 1, role, headline, body, visual: picture, swipeReason: reasons[index]! };
  });
  const caption = writeCaption(deck);
  return {
    id: draftId("carousel", [...slides.map((slide) => `${slide.headline} ${slide.body}`), caption].join(" ")),
    title: titleOf(cover.headline, m.topic.shape === "empty" || m.topic.shape === "loose" ? null : m.topic.text),
    slides,
    caption,
    notes: writeNotes(deck, drafts, middle, caption),
  };
}

function titleOf(headline: string, topic: string | null): string {
  if (!hasGap(headline)) return headline;
  return topic ? capitalize(topic) : "Untitled carousel";
}
