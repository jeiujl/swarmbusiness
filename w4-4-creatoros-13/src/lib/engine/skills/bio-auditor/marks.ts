import { BIO_MAX_CHARS } from "../../rubrics";
import { countChars, countWords } from "../../text";
import type { BioMark, Span } from "../../types";
import { verbHint } from "./asking";
import { isAbout, mainLane, strays } from "./lanes";
import { isInside, overlaps } from "./phrases";
import { segmentAt, trimmedSpan, type AskFound, type BioRead, type FillerFound, type Found } from "./reading";

interface Draft extends Span {
  kind: BioMark["kind"];
  note: string;
}

const cut = (item: Span, note: string): Draft => ({ start: item.start, end: item.end, kind: "cut", note });
const fix = (item: Span, note: string): Draft => ({ start: item.start, end: item.end, kind: "fix", note });
const keep = (item: Span, note: string): Draft => ({ start: item.start, end: item.end, kind: "keep", note });

const CUT_NOTES = [
  "Could be anyone's bio.",
  "True of half the accounts they'll see today.",
  "Warm, and it tells a stranger nothing.",
  "Nobody searches for this, and nobody books because of it.",
];

/** Filler, in the words an editor would use sitting next to them. */
function onFiller(read: BioRead): Draft[] {
  const main = mainLane(read);
  let cuts = 0;
  const reason = (item: FillerFound): Draft => {
    if (item.kind === "liking" && isAbout(read, item, main)) return fix(item, "This says you like it. Tell them what you do with it.");
    if (item.kind === "liking") return cut(item, "Likeable, and it's a different subject. Save it for a story.");
    if (item.kind === "generic") return cut(item, "They're already looking at your account. Say which kind.");
    return cut(item, CUT_NOTES[cuts++ % CUT_NOTES.length]!);
  };
  return read.filler.map(reason);
}

/** "Sourdough, buns and proper coffee" is better praised whole than as "Sourdough". */
const LONGEST_PHRASE = 7;

function onSubject(read: BioRead): Draft[] {
  const role = read.roles[0];
  if (role) return [keep(role, "Clear straight away. Keep this near the front.")];
  const work = read.work[0];
  if (work && !isInside(work, read.filler)) return [keep(work, "This is what you do, in plain words. Lead with it.")];
  const main = mainLane(read);
  const topic = read.topics.find((item) => item.kind === "listed" && item.lane === main && !isInside(item, [...read.filler, ...read.hashtags]));
  if (!topic) return [];
  const segment = read.segments.find((item) => overlaps(item, topic));
  const whole = segment && !topic.isLabel && countWords(segment.text) <= LONGEST_PHRASE ? trimmedSpan(read.text, segment.start, segment.end) : topic;
  return [keep(whole, "The words people would search for. Build the bio around them.")];
}

/** Takes in the bracket that closes "(Faber, 2025)". */
const withBracket = (read: BioRead, item: Found): Span =>
  item.text.includes("(") && !item.text.includes(")") && read.text[item.end] === ")" ? { start: item.start, end: item.end + 1 } : item;

function onLooseNumber(read: BioRead, item: Found): Draft {
  const isMoney = /^[\u00A3$\u20AC]/.test(item.text);
  const segment = segmentAt(read.segments, item.start);
  return isMoney && segment
    ? fix(segment, "A promise about money needs proof. Whose money, and when?")
    : fix(item, "Of what? Attach it to something they can picture.");
}

function onProof(read: BioRead): Draft[] {
  const done = read.numbers.find((item) => item.kind === "done") ?? read.numbers.find((item) => item.kind === "made");
  const streak = read.proofs.find((item) => item.kind === "streak");
  const credential = read.proofs.find((item) => item.kind === "credential" && item.start >= 0);
  const loose = read.numbers.find((item) => item.kind === "loose");
  const praise = read.proofs.filter((item) => item.kind === "praise");
  const isDated = done && credential && overlaps(done, credential);
  return [
    ...(done && !isDated ? [keep(done, "A real number. Nobody can argue with it.")] : []),
    ...(streak ? [keep(streak, "A result with a date on it. Keep this.")] : []),
    ...(credential ? [keep(isDated ? withBracket(read, done) : credential, "You earned this. It belongs here.")] : []),
    ...(loose ? [onLooseNumber(read, loose)] : []),
    ...praise.map((item) => fix(item, "According to whom? Name the award, or let the work say it.")),
  ];
}

function onAudience(read: BioRead): Draft[] {
  return read.audience.flatMap((item): Draft[] => {
    if (item.kind === "named") return [keep(item, "They'll know you mean them.")];
    if (item.kind === "big") return [fix(item, "That's a lot of people. Which of them, and when?")];
    if (item.kind === "wide") return [fix(item, "Everyone is nobody in particular. Who writes to you most?")];
    // "We show you the broken bit" is a promise. "Helping you" is a gap where a person should be.
    if (item.kind === "you" && item.start === segmentAt(read.segments, item.start)?.start) return [fix(item, "Which \"you\"? Name the person.")];
    return [];
  });
}

