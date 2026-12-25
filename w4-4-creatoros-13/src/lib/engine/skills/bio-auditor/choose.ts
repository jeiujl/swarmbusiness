import { BIO_MAX_CHARS } from "../../rubrics";
import { countChars, decapitalize, findSlots } from "../../text";
import type { BioInput, Score } from "../../types";
import { SHORTEST_ASK, type Ask } from "./asking";
import { layOut, leadsOf, repeatsItself, trimToFit, type Body, type Lead, type Pool } from "./compose";
import { sharesWords } from "./material";
import { startsSmall, type Job, type Piece } from "./pieces";
import type { BioRead } from "./reading";

export interface Draft {
  angle: string;
  bio: BioInput;
  score: Score;
  body: Body;
  ask: Ask | null;
}

const ANGLES: Readonly<Record<Lead, string>> = {
  tidy: "Yours, tidied up",
  moved: "Yours, in a new order",
  who: "Leads with who it's for",
  proof: "Leads with proof",
  gain: "Leads with what they get",
  what: "Leads with what you do",
  own: "Leads with your own line",
};

/** After this many takes there's nothing new to say, so they come round again. */
const TAKES = 6;
const WANTED = 3;
/** How many combinations per angle are worth a full score. */
const SHORTLIST = 3;

/** Between two versions that score the same, the one in their own words wins. */
const TASTE: Readonly<Record<Lead, number>> = { own: 14, tidy: 6, moved: 4, who: 3, proof: 2, gain: 2, what: 0 };
/** A gap to fill is a worse start than a real line, and a gap where their own line should be is the worst. */
const BLANK_OPENING: Readonly<Record<Lead, number>> = { own: 45, who: 12, proof: 11, what: 8, gain: 12, tidy: 12, moved: 12 };
/** An empty slot for proof makes a better draft than quietly leaving proof out. */
const NO_PROOF = 9;
/** Their best line is worth more at the top than tucked in the middle, until one version has opened on it. */
const SAVE_FOR_THE_TOP = 10;
/** What it costs to use a line in two of the three versions. A joke told twice is worst. */
const REPEATED: Readonly<Record<Job, number>> = { own: 12, proof: 9, what: 3, who: 3, gain: 3, detail: 0 };

/** What earlier takes already used. */
interface Seen {
  openings: Map<string, number>;
  lines: Map<string, number>;
  asks: Map<string, number>;
  bios: Set<string>;
}

const times = (seen: ReadonlyMap<string, number>, text: string) => seen.get(text) ?? 0;
const note = (seen: Map<string, number>, text: string) => seen.set(text, times(seen, text) + 1);

/** An opening they've already been offered costs far more than a line from the middle. */
const agedBy = (pieces: readonly Piece[], seen: Seen) =>
  pieces.reduce((total, piece, at) => total + (piece.from === "bio" ? 0 : at === 0 ? times(seen.openings, piece.text) * 25 : times(seen.lines, piece.text) * 3), 0);

