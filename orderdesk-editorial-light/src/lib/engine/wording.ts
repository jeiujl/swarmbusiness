import type { Ask, AskWord } from "@/lib/engine/ask";
import type { Item } from "@/lib/engine/book-index";
import { isOnlyNear, type Verdict } from "@/lib/engine/compare";
import type { Current } from "@/lib/engine/figures";
import { insteadOf } from "@/lib/engine/instead";
import type { Found } from "@/lib/engine/match";
import type { Piece } from "@/lib/engine/pieces";
import { isSlip } from "@/lib/engine/speller";
import { bare } from "@/lib/engine/text";
import type { Token } from "@/lib/engine/tokens";
import { holds, volumeWords } from "@/lib/engine/volumes";
import { meaningsOf, singular, type Meaning } from "@/lib/engine/words";
import type { Candidate, CrossReference, Sku } from "@/lib/types";

/** Puts what the matcher found into words a person can check against the document. */

const NAMES: Record<string, (value: string) => string> = {
  amps: (v) => `${v} A`,
  poles: (v) => `${v} pole`,
  volts: (v) => `${v} V`,
  coil: (v) => `${v} V coil`,
  mfd: (v) => `${v} MFD`,
  hp: (v) => `${v} HP`,
  rpm: (v) => `${v} RPM`,
  phase: (v) => (v === "1" ? "single phase" : `${v} phase`),
  awg: (v) => `${v} gauge`,
  size: (v) => `${v} inch`,
  lengthFt: (v) => `${v} ft`,
  weightLb: (v) => `${v} lb`,
  merv: (v) => `MERV ${v}`,
  gang: (v) => `${v} gang`,
  family: (v) => v,
  watts: (v) => `${v} W`,
  kelvin: (v) => `${v} K`,
  ways: (v) => `${v} way`,
  tons: (v) => `${v} ton`,
  va: (v) => `${v} VA`,
  kaic: (v) => `${v} kAIC`,
  psi: (v) => `${v} PSI`,
  teeth: (v) => `${v} teeth per inch`,
  degrees: (v) => `${v} degrees`,
  deep: (v) => `${v} inch deep`,
  holds: (v) => volumeWords(Number(v)),
  schedule: (v) => `schedule ${v}`,
  stages: (v) => v,
  circuits: (v) => `${v} circuit`,
  spaces: (v) => `${v} space`,
  conductors: (v) => `${v} conductor`,
  percent: (v) => `${v}%`,
  blades: (v) => `${v} blade`,
};

/** "@amps=20" as "20 A". Null for what is no attribute. */
function said(meaning: Meaning): { name: string; words: string } | null {
  if (!meaning.startsWith("@")) return null;
  const eq = meaning.indexOf("=");
  const name = meaning.slice(1, eq);
  const value = meaning.slice(eq + 1);
  return { name, words: NAMES[name]?.(value) ?? value };
}

const isStated = (sku: Sku, name: string): name is keyof Sku["attrs"] => name in sku.attrs;
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** What the number they wrote says about the item. */
function numberEvidence({ item, comparison }: Found, piece: Piece): string | null {
  const { hit, versionOf } = comparison;
  const { sku } = item;
  if (versionOf) {
    const number = piece.ask.parts.find((part) => part.token.hits.length > 0);
    return number ? `They wrote ${number.written}, and what they describe is ${sku.mpn}` : `Taken to be the version of ${versionOf.sku.mpn} that they describe`;
  }
  if (!hit) return null;
  const token = piece.ask.parts.find((part) => part.token.hits.some((h) => h.item === hit.item))?.token;
  const written = token?.value ?? hit.printed;
  if (hit.kind === "cross") {
    const read = hit.how === "exact" ? hit.printed : `${written}, read as ${hit.printed},`;
    return `${hit.brand} ${read} crosses to ${sku.mpn}`;
  }
  switch (hit.how) {
    case "repaired":
    case "changed":
      return `Read ${written} as ${hit.printed}`;
    case "longer":
      return `${written} starts with ${hit.printed}`;
    case "piece": {
      const isOnlyOne = token?.hits.every((h) => h.item === hit.item);
      return isOnlyOne ? `${hit.printed} is the only ${written.toUpperCase()} we carry` : `${written} is part of ${hit.printed}`;
    }
    default:
      if (hit.kind === "words") return "Our own description, word for word";
      if (hit.kind === "house") return `Our item number ${sku.id}`;
      return hit.kind === "alias" ? `“${written}” is ${sku.mpn}` : `Part number ${sku.mpn} matches exactly`;
  }
}

