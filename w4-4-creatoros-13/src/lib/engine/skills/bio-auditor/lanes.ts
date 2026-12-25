import type { Span } from "../../types";
import { isInside, overlaps } from "./phrases";
import { trimmedSpan, type AudienceFound, type BioRead, type Found, type TopicFound } from "./reading";

/** Subjects that belong together: a café sells coffee and cake without losing focus. */
const NEIGHBOURS: readonly (readonly string[])[] = [
  ["food", "baking", "drinks", "ceramics"],
  ["garden", "home", "planet", "outdoors"],
  ["garden", "food", "ceramics"],
  ["fitness", "running", "outdoors", "yoga", "sport"],
  ["fitness", "health", "food"],
  ["health", "mind", "sleep", "yoga", "family"],
  ["dental", "health"],
  ["art", "craft", "ceramics", "photo", "books"],
  ["craft", "fashion", "home"],
  ["ai", "tech", "business", "marketing"],
  ["business", "money", "careers", "law", "marketing"],
  ["books", "learning"],
  ["learning", "family"],
  ["travel", "outdoors"],
  ["property", "home", "money", "law"],
  ["beauty", "fashion"],
  ["spirit", "yoga", "mind"],
  ["love", "mind", "family"],
  ["pets", "outdoors"],
  ["comedy", "photo"],
  ["games", "tech"],
];

/** Anyone who feeds, dresses, photographs or entertains people can work a wedding without losing focus. */
const WORKS_AT_EVENTS = new Set(["photo", "garden", "food", "baking", "drinks", "beauty", "fashion", "art", "craft", "music", "comedy"]);

export const belongTogether = (a: string, b: string) =>
  a === b || NEIGHBOURS.some((set) => set.includes(a) && set.includes(b)) || (a === "events" && WORKS_AT_EVENTS.has(b)) || (b === "events" && WORKS_AT_EVENTS.has(a));

/** Topics said about the work, leaving out the words that say who it's for. */
export function ownTopics(read: BioRead): TopicFound[] {
  const outside = (people: readonly AudienceFound[]) => read.topics.filter((topic) => !people.some((item) => item.kind !== "hint" && overlaps(topic, item)));
  const own = outside(read.audience);
  // "About to pay for an AI tool?" calls to somebody and names the subject in one go.
  return own.some((topic) => topic.kind === "listed") ? own : outside(read.audience.filter((item) => !/\?\W*$/.test(item.text)));
}

/** What the bio is mostly about: jobs first, then subjects in a sentence, then lone labels. "own" when we don't know the word. */
export function mainLane(read: BioRead): string | null {
  const job = read.roles.find((role) => role.lane !== "own")?.lane;
  if (job) return job;
  const topics = ownTopics(read).filter((topic) => topic.kind === "listed" && topic.lane !== "own");
  const outside = topics.filter((topic) => !isInside(topic, read.filler));
  // A med student who's a coffee addict doesn't have an account about coffee.
  const best = outside.find((topic) => !topic.isLabel) ?? outside[0] ?? (read.roles.length > 0 ? undefined : topics[0]);
  return best?.lane ?? (read.roles.length > 0 || ownTopics(read).length > 0 ? "own" : null);
}

export function isAbout(read: BioRead, span: Span, lane: string | null): boolean {
  return read.topics.some((topic) => topic.lane === lane && overlaps(topic, span));
}

/** The comma or bar-separated part a word stands in: "long walks" in "Slow replies, long walks". */
function partAround(read: BioRead, item: Found): Found {
  const segment = read.segments.find((part) => overlaps(part, item));
  if (!segment) return item;
  for (const part of segment.text.matchAll(/[^,&+/]+/g)) {
    const start = segment.start + part.index;
    if (overlaps(item, { start, end: start + part[0].length })) return trimmedSpan(read.text, start, start + part[0].replace(/[\s.!?]+$/, "").length);
  }
  return item;
}

const shortened = (part: Found, item: Found) => (part.text.split(" ").length <= 3 ? part : item);

/** Everything in the bio that pulls away from its main subject, one of each. */
export function strays(read: BioRead): Found[] {
  const main = mainLane(read);
  const isAway = (lane: string) => lane !== "own" && main !== null && main !== "own" && !belongTogether(lane, main);
  const likings = read.filler.filter((item) => item.kind === "label" || (item.kind === "liking" && !isAbout(read, item, main)));
  // A word in the middle of a sentence is part of its story. One that stands alone is another subject.
  const labels = ownTopics(read)
    .filter((item) => item.kind === "listed" && isAway(item.lane) && !isInside(item, read.roles))
    .map((item) => ({ item: partAround(read, item), lane: item.lane }))
    .filter(({ item }) => item.text.split(" ").length <= 2);
  const all: { item: Found; lane: string }[] = [
    ...likings.map((item) => ({ item, lane: item.text.toLowerCase() })),
    ...read.personal.map((item) => ({ item: shortened(partAround(read, item), item), lane: item.text.toLowerCase() })),
    ...read.roles.filter((item) => isAway(item.lane)).map((item) => ({ item, lane: item.lane })),
    ...labels,
  ];
  const found: Found[] = [];
  const seen = new Set<string>();
  for (const { item, lane } of all.sort((a, b) => a.item.start - b.item.start)) {
    if (seen.has(lane) || isInside(item, found)) continue;
    seen.add(lane);
    found.push(item);
  }
  return found;
}