const hasProof = (pieces: readonly Piece[]) => pieces.some((piece) => piece.jobs.includes("proof"));
const isBlank = (piece: Piece | undefined) => piece?.from === "gap" && /^(?:I |For )?\[/.test(piece.text);

/** A first guess at how good a body is, before the real score. */
function promise({ pieces }: Body, seen: Seen): number {
  const jobs = new Set(pieces.flatMap((piece) => piece.jobs));
  const gaps = pieces.filter((piece) => piece.from === "gap").length;
  return pieces.reduce((total, piece) => total + piece.worth, 0) + jobs.size * 2 - gaps * 6 - (jobs.has("proof") ? 0 : NO_PROOF) - agedBy(pieces, seen);
}

interface Option extends Draft {
  worth: number;
}

interface Desk {
  read: BioRead;
  pool: Pool;
  name: string;
  before: number;
  score: (bio: BioInput) => Score;
}

/** Asks that would suit this body, dearest last: already taken, already seen, or saying what the body just said. */
function rankAsks(raw: string, taken: readonly Option[], seen: Seen, { pool }: Desk, isTheirs: boolean): { ask: Ask; cost: number }[] {
  // A link button may echo the bio. An invitation that does sounds like a loop.
  const echo = (ask: Ask) => (sharesWords(ask.text, raw) ? (/^(?:Follow|\p{L}+ me)\b/u.test(ask.text) ? 6 : 1) : 0);
  const isSuggested = pool.asks.length > 0 && !pool.asks[0]!.found;
  return [...pool.asks, ...(isTheirs && isSuggested ? [SHORTEST_ASK] : [])]
    .filter((ask) => !ask.needsThings || (pool.things !== null && sharesWords(raw, pool.things)))
    .map((ask, at) => ({ ask, cost: (taken.some((other) => other.ask === ask) ? 20 : 0) + times(seen.asks, ask.text) * 5 + echo(ask) + (ask === SHORTEST_ASK ? 40 : at) }))
    .sort((a, b) => a.cost - b.cost);
}

const countTheirs = (pieces: readonly Piece[]) => pieces.filter((piece) => piece.from === "bio").length;

/** The body with an ask on the end, short enough for Instagram. */
function withAsk(body: Body, taken: readonly Option[], seen: Seen, desk: Desk) {
  const isTheirs = countTheirs(body.pieces) > 0;
  const ranked = rankAsks(body.pieces.map((piece) => piece.text).join(" "), taken, seen, desk, isTheirs);
  const fitted = (ranked.length > 0 ? ranked : [{ ask: null, cost: 0 }]).flatMap(({ ask, cost }) => {
    const trimmed = trimToFit(body, ask);
    return trimmed && (isTheirs || trimmed.pieces.length === body.pieces.length) ? [{ ask, cost, body: trimmed, text: inTheirCase(trimmed, ask, desk.read) }] : [];
  });
  // An ask that leaves all their lines standing beats a better one that pushes a line out.
  return fitted.sort((a, b) => Number(seen.bios.has(a.text)) - Number(seen.bios.has(b.text)) || countTheirs(b.body.pieces) - countTheirs(a.body.pieces))[0];
}

const isTheirLine = (piece: Piece | undefined) => piece?.from === "voice" && piece.jobs[0] === "own";

/** What the score can't see: whose words these are, how much is left to fill in, and what they've read before. */
function tasteOf({ lead, pieces }: Body, text: string, taken: readonly Option[], seen: Seen, { pool }: Desk): number {
  const hasOpenedOnTheirs = pool.own.some((piece) => times(seen.openings, piece.text) > 0) || taken.some((other) => isTheirLine(other.body.pieces[0]));
  const aside = pieces.slice(1).some(isTheirLine) ? (hasOpenedOnTheirs ? 3 : 3 - SAVE_FOR_THE_TOP) : 0;
  const opening = isBlank(pieces[0]) ? -BLANK_OPENING[lead] : TASTE[lead];
  const isLong = countChars(text) > 142 ? 3 : 0;
  const extraRows = Math.max(0, text.split("\n").length - 4);
  return opening + aside - (hasProof(pieces) ? 0 : NO_PROOF) - findSlots(text).length * 3 - isLong - extraRows * 3 - agedBy(pieces, seen);
}

/** Fits the best remaining ask to a body and scores the result. */
function finish(body: Body, taken: readonly Option[], seen: Seen, desk: Desk): Option | null {
  const fitted = withAsk(body, taken, seen, desk);
  if (!fitted) return null;
  const { ask, cost, text } = fitted;
  const bio = { ...desk.read.input, displayName: desk.name, bio: text };
  const score = desk.score(bio);
  const worth = score.total - (score.total < desk.before ? 15 : 0) - cost / 4 + tasteOf(fitted.body, text, taken, seen, desk);
  const angle = ANGLES[body.lead];
  return { body: fitted.body, ask, bio, score, worth, angle: isBlank(fitted.body.pieces[0]) ? `${angle}, once you fill it in` : angle };
}

/** Someone who never types a capital shouldn't be handed one. */
function inTheirCase(body: Body, ask: Ask | null, read: BioRead): string {
  if (!startsSmall(read)) return layOut(body, ask);
  const small = (text: string) => (/\p{Lu}/u.test(read.plain) ? decapitalize(text) : text.toLowerCase());
  return layOut({ ...body, pieces: body.pieces.map((piece) => ({ ...piece, text: small(piece.text) })) }, ask && { ...ask, text: small(ask.text) });
}

function pickNext(all: readonly Body[], chosen: readonly Option[], seen: Seen, desk: Desk): Option | null {
  const leads = new Set(chosen.map((option) => option.body.lead));
  const openings = new Set(chosen.map((option) => option.body.pieces[0]?.text));
  const texts = new Set(chosen.map((option) => option.bio.bio));
  const usedLines = new Set(chosen.flatMap((option) => option.body.pieces.filter((piece) => piece.from !== "bio").map((piece) => piece.text)));
  const repeats = ({ pieces }: Body) => pieces.reduce((total, piece) => total + (usedLines.has(piece.text) ? REPEATED[piece.jobs[0]!] : 0), 0);

  const fresh = all.filter((body) => !openings.has(body.pieces[0]?.text));
  const best = (bodies: readonly Body[], isNew: (text: string) => boolean): Option | undefined =>
    [...new Set(bodies.map((body) => body.lead))]
      .flatMap((lead) => bodies.filter((body) => body.lead === lead).sort((a, b) => promise(b, seen) - repeats(b) - (promise(a, seen) - repeats(a))).slice(0, SHORTLIST))
      .flatMap((body) => finish(body, chosen, seen, desk) ?? [])
      .filter((option) => !texts.has(option.bio.bio) && isNew(option.bio.bio))
      .sort((a, b) => b.worth - repeats(b.body) - (a.worth - repeats(a.body)))[0];

  const isNew = (text: string) => !seen.bios.has(text);
  // Three angles if there are three, then any version they haven't seen, then anything at all.
  return best(fresh.filter((body) => !leads.has(body.lead)), isNew) ?? best(fresh, isNew) ?? best(all, isNew) ?? best(all, () => true) ?? null;
}

/** Three versions for this take, best score first. Works through the earlier takes so nothing comes back too soon. */
export function chooseTake(desk: Desk, take: number): Draft[] {
  const seen: Seen = { openings: new Map(), lines: new Map(), asks: new Map(), bios: new Set() };
  const shortest = [...desk.pool.asks].sort((a, b) => countChars(a.text) - countChars(b.text))[0] ?? null;
  // Their own lines can be trimmed to fit. Ours are only worth offering when they fit as they are.
  const fits = (body: Body) => body.pieces.some((piece) => piece.from === "bio") || countChars(layOut(body, shortest)) <= BIO_MAX_CHARS;
  const all = leadsOf(desk.pool).filter((body) => !repeatsItself(body) && fits(body));
  let chosen: Option[] = [];
  for (let turn = 0; turn <= Math.max(0, take || 0) % TAKES; turn++) {
    chosen = [];
    while (chosen.length < WANTED) {
      const next = pickNext(all, chosen, seen, desk);
      if (!next) break;
      chosen.push(next);
    }
    for (const { body, ask, bio } of chosen) {
      seen.bios.add(bio.bio);
      body.pieces.forEach((piece, at) => note(at === 0 ? seen.openings : seen.lines, piece.text));
      if (ask) note(seen.asks, ask.text);
    }
  }
  return chosen.sort((a, b) => b.score.total - a.score.total);
}
