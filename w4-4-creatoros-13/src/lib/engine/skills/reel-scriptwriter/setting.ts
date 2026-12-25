import { closestNiche, hits, isTheirSubject, nicheNamed, textOf } from "../../brief/subject";
import type { ContentBrief, VoiceProfile } from "../../types";

export { isTheirSubject };

/** Where a reel like this gets filmed, which decides the shots and what to ask at the end. */
export type Setting = "screen" | "kitchen" | "garden" | "bench" | "mirror" | "moving" | "talking";

const PLACES: Record<Exclude<Setting, "talking">, readonly string[]> = {
  screen: [
    "AI tools", "marketing", "content creation", "online shops", "productivity", "coding", "tech reviews", "online safety",
    "spreadsheets", "graphic design", "gaming", "music production", "tax and bookkeeping", "small business",
  ],
  kitchen: ["home cooking", "baking", "meal prep", "coffee", "wine", "cocktails", "barbecue", "frugal living"],
  garden: ["gardening", "houseplants", "homesteading", "farming"],
  bench: [
    "interiors", "old furniture", "home renovation", "home repairs", "cleaning", "decluttering", "woodworking", "low-waste living",
    "knitting and crochet", "sewing", "painting and drawing", "pottery", "candles and soap", "jewellery", "lettering", "cars",
    "motorbikes", "photography", "filmmaking", "guitar", "piano",
  ],
  mirror: ["makeup", "hair", "nails", "personal style", "men's grooming", "perfume", "tattoos", "skincare", "teeth"],
  moving: [
    "strength training", "running", "yoga", "pilates", "back pain and movement", "football", "basketball", "golf",
    "tennis and padel", "cycling", "swimming", "hiking", "climbing", "martial arts", "dance", "dog training", "horses",
    "skiing and snowboarding", "fishing", "travel", "van life",
  ],
};

/** Where a niche is usually filmed. */
export function settingOf(label: string): Setting {
  const name = nicheNamed(label)?.label ?? label;
  return (Object.keys(PLACES) as (keyof typeof PLACES)[]).find((place) => PLACES[place].includes(name)) ?? "talking";
}

export function settingFor(brief: ContentBrief, voice: VoiceProfile): Setting {
  const text = textOf(brief);
  const own = nicheNamed(voice.niche.label);
  if (own && hits(own, text) > 0) return settingOf(own.label);
  const best = closestNiche(text);
  if (best.score >= 2) return settingOf(best.niche.label);
  return own && isTheirSubject(brief, voice) ? settingOf(own.label) : "talking";
}
