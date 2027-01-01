import type { Reading } from "@/lib/engine/amounts";
import { isEither } from "@/lib/engine/choices";
import { pricePerSellingUnit, toSellingUnits, type Converted } from "@/lib/engine/convert";
import { countDoubt, isExample } from "@/lib/engine/doubts";
import type { Draft } from "@/lib/engine/lines";
import type { Answer, Found } from "@/lib/engine/match";
import { without, type Piece } from "@/lib/engine/pieces";
import type { Range } from "@/lib/engine/segments";
import { idleTail } from "@/lib/engine/strangers";
import type { Reader } from "@/lib/engine/tokens";
import { stated } from "@/lib/engine/traits";
import { unitWord, type Unit } from "@/lib/engine/units";
import { leftUnsaid } from "@/lib/engine/unsaid";
import { candidateOf, crossedFrom, differenceBetween } from "@/lib/engine/wording";
import type { Candidate, ConfidenceBand, Issue, LineSource, OrderLine, Sku, SourcePartKind } from "@/lib/types";

/** Turns what was read into an order line, with everything a person has to look at said plainly. */

export const bandOf = (confidence: number): ConfidenceBand => (confidence >= 90 ? "high" : confidence >= 70 ? "check" : "low");

/** Characters from one atom up to another, without the marks at either end. */
function placed(reader: Reader, [from, to]: Range, kind: SourcePartKind) {
  const { atoms } = reader;
  let [a, b] = [from, to];
  const edge = (at: number) => atoms[at].kind === "sign" && !/^["'#$(%]$/.test(atoms[at].text);
  while (a < b && edge(a)) a++;
  while (b > a && edge(b - 1) && atoms[b - 1].text !== ")") b--;
  return a < b ? { kind, start: atoms[a].start, end: atoms[b - 1].end } : null;
}

/** Where the line stands in the document, and which words said what. */
function sourceOf(reader: Reader, draft: Draft): LineSource {
  const { piece, notes } = draft;
  const idle = idleTail(draft, reader.atoms);
  const ranges: [SourcePartKind, Range[]][] = [
    ["qty", piece.reading.used],
    ["price", piece.price ? [piece.price.used] : []],
    ["note", [...piece.reading.aside, ...notes]],
    ["item", idle ? without(piece.item, [[idle[0], Infinity]]) : piece.item],
  ];
  const parts: LineSource["parts"] = [];
  for (const [kind, some] of ranges) {
    for (const range of some) {
      const part = placed(reader, range, kind);
      if (part && !parts.some((other) => other.start < part.end && other.end > part.start)) parts.push(part);
    }
  }
  parts.sort((a, b) => a.start - b.start);
  const start = parts[0]?.start ?? reader.atoms[piece.ranges[0][0]].start;
  const end = parts.at(-1)?.end ?? start;
  return { start, end, text: reader.raw.slice(start, end), parts };
}

/** What they said one roll or stick measures. */
function lengthIn(piece: Piece): number | null {
  for (const token of piece.tokens) {
    const length = stated(token).get("lengthFt");
    if (length) return Number([...length][0]);
  }
  return null;
}

/** "Filter 16x20x1 MERV 8, case" with a 2 in the count column is two cases, not two filters. */
function packNamed({ uom, pack }: Sku, { tokens }: Piece, qty: number): Unit | null {
  return pack?.unit === "EA" && qty < pack.qty && tokens.at(-1)?.unit === uom ? uom : null;
}

const isPlural = (word: string) => /[^s]s$/.test(word);

/** "One half inch whip" and "50' 3/8 x 7/8 lineset" say one of it, in other words than a count. */
function saysOne(reader: Reader, { tokens }: Piece, { item: { sku } }: Found): boolean {
  const [first] = tokens;
  if (!first) return false;
  if (reader.atoms[first.at].text === "one" && first.kind !== "number") return true;
  return sku.uom !== "FT" && sku.attrs.lengthFt !== undefined && ((first.unit === "FT" && first.n === sku.attrs.lengthFt) || stated(first).get("lengthFt")?.has(String(sku.attrs.lengthFt)) === true);
}

/** What is unclear about the count, or null. */
function countIssue(reader: Reader, { piece, shared, changed, told }: Draft, converted: Converted, match: Found | null): Issue | null {
  const reading = shared ?? piece.reading;
  // "3 ton goodman condenser" and "5 lbs duct seal": only they know what the figure is.
  const [figure] = piece.tokens.filter(({ kind, n }) => (kind === "fact" || kind === "number") && !Number.isNaN(n));
  if (reading.qty === null) {
    if (reading.ask) return { code: "qty-unclear", severity: "stop", message: reading.ask };
    if (reading.vague) return { code: "qty-unclear", severity: "stop", message: `They wrote “${reading.vague}”. How many is that?` };
    if (match && saysOne(reader, piece, match)) return null;
    const size = match === null && figure ? reader.raw.slice(reader.atoms[figure.at].start, reader.atoms[figure.next - 1].end) : null;
    if (size) return { code: "qty-unclear", severity: "stop", message: `They wrote “${size}”. Is that how many, or what size?` };
    const noun = piece.ask.words.findLast(({ role }) => role === "noun")?.token;
    const one = noun !== undefined && !isPlural(noun.value) && match !== null && piece.ask.parts.length === 0;
    return one
      ? { code: "qty-unclear", severity: "check", message: "No quantity given, so this is set to 1." }
      : { code: "qty-unclear", severity: "stop", message: "No quantity given. How many do they need?" };
  }
  if (changed) return { code: "qty-unclear", severity: told ? "info" : "check", message: changed };
  if (reading.denied) return { code: "qty-unclear", severity: "check", message: `They wrote ${reading.qty}, ${reading.denied}.` };
  if (converted.doubt) return { code: "qty-unclear", severity: "stop", message: converted.doubt };
  if (reading.ask) return { code: "qty-unclear", severity: "check", message: reading.ask };
  if (reading.how) return { code: "qty-unclear", severity: "check", message: `${reading.how} makes ${converted.conversion ? reading.qty : converted.qty}.` };
  if (reading.vague && reading.vague !== "a couple") {
    return { code: "qty-unclear", severity: "check", message: `They wrote ${reading.vague}, so this is the larger number.` };
  }
  const doubt = countDoubt(piece, reading, converted.qty, match);
  return doubt === null ? null : { code: "qty-unclear", severity: "check", message: doubt };
}

function matchIssue({ match, others, rivals, isCrowd }: Answer, confidence: number, piece: Piece): Issue | null {
  if (!match) {
    if (isCrowd) return { code: "no-match", severity: "stop", message: "They do not say which one. Several items fit." };
    const near = others[0] && others[0].comparison.fit > 0.3;
    // "10 contactors": all of it fits, on more items than one.
    if (near && others.length > 1 && others[0].comparison.verdicts.every((verdict) => verdict === "matches")) {
      return { code: "no-match", severity: "stop", message: "They do not say which one. Several items fit." };
    }
    return { code: "no-match", severity: "stop", message: near ? "Nothing in the catalog is quite this. The closest ones are listed." : "Nothing in the catalog fits this." };
  }
  if (confidence >= 90) {
    const unsaid = leftUnsaid(match, piece);
    return unsaid ? { code: "low-confidence", severity: "check", message: unsaid } : null;
  }
  const severity = confidence < 70 ? "stop" : "check";
  // The same thing from two makers is a choice of ours, and no difference to ask about.
  const apart = [match, ...rivals].filter(({ item }, i, all) => !all.slice(0, i).some((other) => isEither(item, other.item)));
  const fits = apart.map(({ item }) => item.sku);
  const difference = rivals.length > 0 ? differenceBetween(fits) : null;
  if (difference) {
    const many = fits.length > 4 ? "Several items fit" : `${["", "", "Two", "Three", "Four"][fits.length]} items fit`;
    return { code: "low-confidence", severity, message: `${many}. They differ by ${difference}.` };
  }
  const [reason] = candidateOf(match, piece).evidence.filter((words) => /^(?:They wrote|Read|Taken)|taken from/.test(words));
  return { code: "low-confidence", severity, message: reason ? `${reason}. Please check it.` : "This is the closest item, and not a sure one." };
}

/** What a count comes to in the unit an item is sold in. */
export function convertedFor(sku: Sku, piece: Piece, reading: Reading): { unit: Unit | null; converted: Converted } {
  const amount = reading.qty ?? 1;
  const unit = reading.unit ?? packNamed(sku, piece, amount);
  return { unit, converted: toSellingUnits(sku, amount, unit, lengthIn(piece), reading.inEach, reading.holds) };
}

export function lineOf(reader: Reader, draft: Draft, id: string, noSubs: boolean): OrderLine {
  const { piece, shared, riddle, leftOff, said } = draft;
  const { answer, loan, price } = piece;
  const reading = shared ?? piece.reading;
  const trusted = (found: Found) => Math.round(found.confidence * (loan?.trust ?? 1));
  const found = answer.match;
  const sku = found?.item.sku;
  const confidence = found ? trusted(found) : 0;

  const plain: Converted = { qty: Math.max(1, Math.ceil(reading.qty ?? 1)), conversion: null, rounded: false, doubt: null };
  const { unit, converted } = sku ? convertedFor(sku, piece, reading) : { unit: reading.unit, converted: plain };

  const source = sourceOf(reader, draft);
  const example: Issue | null = isExample(reader.raw, source) ? { code: "qty-unclear", severity: "check", message: "They call this an example. Do they want it?" } : null;
  const issues: Issue[] = [];
  const add = (issue: Issue | null) => {
    if (issue) issues.push(issue);
  };
  if (riddle) add({ code: "no-match", severity: "stop", message: riddle });
  else {
    add(matchIssue(answer, confidence, piece));
    if (found && draft.beside) add({ code: "low-confidence", severity: "check", message: `Beside it they wrote “${draft.beside}”. Is this the one?` });
    add(countIssue(reader, draft, converted, found) ?? example);
    if (found && answer.choice) add({ code: "low-confidence", severity: "info", message: answer.choice });
  }
  const crossed = crossedFrom(found);
  if (crossed && sku) add({ code: "cross-referenced", severity: "info", message: `They asked for ${crossed.brand} ${crossed.mpn}. We stock ${sku.brand} ${sku.mpn} in its place.` });
  if (converted.conversion) add({ code: "unit-converted", severity: converted.rounded ? "check" : "info", message: `${converted.conversion}.` });
  if (sku?.compliance === "epa-608") add({ code: "compliance", severity: "info", message: "Refrigerant. Check the buyer's EPA 608 certification before it ships. Ground only." });
  if (sku?.compliance === "hazmat-ground") add({ code: "compliance", severity: "info", message: "Ships by ground only." });

  const match: Candidate | null = found ? candidateOf(found, piece, confidence) : null;
  return {
    id,
    source,
    qty: converted.qty,
    written: { qty: reading.qty, unit: unit ? unitWord(unit, reading.qty ?? 1) : null },
    conversion: converted.conversion,
    requestedPrice: sku && price ? pricePerSellingUnit(sku, price) : (price?.value ?? null),
    match,
    crossedFrom: crossed,
    alternatives: answer.others.map((other) => candidateOf(other, piece, trusted(other))),
    band: match ? bandOf(match.confidence) : "none",
    noSubs,
    substitute: null,
    issues,
    ...(leftOff && { leftOff }),
    ...(said && { said }),
  };
}

/** What a delivery or an order of its own is called at the start of a row: "Van 2: 1x 45/5", "PO 3302". */
const PLACE = /^[ \t>*-]{0,8}((?:van|truck|bldg|building|site|job|unit|floor|phase|po|p\.o\.|order|lot|house|apt|suite|release|room|panel|address|ship to)\b[^:\n]{0,30})/i;
/** "(second building)", and not "(4)". */
const NOTE = /\(([^()\n]{0,40}[a-z]{3}[^()\n]{0,20})\)[ \t.]{0,4}$/i;
/** Rows above a line in which such a name may stand. */
const ROWS_ABOVE = 12;
const LONGEST_ROW = 300;

/** What sets a line apart from the same goods on another line, in their own words. */
function placeOf(text: string, { source: { start, end }, under }: OrderLine): string | null {
  let to = text.indexOf("\n", end);
  if (to < 0) to = text.length;
  let from = text.lastIndexOf("\n", start) + 1;
  const own = text.slice(from, Math.min(to, from + LONGEST_ROW));
  const note = NOTE.exec(own) ?? PLACE.exec(own);
  if (note) return note[1].trim().toLowerCase();
  if (under) return under.toLowerCase();
  for (let above = 0; above < ROWS_ABOVE && from > 0; above++) {
    to = from - 1;
    from = text.lastIndexOf("\n", to - 1) + 1;
    const heading = to - from <= 40 ? PLACE.exec(text.slice(from, to)) : null;
    if (heading) return heading[1].trim().toLowerCase();
  }
  return null;
}

/**
 * Points out lines that ask for the same item twice, and those of which one may be
 * enough: "4 QO120 or 4 BR120". "QO120 - 100" and "QO120 - 50 (second building)"
 * are two on purpose, and without such a word one may be a slip.
 */
export function flagDuplicates(lines: OrderLine[], text = "") {
  const first = new Map<string, OrderLine>();
  for (const [i, line] of lines.entries()) {
    if (!line.match || line.leftOff) continue;
    const last = lines[i - 1];
    if (last?.match && !last.leftOff && /^[\s,()]{0,3}(?:or|o)[\s,(]{1,3}$/i.test(text.slice(last.source.end, line.source.start))) {
      line.issues.push({ code: "duplicate", severity: "check", message: `They wrote “or”: line ${last.id.slice(1)}, or this one. Do they want both?` });
    }
    const before = first.get(line.match.skuId);
    const place = before && placeOf(text, line);
    if (before && place && place !== placeOf(text, before)) line.issues.push({ code: "duplicate", severity: "info", message: `Also on line ${before.id.slice(1)}, for ${before.qty}. They keep the two apart: ${place}.` });
    else if (before) line.issues.push({ code: "duplicate", severity: "check", message: `Also on line ${before.id.slice(1)}, for ${before.qty}. Is this one on top of that?` });
    else first.set(line.match.skuId, line);
  }
}
