import { BIO_MAX_CHARS } from "../../rubrics";
import { countChars, countWords } from "../../text";
import type { VoiceProfile } from "../../types";
import { toneOf } from "../../voice-kit";
import { askLines, type Ask } from "./asking";
import { sharesExactly, sharesWords, type Material } from "./material";
import { GAPS, ownLines, proofLines, whatLines, whoLines } from "./phrasing";
import { keepers, type Job, type Piece } from "./pieces";
import type { BioRead } from "./reading";

/** What a version opens on. `moved` is for bios we can't read: another of their own lines goes first. */
export type Lead = "tidy" | "moved" | "who" | "proof" | "gain" | "what" | "own";

export interface Body {
  lead: Lead;
  pieces: readonly Piece[];
}

export interface Pool {
  /** What's worth keeping from the current bio, with the ask that will close the new one left out. */
  kept: readonly Piece[];
  what: readonly Piece[];
  who: readonly Piece[];
  proof: readonly Piece[];
  own: readonly Piece[];
  asks: readonly Ask[];
  /** "AI tools", when that's what they count. */
  things: string | null;
  /** Already good, so nothing new goes in unless there'd be fewer than three to choose from. */
  isStrong: boolean;
  /** The name field already says what they do: "Tom & Jerry's Barbers". */
  isNamed: boolean;
  /** Shops, bands and artists. Nobody types a problem into search to find a band. */
  isForPleasure: boolean;
  isForeign: boolean;
}

const PLEASURE = new Set(["food", "baking", "drinks", "ceramics", "craft", "art", "music", "books", "comedy", "photo", "games", "garden", "fashion", "travel", "planet"]);

export function makePool(read: BioRead, material: Material, voice: VoiceProfile | undefined, isStrong: boolean): Pool {
  const asks = read.isForeign ? [] : askLines(read, material, voice);
  const kept = read.isForeign ? read.segments.map((segment, row): Piece => ({ text: `${segment.text.replace(/[.\s]+$/, "")}.`, jobs: ["own"], worth: 1, from: "bio", row })) : keepers(read, asks[0]?.found ?? null);
  return {
    kept,
    what: whatLines(material),
    who: whoLines(material, toneOf(voice, "casual") < 35),
    proof: proofLines(material),
    own: ownLines(material),
    asks,
    things: material.count?.things ?? null,
    isStrong,
    isNamed: read.nameField.length > 0,
    isForPleasure: (material.lane !== null && PLEASURE.has(material.lane) && material.audience === null && material.crowd === null) || /\b(?:band|new single|album|gigs?|out now|touring)\b/i.test(read.plain),
    isForeign: read.isForeign,
  };
}

/* ---------------------------- Filling in what's missing ------------------- */

type Filling = readonly Piece[];

const covers = (pieces: Filling, job: Job) => pieces.some((piece) => piece.jobs.includes(job));
const only = (pieces: Filling, has: Job, not: readonly Job[] = []) => pieces.filter((piece) => piece.jobs.includes(has) && !not.some((job) => piece.jobs.includes(job)));
const each = (pieces: Filling): Filling[] => pieces.map((piece) => [piece]);
const orElse = (pieces: Filling, spare: Filling) => (pieces.length > 0 ? pieces : spare);

function fillWhatAndWho(so: Filling, pool: Pool): Filling[] {
  const plainWho = pool.who.filter((piece) => /^For /.test(piece.text));
  const hasWho = covers(so, "who");
  if (covers(so, "what") || (pool.isNamed && pool.what.length === 0 && so.length > 0)) return hasWho ? [[]] : [...each(plainWho), []];
  return each(hasWho ? orElse(only(pool.what, "what", ["who"]), GAPS.what) : orElse(pool.what, GAPS.whatAndWho));
}

function fillProof(so: Filling, pool: Pool): Filling[] {
  if (covers(so, "proof")) return [[]];
  const isNamed = pool.things !== null && so.some((piece) => sharesWords(piece.text, pool.things!));
  const lines = pool.proof.filter((piece) => (piece.needsThings ? isNamed : !piece.jobs.includes("what") || !isNamed));
  return [...each(orElse(lines, GAPS.proof)), []];
}