/** What comes out of a transformer is no coil. */
const asSecondary = (words: string, { nouns }: Item) => (nouns.has("transformer") ? words.replace(/ V coil$/, " V secondary") : words);

/** "24 V coil" as "24 V DC coil". */
const withCurrent = (words: string, current: Current | undefined) => (current ? words.replace(/ V\b/, ` V ${current}`) : words);

/** Figures of which more than they asked for is still another size, and has to be said so. */
const COUNTED = new Set(["spaces", "circuits"]);

/** What an item has where a fact of theirs would stand, from the attributes or else from its description. */
function ownFact(item: Item, name: string): string | null {
  const { sku, facts } = item;
  const own = name === "holds" ? holds(sku) : null;
  if (own !== null) return volumeWords(own);
  const read = [...(facts.get(name) ?? [])];
  const value = isStated(sku, name) ? sku.attrs[name] : read.length === 1 || COUNTED.has(name) ? read[0] : undefined;
  return value === undefined ? null : asSecondary(NAMES[name]?.(String(value)) ?? String(value), item);
}

/** "Red or green": every value they gave for one attribute. */
function eitherOf({ words }: Ask, name: string): string {
  const values = words.flatMap(({ role, token }) => (role === "fact" ? token.means.map(said).filter((fact) => fact?.name === name).slice(0, 1) : []));
  return [...new Set(values.map((fact) => fact!.words))].join(" or ");
}

/** One fact from the request held against the item, "20 A matches". */
function factEvidence(item: Item, { means, current: asked }: Token, verdict: Verdict, lentFrom: string | null, ask: Ask): string | null {
  const { sku, current } = item;
  const facts = means.map(said).filter((fact) => fact !== null);
  if (facts.length === 0) return null;
  const right = facts.find((fact) => isStated(sku, fact.name) && String(sku.attrs[fact.name]) !== "") ?? facts[0];
  // Volts are what they wrote, whichever volts of ours they turn out to be.
  const plainly = right.name === "coil" ? facts.find(({ name }) => name === "volts") : undefined;
  const wrote = withCurrent(asSecondary((verdict !== "matches" && plainly ? plainly : right).words, item), asked);
  if (verdict === "matches") return lentFrom ? `${sentence(wrote)} taken from ${lentFrom}` : `${sentence(wrote)} matches`;
  const has = ownFact(item, right.name);
  if (verdict === "covers" && has && !COUNTED.has(right.name)) return `They wrote ${wrote}, and this is good for ${has}`;
  if (lentFrom) return null;
  if (verdict !== "silent" && has) return `They wrote ${/^[a-z]/.test(right.words) ? eitherOf(ask, right.name) : wrote}, this is ${withCurrent(has, asked && [...current][0])}`;
  return verdict === "silent" ? `They wrote ${wrote}, and ours does not say${asked === "DC" && has ? " DC" : ""}` : null;
}

/** What a word says against our item: "They wrote 10/3, this is 16/3", "They wrote “press”, and ours does not say so". */
function wordEvidence(word: AskWord, verdict: Verdict, item: Item, ask: Ask): string | null {
  const { role, token, written, head } = word;
  if (role === "brand") return `They wrote ${token.means[0].slice(1)}, this is ${item.sku.brand}`;
  const instead = verdict === "contradicts" ? insteadOf(item, word, ask) : null;
  if (instead) return `They wrote ${instead.wrote}, this is ${instead.is}`;
  // A code without a meaning stands with nothing we carry.
  if (role === "code" && token.means.length === 0 && token.value.length >= LONG_CODE) return `They wrote ${written.toUpperCase()}, and we have no such number`;
  if (role === "code" || (role === "number" && isTellingNumber(token.value))) return `They wrote ${written}, and ours does not say`;
  if ((role === "unknown" || role === "feature") && (head || token.unit)) return `They wrote “${written}”, and this is ${oneOf(item.sku.kind)}`;
  return role === "unknown" || role === "feature" ? `They wrote “${written}”, and ours does not say so` : null;
}