function pointerNote(text: string): string {
  if (/\b(?:re)?opens?\b/i.test(text) && !/\bbooks\b/i.test(text)) return "Say what's on sale when it opens, so they come back for something.";
  const verb = verbHint(text);
  return verb ? `Start it with a verb. "${verb}" would do it.` : "Say what's behind it, and start with a verb.";
}

const ABOUT_WHAT: Readonly<Partial<Record<AskFound["way"], string>>> = {
  message: "Message you about what? Give them the first line.",
  contact: "Say what to write to you about.",
  email: "Say what to write to you about.",
  call: "Say when they'd need to ring you.",
};

function onAsk(read: BioRead): Draft[] {
  const [ask, ...more] = read.asks;
  if (!ask) return [];
  const extra = more.map((item) => fix(item, "A second ask. Pick the one that matters and drop the other."));
  if (ask.brandsOnly) return [fix(ask, "This talks to brands. Give new followers something to do too."), ...extra];
  const needsLink = ask.way === "link" || ask.way === "pointer";
  if (needsLink && !read.input.link.trim() && read.contacts.length === 0) return [fix(ask, "Your link field is empty, so this leads nowhere."), ...extra];
  if (ask.way === "pointer") return [fix(ask, pointerNote(ask.text)), ...extra];
  if (!ask.promise) return [fix(ask, /\bto (?:book|order)\b|\d[\d ()-]{6,}\d/i.test(ask.text) ? "Easy to do. Say what comes back: a price, or a date?" : (ABOUT_WHAT[ask.way] ?? "Clear. Saying what they'll get makes it stronger.")), ...extra];
  return [keep(ask, "One clear thing to do, with a reason to do it."), ...extra];
}

function onLook(read: BioRead): Draft[] {
  const rows = Array.from(read.plain.matchAll(/[^\n]+/g)).filter((row) => (row[0].match(/[|\u2022\u00B7]/g) ?? []).length >= 3);
  const bar = rows.flatMap((row) => Array.from(row[0].matchAll(/[|\u2022\u00B7]/g), (match) => row.index + match.index))[0];
  const spare = read.emoji.length >= 3 ? read.emoji.slice(1) : [];
  return [
    ...(bar === undefined ? [] : [fix({ start: bar, end: bar + 1 }, "Give each thing its own line. It reads faster than bars.")]),
    ...spare.map((item, at) => cut(item, at === 0 ? "One emoji is plenty. Screen readers read every one out loud." : "This one too.")),
    ...(read.hashtags.length >= 2 ? read.hashtags.map((item) => fix(item, "Drop the # and use it as a word.")) : []),
  ];
}

/** Everything after the last character Instagram keeps. */
function onLength({ input, text }: BioRead): Draft[] {
  const chars = Array.from(text);
  if (countChars(text.trim()) <= BIO_MAX_CHARS) return [];
  const limit = chars.slice(0, BIO_MAX_CHARS).join("").length;
  // Start at the word that gets cut in half, so the strike reads cleanly.
  const start = /\S/.test(text[limit - 1] ?? " ") && /\S/.test(text[limit] ?? " ") ? Math.max(text.slice(0, limit).search(/\S+$/), 0) : limit;
  const rest: Found = trimmedSpan(input.bio, start, input.bio.length);
  return rest.text ? [cut(rest, `Past ${BIO_MAX_CHARS} characters, so Instagram won't keep it.`)] : [];
}

/** What an editor with a pencil would do. Cuts win over fixes, fixes over praise, and nothing overlaps. */
export function markUp(read: BioRead): BioMark[] {
  if (read.isFancy) {
    const letters = trimmedSpan(read.input.bio, 0, read.input.bio.length);
    return [fix(letters, "Search and screen readers can't read these letters. Type them plainly.")];
  }
  if (read.isForeign) return onLength(read);
  const byWeight = [
    ...onLength(read),
    ...onFiller(read),
    ...onAsk(read),
    ...onProof(read),
    ...strays(read).map((item) => fix(item, "A different subject. Keep it if it helps the main one, or save it for a story.")),
    ...onAudience(read),
    ...onSubject(read),
    ...onLook(read),
  ];
  const kept: Draft[] = [];
  for (const mark of byWeight) {
    const free = clearOf(mark, kept, read);
    if (free) kept.push(free);
  }
  return kept.sort((a, b) => a.start - b.start);
}

/** The part of a mark nothing else has claimed. Praise can shrink to the words in front; the rest is all or nothing. */
function clearOf(mark: Draft, kept: readonly Draft[], read: BioRead): Draft | null {
  if (mark.start < 0 || mark.end <= mark.start) return null;
  if (!isInside(mark, kept)) return mark;
  if (mark.kind !== "keep") return null;
  const wall = Math.min(...kept.filter((item) => overlaps(item, mark)).map((item) => item.start));
  const front = trimmedSpan(read.text, mark.start, Math.max(mark.start, wall));
  const tidy = trimmedSpan(read.text, front.start, front.start + front.text.replace(/(?:\s(?:and|or|but|for|with|to|the|a)|[\s,;:&-])+$/i, "").length);
  return countWords(tidy.text) >= 2 ? { ...mark, start: tidy.start, end: tidy.end } : null;
}