/** One of their own lines for company, or none. */
const fillOwn = (so: Filling, pool: Pool): Filling[] => (covers(so, "own") ? [[]] : [...each(pool.own), []]);

/** "Potter." next to "Stoneware mugs, thrown in a shed" says nothing new. */
const isBareLabel = (piece: Piece) => piece.jobs.length === 1 && piece.jobs[0] === "what" && countWords(piece.text) === 1;

function bodiesFrom(lead: Lead, first: Piece | null, pool: Pool): Body[] {
  const rest = pool.kept.filter((piece) => piece !== first && !(first?.from === "bio" && first.jobs.includes("what") && isBareLabel(piece)));
  const start = first ? [first, ...rest] : rest;
  if (pool.isStrong) return [{ lead, pieces: start }];
  return fillWhatAndWho(start, pool).flatMap((whatAndWho) => {
    const named = [...start, ...whatAndWho];
    return fillProof(named, pool).flatMap((proof) =>
      fillOwn([...named, ...proof], pool).map((own) => ({
        lead,
        // A dry aside belongs right behind the number it's about.
        pieces: withWho(lead === "proof" ? [...start, ...own, ...whatAndWho, ...proof] : [...start, ...whatAndWho, ...proof, ...own]),
      })),
    );
  });
}

/** "Home cook." and "For people feeding a family." are one thought, so they become one line. */
function withWho(pieces: Filling): Filling {
  const who = pieces.find((piece) => piece.from === "voice" && /^For /.test(piece.text));
  const job = pieces.find((piece) => piece.takesWho);
  if (!who || !job) return pieces;
  const joined: Piece = { ...job, text: `${job.text.replace(/\.$/, "")} f${who.text.slice(1)}`, jobs: ["what", "who"], worth: job.worth + who.worth };
  return pieces.flatMap((piece) => (piece === job ? [joined] : piece === who ? [] : [piece]));
}

/** "312 so far" and "Learn what to do about it" need something in front of them, and so does "ACCA". "Day 412" doesn't. */
function canOpen({ text, jobs }: Piece): boolean {
  if (/^day \d/i.test(text)) return true;
  if (jobs[0] === "detail" || countWords(text) < (jobs[0] === "own" ? 4 : 3)) return false;
  return !/^\S+ (?:so far|and counting|to date|this|since|last)\b| (?:it|them)\b|\bnew one\b|^(?:this|that|these|those) (?:is|are)\b|^\d[\d,.]* \p{L}+ (?:over|in|out|off|up)\.?$/iu.test(text) || /^if it\b/i.test(text);
}

/** What a line of theirs would be doing at the top. */
function leadFor(piece: Piece): Lead {
  const speaksToThem = piece.jobs.includes("who") && /^(?:for|if|to|calling)\b|\?(?: \S+)?$|\bwelcome\b/i.test(piece.text);
  if (speaksToThem) return "who";
  return (["proof", "gain", "what", "who"] as const).find((job) => piece.jobs.includes(job)) ?? "own";
}

/** "Easy dinner recipes." is a label. With who it's for, or what they do with it, it's an opening. */
const opensWell = (lines: Filling) => orElse(lines.filter((piece) => piece.jobs.length > 1), lines);

function theirLeads(pool: Pool): Body[] {
  if (pool.kept.length === 0) return [];
  const movable = pool.kept.slice(1).filter(canOpen);
  return [...bodiesFrom("tidy", null, pool), ...movable.flatMap((piece) => bodiesFrom(leadFor(piece), piece, pool))];
}