/** From so many letters and figures on it is somebody's part number. "2c" may be anything. */
const LONG_CODE = 5;
/** "A strip light", "an exit sign", and "gloves" without either. */
const oneOf = (kind: string) => (/[^s]s$/.test(kind) ? kind : `${/^[aeiou]/.test(kind) && !/^u[sv]/.test(kind) ? "an" : "a"} ${kind}`);
/** "14-50", "4x4", "350": a figure that says which one. "4" may be how many. */
const isTellingNumber = (value: string) => /[-/x.]|\d{3}/.test(value);

/**
 * What the goods are called on both sides. Only what they wrote is what they
 * ask for: to somebody who wants a disconnect we do not say "non-fusible
 * disconnect", and a water heater is no overload heater because of the heater.
 */
function nameEvidence({ item: { sku, kind, nouns }, comparison: { verdicts } }: Found, head: AskWord, { words, means }: Ask): string | null {
  const isOther = ({ role, lent, phrase }: AskWord, i: number) => (role === "unknown" || role === "feature") && !lent && phrase === head.phrase && verdicts[i] !== "matches";
  if (words.some(isOther)) return null;
  if (!head.token.means.some((key) => nouns.has(key))) return `They wrote “${head.written}”, and this is ${oneOf(sku.kind)}`;
  const named = kind.filter((word) => word.means.some((key) => means.has(key) || nouns.has(key)));
  return `${sentence(named.map(({ text }) => text).join(" "))} is what they ask for`;
}

/** "They wrote “usb chargers”, which only comes with this usb receptacle", when they name nothing else. */
function comesWith({ item: { sku, extras }, comparison }: Found, { ask }: Piece): string[] {
  if (ask.hasNoun || comparison.hit) return [];
  const only = ask.words.filter(({ token }, i) => comparison.verdicts[i] === "matches" && token.means.some((key) => extras.has(key)));
  return only.length > 0 ? [`They wrote “${only.map(({ written }) => written).join(" ")}”, which only comes with this ${sku.kind}`] : [];
}

/** At most this many reasons. More is a wall of text. */
const REASONS = 5;

/** "Motr" is a way some write it. What we read aloud is "motor". */
const inFull = (read: string) => meaningsOf(read)?.find((name) => name[0] === read[0] && name !== singular(read) && isSlip(read, name)) ?? read;

/** Short reasons for one candidate, the strongest first. */
export function evidenceOf(found: Found, piece: Piece): string[] {
  const { comparison, item } = found;
  const { sku } = item;
  const reasons: string[] = [];
  const number = numberEvidence(found, piece);
  if (number) reasons.push(number);
  if (comparison.alias) reasons.push(`“${comparison.alias}” is what people call it`);

  const facts: string[] = [];
  const against: string[] = [];
  const open: string[] = [];
  piece.ask.words.forEach((word, i) => {
    const { token, role, head, lent } = word;
    const verdict = comparison.verdicts[i];
    const from = lent ? (piece.loan?.from ?? null) : null;
    const { read, wrote } = token;
    if (read && wrote && verdict === "matches" && role !== "part" && bare(read) !== bare(wrote)) facts.unshift(`Read “${wrote}” as ${inFull(read)}`);
    if (role === "fact" || (role === "number" && token.means.some((m) => m.startsWith("@")))) {
      const words = factEvidence(item, token, verdict, from, piece.ask);
      if (words && !(verdict === "silent" && comparison.hit)) (verdict === "matches" ? facts : verdict === "silent" ? open : against).push(words);
    } else if (verdict !== "matches" && !lent && (verdict === "contradicts" || !comparison.hit)) {
      const words = wordEvidence(word, verdict, item, piece.ask);
      if (words) (verdict === "contradicts" || role === "brand" ? against : open).push(words);
    } else if (role === "number" && verdict === "matches") facts.push(`${token.value} is in the description`);
    else if (role === "brand" && verdict === "matches") facts.push(`${sku.brand} matches`);
    else if ((head || (role === "feature" && !piece.ask.hasNoun && isOnlyNear(item, token))) && verdict === "matches" && !comparison.alias && !number) {
      const words = lent ? `Taken to be ${oneOf(sku.kind)}, from ${from}` : nameEvidence(found, word, piece.ask);
      if (words) facts.push(words);
    }
  });
  const said = [...reasons, ...against, ...comesWith(found, piece), ...open, ...facts];
  // "6 gfci" says nothing but that.
  const only = said.length > 0 ? [] : piece.ask.words.filter(({ role }, i) => role === "feature" && comparison.verdicts[i] === "matches").map(({ written }) => `“${written}” matches`);
  return [...new Set([...said, ...only])].slice(0, REASONS);
}