export function leadsOf(pool: Pool): Body[] {
  if (pool.isForeign) return foreignLeads(pool.kept);
  const theirs = theirLeads(pool);
  const openings = new Set(theirs.map((body) => body.pieces[0]!.text));
  if (pool.isStrong && openings.size >= 3) return theirs;
  const from = (lead: Lead, pieces: Filling) => pieces.flatMap((piece) => bodiesFrom(lead, piece, pool));
  const has = (job: Job) => covers(pool.kept, job);
  const who = orElse(pool.who.filter((piece, at) => at === 0 || !/^For /.test(piece.text)), pool.isForPleasure ? GAPS.fans : GAPS.who);
  return [
    ...theirs,
    ...(has("who") ? [] : from("who", who)),
    ...(has("proof") ? [] : from("proof", orElse(pool.proof.filter((piece) => !piece.needsThings), GAPS.proof))),
    ...(has("what") ? [] : from("what", orElse(opensWell(pool.what), GAPS.whatAndWho))),
    ...from("own", orElse(pool.own, GAPS.own)),
  ];
}

/** Their own lines, one to a row, in a different order each time. The last line stays last: it's usually the ask. */
function foreignLeads(kept: Filling): Body[] {
  const last = kept.at(-1);
  const front = kept.slice(0, -1);
  const moved = front.slice(1).map((piece): Body => ({ lead: "moved", pieces: [piece, ...front.filter((other) => other !== piece), last!] }));
  const all: Body[] = [{ lead: "tidy", pieces: kept }, ...moved];
  return [...all, ...GAPS.proof.slice(0, 1).map((piece): Body => ({ lead: "proof", pieces: [piece, ...kept] })), ...GAPS.own.map((piece): Body => ({ lead: "own", pieces: [piece, ...kept] }))];
}

/* ---------------------------- Line breaks ---------------------------------- */

const ROW = 64;

/** Breaks where a breath would go: the opening line, the middle, then the ask on its own. */
export function layOut({ lead, pieces }: Body, ask: Ask | null): string {
  const rows: string[] = [];
  const isShort = pieces.length + (ask ? 1 : 0) <= 4;
  const sitsWith = (before: Piece, piece: Piece, at: number): boolean => {
    if (at === 1 && lead !== "tidy") return (lead === "who" && isAnswer(before, piece)) || (lead === "proof" && piece.from === "voice" && piece.jobs[0] === "own");
    if (before.from === "bio" && piece.from === "bio") return piece.row === undefined ? !isShort : before.row === piece.row;
    return piece.from === "gap" || before.from === "gap" ? !isShort : true;
  };
  pieces.forEach((piece, at) => {
    const row = rows.at(-1);
    const before = pieces[at - 1];
    if (row && before && countChars(row) + 1 + countChars(piece.text) <= ROW && sitsWith(before, piece, at)) rows[rows.length - 1] = `${row} ${piece.text}`;
    else rows.push(piece.text);
  });
  return [...rows, ...(ask ? [ask.text] : [])].join("\n");
}

/** "Run a small business? I test AI tools…": the answer sits on the same line as the question. */
const isAnswer = (before: Piece, piece: Piece) => /\?$/.test(before.text) && /^I /.test(piece.text);

/** Takes lines out until it fits: gaps first, then flavour, then whatever earns least. Null when there's nothing left to lose. */
export function trimToFit(body: Body, ask: Ask | null): Body | null {
  let pieces = [...body.pieces];
  const cost = (piece: Piece) => (piece.from === "gap" ? 0 : piece.worth + 1);
  while (countChars(layOut({ ...body, pieces }, ask)) > BIO_MAX_CHARS) {
    const spare = pieces.slice(1).filter((piece) => !(piece.jobs.includes("what") && only(pieces, "what").length === 1));
    if (spare.length === 0) return null;
    const least = spare.reduce((a, b) => (cost(b) <= cost(a) ? b : a));
    pieces = pieces.filter((piece) => piece !== least);
  }
  return { ...body, pieces };
}

/** No line may say what another already said, unless the creator put them together. "Feeds 5" may meet "feeding a family". */
export function repeatsItself({ pieces }: Body): boolean {
  return pieces.some((piece, at) =>
    pieces.slice(0, at).some((other) => {
      if (piece.from === "bio" && other.from === "bio") return false;
      const isEvidence = piece.jobs[0] === "proof" || other.jobs[0] === "proof";
      return isEvidence ? sharesExactly(piece.text, other.text) : sharesWords(piece.text, other.text);
    }),
  );
}