export const candidateOf = (found: Found, piece: Piece, confidence = found.confidence): Candidate => ({
  skuId: found.item.sku.id,
  confidence: Math.min(99, Math.max(1, confidence)),
  method: found.method,
  evidence: evidenceOf(found, piece),
});

/** The other maker's number, when that is how the item was found. */
export function crossedFrom(found: Found | null): CrossReference | null {
  const hit = found?.comparison.hit;
  return hit?.kind === "cross" ? { brand: hit.brand, mpn: hit.printed } : null;
}

const CHOICES: { name: keyof Sku["attrs"]; words: string }[] = [
  { name: "family", words: "family" }, { name: "amps", words: "amps" }, { name: "poles", words: "poles" },
  { name: "volts", words: "volts" }, { name: "coil", words: "coil voltage" }, { name: "size", words: "size" },
  { name: "dims", words: "size" }, { name: "awg", words: "gauge" }, { name: "cable", words: "gauge and conductors" },
  { name: "color", words: "color" }, { name: "stranding", words: "solid or stranded" }, { name: "material", words: "material" },
  { name: "mfd", words: "MFD" }, { name: "hp", words: "horsepower" }, { name: "rpm", words: "speed" }, { name: "phase", words: "phase" },
  { name: "merv", words: "MERV rating" }, { name: "lengthFt", words: "length" }, { name: "weightLb", words: "weight" },
  { name: "refrigerant", words: "refrigerant" }, { name: "shape", words: "shape" }, { name: "gang", words: "gangs" }, { name: "code", words: "type" },
];

/** What people call a value that our catalog has short. */
const SPOKEN: Record<string, string> = { RMC: "rigid", IMC: "IMC" };

/** "Size: 8 CU IN or 16 CU IN": the one place where two descriptions part. */
function partIn(one: Sku, other: Sku): string | null {
  const rows = [one, other].map(({ description }) => description.split(" "));
  if (rows[0].length !== rows[1].length) return null;
  const parted = rows[0].flatMap((word, i) => (word === rows[1][i] ? [] : [i]));
  if (parted.length !== 1) return null;
  const isSize = rows.every((row) => /^\d/.test(row[parted[0]]));
  return `${isSize ? "size" : "kind"}: ${rows.map((row) => row.slice(parted[0], parted[0] + (isSize ? 3 : 1)).join(" ")).join(" or ")}`;
}

/** What sets the items apart that fit equally well: "color: black, white or green". */
export function differenceBetween(skus: Sku[]): string | null {
  for (const { name, words } of CHOICES) {
    const values = [...new Set(skus.map((sku) => sku.attrs[name]).map((v) => (v == null ? "" : (SPOKEN[String(v)] ?? String(v)))))];
    if (values.length < 2 || values.includes("")) continue;
    const shown = values.slice(0, 4);
    const list = shown.length > 1 ? `${shown.slice(0, -1).join(", ")} or ${shown[shown.length - 1]}` : shown[0];
    return `${words}: ${list}`;
  }
  for (const other of skus.slice(1)) {
    const part = partIn(skus[0], other);
    if (part) return part;
  }
  const brands = [...new Set(skus.map((sku) => sku.brand))];
  return brands.length > 1 ? `brand: ${brands.slice(0, 3).join(" or ")}` : null;
}
